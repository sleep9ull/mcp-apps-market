import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const REGISTRY_REL_PATH = "registry/apps.json";
const REGISTRY_PATH = path.resolve(REPO_ROOT, REGISTRY_REL_PATH);
const GIT_MAX_BUFFER = 64 * 1024 * 1024;
const DAY_MS = 86400 * 1000;

const GENERIC_TAGS = new Set([
  "antigravity",
  "mcp",
  "mcp-app",
  "mcp-apps",
  "mcp-server",
  "plugin",
  "google-antigravity",
  "agy",
]);

function parseArgs(argv) {
  let json = false;
  let days = 7;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--json") {
      json = true;
    } else if (arg === "--days") {
      const val = Number(argv[i + 1]);
      if (Number.isFinite(val) && val > 0) {
        days = Math.floor(val);
        i++;
      }
    } else if (arg.startsWith("--days=")) {
      const val = Number(arg.slice("--days=".length));
      if (Number.isFinite(val) && val > 0) {
        days = Math.floor(val);
      }
    }
  }

  return { json, days };
}

function runGit(args) {
  return execFileSync("git", args, {
    cwd: REPO_ROOT,
    encoding: "utf8",
    maxBuffer: GIT_MAX_BUFFER,
  });
}

function loadHistoryCommits() {
  try {
    const out = runGit(["log", "--format=%H|%cI", "--", REGISTRY_REL_PATH]);
    return out
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [hash, committedAt] = line.split("|");
        return {
          hash,
          committedAt,
          timestampMs: Date.parse(committedAt),
        };
      })
      .filter((item) => item.hash && Number.isFinite(item.timestampMs));
  } catch {
    return [];
  }
}

function isRegistryDirty() {
  try {
    const out = runGit(["status", "--porcelain", "--", REGISTRY_REL_PATH]);
    return out.trim().length > 0;
  } catch {
    return false;
  }
}

function loadRegistryAtCommit(hash) {
  if (!hash) return null;
  try {
    const raw = runGit(["show", `${hash}:${REGISTRY_REL_PATH}`]);
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function selectTargetDayCommit(baselineCommits, currentTimestampMs, days) {
  if (baselineCommits.length === 0) return null;
  const targetMs = currentTimestampMs - days * DAY_MS;
  const toleranceCutoffMs = targetMs + 6 * 3600 * 1000;
  const eligible = baselineCommits.filter(
    (c) => c.timestampMs <= toleranceCutoffMs
  );

  if (eligible.length > 0) {
    let best = eligible[0];
    let bestDiff = Math.abs(best.timestampMs - targetMs);
    for (const c of eligible) {
      const diff = Math.abs(c.timestampMs - targetMs);
      if (diff < bestDiff) {
        best = c;
        bestDiff = diff;
      }
    }
    return best;
  }

  // History is shorter than target window; fall back to oldest baseline commit.
  return baselineCommits[baselineCommits.length - 1];
}

function toAppMap(doc) {
  if (!doc || !Array.isArray(doc.apps)) return null;
  const map = new Map();
  for (const app of doc.apps) {
    if (app?.id) {
      map.set(app.id.toLowerCase(), app);
    }
  }
  return map;
}

function num(val) {
  return typeof val === "number" && Number.isFinite(val) ? val : 0;
}

function sumField(apps, field) {
  let total = 0;
  for (const app of apps) {
    total += num(app[field]);
  }
  return total;
}

function pctGrowth(delta, base) {
  if (!base || base <= 0) return null;
  return Number(((delta / base) * 100).toFixed(1));
}

function computeSnapshotDiff(curApps, curMap, prevMap) {
  if (!prevMap) return null;

  const newApps = [];
  const existingPairs = [];
  for (const app of curApps) {
    const key = app.id.toLowerCase();
    const prev = prevMap.get(key);
    if (!prev) {
      newApps.push(app);
    } else {
      existingPairs.push({ cur: app, prev });
    }
  }

  const removedApps = [];
  for (const [key, prev] of prevMap.entries()) {
    if (!curMap.has(key)) {
      removedApps.push(prev);
    }
  }

  let existingStarsDelta = 0;
  let existingForksDelta = 0;
  const movers = [];
  for (const { cur, prev } of existingPairs) {
    const curStars = num(cur.stars);
    const prevStars = num(prev.stars);
    const deltaStars = curStars - prevStars;
    const deltaForks = num(cur.forks) - num(prev.forks);
    existingStarsDelta += deltaStars;
    existingForksDelta += deltaForks;

    movers.push({
      id: cur.id,
      name: cur.name || cur.repo,
      category: cur.category || "unknown",
      language: cur.language || "Unknown",
      prevStars,
      stars: curStars,
      deltaStars,
      pctStars: pctGrowth(deltaStars, prevStars),
      prevRelease: prev.latestRelease ?? null,
      latestRelease: cur.latestRelease ?? null,
      taglineZh: cur.taglineZh || cur.tagline || "",
      tagline: cur.tagline || "",
    });
  }

  const newAppsStars = sumField(newApps, "stars");
  const removedAppsStars = sumField(removedApps, "stars");
  const totalStarsDelta = existingStarsDelta + newAppsStars - removedAppsStars;

  const newAppsForks = sumField(newApps, "forks");
  const removedAppsForks = sumField(removedApps, "forks");
  const totalForksDelta = existingForksDelta + newAppsForks - removedAppsForks;

  return {
    prevCount: prevMap.size,
    newApps,
    removedApps,
    existingCount: existingPairs.length,
    existingStarsDelta,
    newAppsStars,
    removedAppsStars,
    totalStarsDelta,
    totalForksDelta,
    movers,
  };
}

function summarizeApp(app, delta1d = null, delta7d = null) {
  return {
    id: app.id,
    name: app.name || app.repo,
    stars: num(app.stars),
    forks: num(app.forks),
    category: app.category || "unknown",
    language: app.language || "Unknown",
    surfaces: Array.isArray(app.surfaces) ? app.surfaces : [],
    platforms: Array.isArray(app.platforms) ? app.platforms : [],
    hasInstallScript: Boolean(app.hasInstallScript),
    latestRelease: app.latestRelease ?? null,
    updatedAt: app.updatedAt ?? null,
    taglineZh: app.taglineZh || app.tagline || "",
    tagline: app.tagline || "",
    delta1d,
    delta7d,
  };
}

function countByKey(items, getKeys) {
  const counts = new Map();
  for (const item of items) {
    const keys = getKeys(item);
    for (const rawKey of keys) {
      const key = typeof rawKey === "string" ? rawKey.trim() : "";
      if (!key) continue;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

function buildCategoryStats(curApps, prev1dApps, prev7dApps) {
  const map = new Map();
  const ensure = (cat) => {
    const key = cat || "unknown";
    if (!map.has(key)) {
      map.set(key, {
        category: key,
        apps: 0,
        stars: 0,
        prevApps1d: 0,
        prevStars1d: 0,
        prevApps7d: 0,
        prevStars7d: 0,
      });
    }
    return map.get(key);
  };

  for (const app of curApps) {
    const row = ensure(app.category);
    row.apps += 1;
    row.stars += num(app.stars);
  }
  if (prev1dApps) {
    for (const app of prev1dApps) {
      const row = ensure(app.category);
      row.prevApps1d += 1;
      row.prevStars1d += num(app.stars);
    }
  }
  if (prev7dApps) {
    for (const app of prev7dApps) {
      const row = ensure(app.category);
      row.prevApps7d += 1;
      row.prevStars7d += num(app.stars);
    }
  }

  return Array.from(map.values())
    .map((row) => ({
      category: row.category,
      apps: row.apps,
      deltaApps1d: prev1dApps ? row.apps - row.prevApps1d : null,
      deltaApps7d: prev7dApps ? row.apps - row.prevApps7d : null,
      stars: row.stars,
      deltaStars1d: prev1dApps ? row.stars - row.prevStars1d : null,
      deltaStars7d: prev7dApps ? row.stars - row.prevStars7d : null,
    }))
    .sort((a, b) => b.apps - a.apps || b.stars - a.stars);
}

function buildOwnerStats(curApps, newApps1d, newApps7d) {
  const overallMap = new Map();
  for (const app of curApps) {
    const owner = app.owner || app.id.split("/")[0];
    if (!overallMap.has(owner)) {
      overallMap.set(owner, { owner, apps: 0, stars: 0 });
    }
    const row = overallMap.get(owner);
    row.apps += 1;
    row.stars += num(app.stars);
  }

  const topOwnersOverall = Array.from(overallMap.values())
    .sort((a, b) => b.apps - a.apps || b.stars - a.stars || a.owner.localeCompare(b.owner))
    .slice(0, 8);

  const countOwners = (apps) => {
    const m = new Map();
    for (const app of apps) {
      const owner = app.owner || app.id.split("/")[0];
      if (!m.has(owner)) {
        m.set(owner, { owner, count: 0, stars: 0, repos: [] });
      }
      const row = m.get(owner);
      row.count += 1;
      row.stars += num(app.stars);
      row.repos.push(app.id);
    }
    return Array.from(m.values()).sort(
      (a, b) => b.count - a.count || b.stars - a.stars || a.owner.localeCompare(b.owner)
    );
  };

  const newOwners1d = countOwners(newApps1d);
  const prolificOwners7d = countOwners(newApps7d).filter((o) => o.count >= 2);

  return { topOwnersOverall, newOwners1d, prolificOwners7d };
}

function fmtSigned(value) {
  if (value === null || value === undefined) return "N/A";
  return value >= 0 ? `+${value}` : `${value}`;
}

function fmtPct(value) {
  if (value === null || value === undefined) return "N/A";
  return value >= 0 ? `+${value}%` : `${value}%`;
}

function formatMarkdown(report) {
  const { meta, summary, newApps1d, starMovers1d, starMovers7d, breakout7d, leaderboard, releaseActivity, categories, ecosystem7d, owners } = report;
  const lines = [];

  lines.push("# MCP Apps Market Registry Analytics");
  lines.push("");
  lines.push("## Snapshot Windows");
  lines.push(
    `- **Current**: \`${meta.current.label}\` (${meta.current.updatedAt}, ${summary.totalApps} apps)`
  );
  if (meta.prev1d) {
    lines.push(
      `- **1d Baseline**: \`${meta.prev1d.shortHash}\` (${meta.prev1d.committedAt}, ${meta.prev1d.count} apps)`
    );
  } else {
    lines.push("- **1d Baseline**: unavailable");
  }
  if (meta.prev7d) {
    lines.push(
      `- **${meta.targetDays}d Baseline**: \`${meta.prev7d.shortHash}\` (${meta.prev7d.committedAt}, ${meta.prev7d.actualDays}d ago, ${meta.prev7d.count} apps)`
    );
  } else {
    lines.push(`- **${meta.targetDays}d Baseline**: unavailable`);
  }
  lines.push("");

  lines.push("## 1. Overview & Totals");
  lines.push(`- **Total Apps**: ${summary.totalApps}`);
  if (summary.vs1d) {
    lines.push(
      `- **1d Change**: net ${fmtSigned(summary.vs1d.netApps)} (+${summary.vs1d.newApps} new / -${summary.vs1d.removedApps} removed)`
    );
  }
  if (summary.vs7d) {
    lines.push(
      `- **${meta.targetDays}d (${meta.prev7d.actualDays}d) Change**: net ${fmtSigned(summary.vs7d.netApps)} (+${summary.vs7d.newApps} new / -${summary.vs7d.removedApps} removed)`
    );
  }
  lines.push(
    `- **Total Stars**: ${summary.totalStars}${summary.vs1d ? ` | 1d: ${fmtSigned(summary.vs1d.totalStarsDelta)} (existing ${fmtSigned(summary.vs1d.existingStarsDelta)}, new +${summary.vs1d.newAppsStars}${summary.vs1d.removedAppsStars ? `, removed -${summary.vs1d.removedAppsStars}` : ""})` : ""}${summary.vs7d ? ` | ${meta.targetDays}d: ${fmtSigned(summary.vs7d.totalStarsDelta)} (existing ${fmtSigned(summary.vs7d.existingStarsDelta)}, new +${summary.vs7d.newAppsStars}${summary.vs7d.removedAppsStars ? `, removed -${summary.vs7d.removedAppsStars}` : ""})` : ""}`
  );
  lines.push(
    `- **Total Forks**: ${summary.totalForks}${summary.vs1d ? ` | 1d: ${fmtSigned(summary.vs1d.totalForksDelta)}` : ""}${summary.vs7d ? ` | ${meta.targetDays}d: ${fmtSigned(summary.vs7d.totalForksDelta)}` : ""}`
  );
  lines.push(
    `- **install.sh Adoption**: ${summary.installScript.overallCount}/${summary.totalApps} (${summary.installScript.overallPct}%)${summary.installScript.new7dTotal > 0 ? ` | Among ${meta.targetDays}d-new apps: ${summary.installScript.new7dCount}/${summary.installScript.new7dTotal} (${summary.installScript.new7dPct}%)` : ""}`
  );
  lines.push("");

  lines.push("## 2. Newly Discovered Apps (vs 1d)");
  if (newApps1d.length === 0) {
    lines.push("- None");
  } else {
    for (const app of newApps1d) {
      lines.push(
        `- **${app.id}** | ★ ${app.stars} | \`${app.category}\` | ${app.language} | [${app.surfaces.join(", ")}] | install.sh=${app.hasInstallScript} — ${app.taglineZh}`
      );
    }
  }
  lines.push("");

  lines.push("## 3. Top Star Movers — Existing Repos (1d)");
  if (!starMovers1d) {
    lines.push("- Unavailable (no 1d baseline)");
  } else {
    lines.push(`- Repos gaining stars (1d): ${starMovers1d.gainingCount}`);
    if (starMovers1d.topGainers.length === 0) {
      lines.push("- No existing repos gained stars in 1d.");
    } else {
      for (const m of starMovers1d.topGainers) {
        lines.push(
          `- **${m.id}**: ${m.prevStars} -> ${m.stars} (${fmtSigned(m.deltaStars)}, ${fmtPct(m.pctStars)}) | \`${m.category}\`${m.latestRelease ? ` | ${m.latestRelease}` : ""} — ${m.taglineZh}`
        );
      }
    }
    if (starMovers1d.notableDrops.length > 0) {
      lines.push(
        `- Notable drops (1d): ${starMovers1d.notableDrops.map((d) => `${d.id} (${d.prevStars}->${d.stars}, ${d.deltaStars})`).join("; ")}`
      );
    }
  }
  lines.push("");

  lines.push(`## 4. Top Star Movers — Existing Repos (${meta.targetDays}d)`);
  if (!starMovers7d) {
    lines.push(`- Unavailable (no ${meta.targetDays}d baseline)`);
  } else {
    lines.push(`- Repos gaining stars (${meta.targetDays}d): ${starMovers7d.gainingCount}`);
    if (starMovers7d.topGainers.length === 0) {
      lines.push(`- No existing repos gained stars in ${meta.targetDays}d.`);
    } else {
      for (const m of starMovers7d.topGainers) {
        lines.push(
          `- **${m.id}**: ${m.prevStars} -> ${m.stars} (${fmtSigned(m.deltaStars)}, ${fmtPct(m.pctStars)}) | \`${m.category}\` — ${m.taglineZh}`
        );
      }
    }
  }
  lines.push("");

  lines.push(`## 5. Breakout & Fast-Growing Repos (${meta.targetDays}d)`);
  lines.push("### Fastest % Star Growth (Existing Repos, prev >= 1 & delta >= 3)");
  if (!breakout7d || breakout7d.fastestPctExisting.length === 0) {
    lines.push("- None matching threshold");
  } else {
    for (const m of breakout7d.fastestPctExisting) {
      lines.push(
        `- **${m.id}**: ${m.prevStars} -> ${m.stars} (${fmtSigned(m.deltaStars)}, ${fmtPct(m.pctStars)}) | \`${m.category}\` — ${m.taglineZh}`
      );
    }
  }
  lines.push(`### Top Newly Discovered Apps (${meta.targetDays}d)`);
  if (!breakout7d || breakout7d.topNewApps.length === 0) {
    lines.push("- None");
  } else {
    for (const app of breakout7d.topNewApps) {
      lines.push(
        `- **${app.id}**: ★ ${app.stars} | \`${app.category}\` | ${app.language} — ${app.taglineZh}`
      );
    }
  }
  lines.push("");

  lines.push("## 6. Overall Star Leaderboard (Top 10)");
  leaderboard.forEach((app, idx) => {
    lines.push(
      `${idx + 1}. **${app.id}** — ★ ${app.stars} (1d: ${fmtSigned(app.delta1d)}, ${meta.targetDays}d: ${fmtSigned(app.delta7d)}) | \`${app.category}\`${app.latestRelease ? ` | ${app.latestRelease}` : ""}`
    );
  });
  lines.push("");

  lines.push("## 7. Release & Push Activity (vs 1d)");
  lines.push("### New/Updated Releases");
  if (releaseActivity.updatedReleases.length === 0) {
    lines.push("- None");
  } else {
    for (const r of releaseActivity.updatedReleases) {
      lines.push(
        `- **${r.id}** (★ ${r.stars}): \`${r.prevRelease ?? "-"}\` -> \`${r.latestRelease}\``
      );
    }
  }
  lines.push(
    `### Active Pushes (updatedAt within 24h): ${releaseActivity.activePushCount} repos`
  );
  if (releaseActivity.topActivePushes.length === 0) {
    lines.push("- None");
  } else {
    for (const app of releaseActivity.topActivePushes) {
      lines.push(
        `- **${app.id}** | ★ ${app.stars} | \`${app.category}\` | ${app.updatedAt}${app.latestRelease ? ` | ${app.latestRelease}` : ""}`
      );
    }
  }
  lines.push("");

  lines.push(`## 8. Category Trends (1d & ${meta.targetDays}d)`);
  lines.push(`| Category | Apps | +1d | +${meta.targetDays}d | Stars | +Stars(1d) | +Stars(${meta.targetDays}d) |`);
  lines.push("| --- | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const c of categories) {
    lines.push(
      `| ${c.category} | ${c.apps} | ${fmtSigned(c.deltaApps1d)} | ${fmtSigned(c.deltaApps7d)} | ${c.stars} | ${fmtSigned(c.deltaStars1d)} | ${fmtSigned(c.deltaStars7d)} |`
    );
  }
  lines.push("");

  lines.push(`## 9. Ecosystem Composition & Emerging Themes (${meta.targetDays}d New Apps)`);
  lines.push(
    `- **Languages (overall top 8)**: ${ecosystem7d.languagesOverall.map((x) => `${x.key} (${x.count})`).join(", ")}`
  );
  lines.push(
    `- **Languages (${meta.targetDays}d new)**: ${ecosystem7d.languagesNew7d.length ? ecosystem7d.languagesNew7d.map((x) => `${x.key} (${x.count})`).join(", ") : "N/A"}`
  );
  lines.push(
    `- **Surfaces (overall)**: ${ecosystem7d.surfacesOverall.map((x) => `${x.key} (${x.count})`).join(", ")}`
  );
  lines.push(
    `- **Surfaces (${meta.targetDays}d new)**: ${ecosystem7d.surfacesNew7d.length ? ecosystem7d.surfacesNew7d.map((x) => `${x.key} (${x.count})`).join(", ") : "N/A"}`
  );
  lines.push(
    `- **Platforms (overall)**: ${ecosystem7d.platformsOverall.map((x) => `${x.key} (${x.count})`).join(", ")}`
  );
  lines.push(
    `- **Platforms (${meta.targetDays}d new)**: ${ecosystem7d.platformsNew7d.length ? ecosystem7d.platformsNew7d.map((x) => `${x.key} (${x.count})`).join(", ") : "N/A"}`
  );
  lines.push(
    `- **Top Non-Generic Tags (${meta.targetDays}d new)**: ${ecosystem7d.topTagsNew7d.length ? ecosystem7d.topTagsNew7d.map((x) => `${x.key} (${x.count})`).join(", ") : "N/A"}`
  );
  lines.push(
    `- **Top Builders (overall top 8)**: ${owners.topOwnersOverall.map((o) => `${o.owner} (${o.apps} apps, ★${o.stars})`).join(", ")}`
  );
  lines.push(
    `- **Active Builders (1d new)**: ${owners.newOwners1d.length ? owners.newOwners1d.map((o) => `${o.owner} (+${o.count}, ★${o.stars})`).join(", ") : "None"}`
  );
  lines.push(
    `- **Prolific Builders (${meta.targetDays}d, >=2 new)**: ${owners.prolificOwners7d.length ? owners.prolificOwners7d.map((o) => `${o.owner} (+${o.count}, ★${o.stars})`).join(", ") : "None"}`
  );

  return `${lines.join("\n")}\n`;
}

async function main() {
  const { json, days } = parseArgs(process.argv.slice(2));
  const raw = await fs.readFile(REGISTRY_PATH, "utf8");
  const currentDoc = JSON.parse(raw);
  const curApps = Array.isArray(currentDoc.apps) ? currentDoc.apps : [];
  const curMap = toAppMap(currentDoc);

  const historyCommits = loadHistoryCommits();
  const dirty = isRegistryDirty();
  const baselineCommits = dirty ? historyCommits : historyCommits.slice(1);

  const currentUpdatedMs = Date.parse(currentDoc.updatedAt);
  const currentTimestampMs = Number.isFinite(currentUpdatedMs)
    ? currentUpdatedMs
    : historyCommits[0]?.timestampMs || Date.now();

  const prev1dCommit = baselineCommits[0] ?? null;
  const prev7dCommit = selectTargetDayCommit(
    baselineCommits,
    currentTimestampMs,
    days
  );

  const prev1dDoc = prev1dCommit ? loadRegistryAtCommit(prev1dCommit.hash) : null;
  const prev7dDoc = prev7dCommit ? loadRegistryAtCommit(prev7dCommit.hash) : null;

  const prev1dMap = toAppMap(prev1dDoc);
  const prev7dMap = toAppMap(prev7dDoc);

  const diff1d = computeSnapshotDiff(curApps, curMap, prev1dMap);
  const diff7d = computeSnapshotDiff(curApps, curMap, prev7dMap);

  const totalStars = sumField(curApps, "stars");
  const totalForks = sumField(curApps, "forks");

  const installOverallCount = curApps.filter((a) => Boolean(a.hasInstallScript)).length;
  const newApps7dRaw = diff7d ? diff7d.newApps : [];
  const installNew7dCount = newApps7dRaw.filter((a) =>
    Boolean(a.hasInstallScript)
  ).length;

  const newApps1d = (diff1d ? diff1d.newApps : [])
    .slice()
    .sort((a, b) => num(b.stars) - num(a.stars) || a.id.localeCompare(b.id))
    .map((app) => summarizeApp(app));

  const starMovers1d = diff1d
    ? {
        gainingCount: diff1d.movers.filter((m) => m.deltaStars > 0).length,
        topGainers: diff1d.movers
          .filter((m) => m.deltaStars > 0)
          .sort((a, b) => b.deltaStars - a.deltaStars || b.stars - a.stars)
          .slice(0, 10),
        notableDrops: diff1d.movers
          .filter((m) => m.deltaStars < 0)
          .sort((a, b) => a.deltaStars - b.deltaStars || b.stars - a.stars)
          .slice(0, 3),
      }
    : null;

  const starMovers7d = diff7d
    ? {
        gainingCount: diff7d.movers.filter((m) => m.deltaStars > 0).length,
        topGainers: diff7d.movers
          .filter((m) => m.deltaStars > 0)
          .sort((a, b) => b.deltaStars - a.deltaStars || b.stars - a.stars)
          .slice(0, 10),
      }
    : null;

  const breakout7d = diff7d
    ? {
        fastestPctExisting: diff7d.movers
          .filter((m) => m.prevStars >= 1 && m.deltaStars >= 3)
          .sort(
            (a, b) =>
              (b.pctStars ?? 0) - (a.pctStars ?? 0) ||
              b.deltaStars - a.deltaStars ||
              b.stars - a.stars
          )
          .slice(0, 5),
        topNewApps: newApps7dRaw
          .slice()
          .sort((a, b) => num(b.stars) - num(a.stars) || a.id.localeCompare(b.id))
          .slice(0, 8)
          .map((app) => summarizeApp(app)),
      }
    : null;

  const mover1dById = new Map(
    (diff1d?.movers || []).map((m) => [m.id.toLowerCase(), m.deltaStars])
  );
  const mover7dById = new Map(
    (diff7d?.movers || []).map((m) => [m.id.toLowerCase(), m.deltaStars])
  );

  const leaderboard = curApps
    .slice()
    .sort(
      (a, b) =>
        num(b.stars) - num(a.stars) ||
        num(b.forks) - num(a.forks) ||
        a.id.localeCompare(b.id)
    )
    .slice(0, 10)
    .map((app) => {
      const key = app.id.toLowerCase();
      return summarizeApp(
        app,
        mover1dById.has(key) ? mover1dById.get(key) : null,
        mover7dById.has(key) ? mover7dById.get(key) : null
      );
    });

  const updatedReleases = (diff1d?.movers || [])
    .filter((m) => (m.latestRelease ?? null) !== (m.prevRelease ?? null))
    .map((m) => ({
      id: m.id,
      stars: m.stars,
      prevRelease: m.prevRelease,
      latestRelease: m.latestRelease,
    }))
    .sort((a, b) => b.stars - a.stars || a.id.localeCompare(b.id));

  const activePushApps = curApps
    .filter((app) => {
      const ms = Date.parse(app.updatedAt);
      if (!Number.isFinite(ms)) return false;
      const age = currentTimestampMs - ms;
      return age <= DAY_MS && age >= -6 * 3600 * 1000;
    })
    .sort((a, b) => num(b.stars) - num(a.stars) || a.id.localeCompare(b.id));

  const categories = buildCategoryStats(
    curApps,
    prev1dDoc?.apps ?? null,
    prev7dDoc?.apps ?? null
  );

  const ecosystem7d = {
    languagesOverall: countByKey(curApps, (a) => [a.language || "Unknown"]).slice(0, 8),
    languagesNew7d: countByKey(newApps7dRaw, (a) => [a.language || "Unknown"]).slice(0, 8),
    surfacesOverall: countByKey(curApps, (a) => a.surfaces || []),
    surfacesNew7d: countByKey(newApps7dRaw, (a) => a.surfaces || []),
    platformsOverall: countByKey(curApps, (a) => a.platforms || []),
    platformsNew7d: countByKey(newApps7dRaw, (a) => a.platforms || []),
    topTagsNew7d: countByKey(newApps7dRaw, (a) =>
      (a.tags || [])
        .map((t) => String(t).toLowerCase())
        .filter((t) => t && !GENERIC_TAGS.has(t))
    ).slice(0, 12),
  };

  const owners = buildOwnerStats(
    curApps,
    diff1d ? diff1d.newApps : [],
    newApps7dRaw
  );

  const report = {
    meta: {
      targetDays: days,
      dirty,
      current: {
        label: dirty
          ? "working-tree"
          : historyCommits[0]?.hash.slice(0, 7) || "disk",
        hash: dirty ? null : historyCommits[0]?.hash || null,
        updatedAt: currentDoc.updatedAt,
      },
      prev1d: prev1dCommit && prev1dDoc
        ? {
            hash: prev1dCommit.hash,
            shortHash: prev1dCommit.hash.slice(0, 7),
            committedAt: prev1dCommit.committedAt,
            count: prev1dDoc.apps?.length ?? 0,
          }
        : null,
      prev7d: prev7dCommit && prev7dDoc
        ? {
            hash: prev7dCommit.hash,
            shortHash: prev7dCommit.hash.slice(0, 7),
            committedAt: prev7dCommit.committedAt,
            actualDays: Number(
              ((currentTimestampMs - prev7dCommit.timestampMs) / DAY_MS).toFixed(1)
            ),
            count: prev7dDoc.apps?.length ?? 0,
          }
        : null,
    },
    summary: {
      totalApps: curApps.length,
      totalStars,
      totalForks,
      installScript: {
        overallCount: installOverallCount,
        overallPct:
          curApps.length > 0
            ? Number(((installOverallCount / curApps.length) * 100).toFixed(1))
            : 0,
        new7dCount: installNew7dCount,
        new7dTotal: newApps7dRaw.length,
        new7dPct:
          newApps7dRaw.length > 0
            ? Number(((installNew7dCount / newApps7dRaw.length) * 100).toFixed(1))
            : 0,
      },
      vs1d: diff1d
        ? {
            netApps: curApps.length - diff1d.prevCount,
            newApps: diff1d.newApps.length,
            removedApps: diff1d.removedApps.length,
            totalStarsDelta: diff1d.totalStarsDelta,
            existingStarsDelta: diff1d.existingStarsDelta,
            newAppsStars: diff1d.newAppsStars,
            removedAppsStars: diff1d.removedAppsStars,
            totalForksDelta: diff1d.totalForksDelta,
          }
        : null,
      vs7d: diff7d
        ? {
            netApps: curApps.length - diff7d.prevCount,
            newApps: diff7d.newApps.length,
            removedApps: diff7d.removedApps.length,
            totalStarsDelta: diff7d.totalStarsDelta,
            existingStarsDelta: diff7d.existingStarsDelta,
            newAppsStars: diff7d.newAppsStars,
            removedAppsStars: diff7d.removedAppsStars,
            totalForksDelta: diff7d.totalForksDelta,
          }
        : null,
    },
    newApps1d,
    starMovers1d,
    starMovers7d,
    breakout7d,
    leaderboard,
    releaseActivity: {
      updatedReleases,
      activePushCount: activePushApps.length,
      topActivePushes: activePushApps.slice(0, 8).map((app) => summarizeApp(app)),
    },
    categories,
    ecosystem7d,
    owners,
  };

  if (json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    process.stdout.write(formatMarkdown(report));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
