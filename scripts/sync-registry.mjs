import { execSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REGISTRY_PATH = path.resolve(__dirname, "../registry/apps.json");

const BLOCKLIST = new Set([
  "sleep9ull/mcp-apps-market",
  "futureppo/antigravity_bypass",
  "yuaotian/antigravity-proxy",
  "doggy8088/antigravity.google",
  "openagentsinc/openagents",
]);

const REPO_SEARCH_QUERIES = [
  '"antigravity" "mcp app"',
  '"antigravity" "mcp-app"',
  '"antigravity" "plugin.json"',
];

function getGitHubToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN.trim();
  try {
    return execSync("gh auth token", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

const token = getGitHubToken();

async function fetchWithRetry(url, options = {}, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(15000),
      });
    } catch (err) {
      if (attempt === retries) {
        console.warn(`⚠️  Fetch failed for ${url}: ${err?.message || err}`);
        return null;
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
  return null;
}

async function ghFetchJson(url) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "mcp-apps-market-sync",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetchWithRetry(url, { headers });
  if (!res || !res.ok) {
    return null;
  }
  try {
    return await res.json();
  } catch (err) {
    console.warn(`⚠️  JSON read failed for ${url}: ${err?.message || err}`);
    return null;
  }
}

async function rawExists(owner, repo, branch, filePath) {
  const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
  const res = await fetchWithRetry(url, {
    method: "HEAD",
    headers: { "User-Agent": "mcp-apps-market-sync" },
  });
  return Boolean(res?.ok);
}

async function fetchRawText(owner, repo, branch, filePath) {
  const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
  const res = await fetchWithRetry(url, {
    headers: { "User-Agent": "mcp-apps-market-sync" },
  });
  if (!res || !res.ok) return null;
  try {
    return await res.text();
  } catch (err) {
    console.warn(`⚠️  Text read failed for ${url}: ${err?.message || err}`);
    return null;
  }
}

async function fetchRawJson(owner, repo, branch, filePath) {
  const text = await fetchRawText(owner, repo, branch, filePath);
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const LOGO_CANDIDATES = [
  "assets/logo.svg",
  "assets/logo.png",
  "logo.svg",
  "logo.png",
  "assets/icon.svg",
  "assets/icon.png",
];

const PREVIEW_CANDIDATES = [
  "assets/preview.jpg",
  "assets/preview.png",
  "assets/preview.webp",
  "assets/screenshot.png",
  "assets/screenshot.jpg",
  "preview.png",
  "preview.jpg",
];

async function findFirstAsset(owner, repo, branch, candidates) {
  for (const candidate of candidates) {
    if (await rawExists(owner, repo, branch, candidate)) {
      return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${candidate}`;
    }
  }
  return null;
}

function inferCategory(text) {
  const lower = text.toLowerCase();
  if (/worktree|git|diff|pull request|\bpr\b|review/.test(lower)) return "git-review";
  if (/ios|android|simulator|simctl|qa|mobile/.test(lower)) return "mobile-qa";
  if (/finder|explorer|file/.test(lower)) return "workspace";
  if (/editor|preview|hugo|blog|markdown/.test(lower)) return "editor-preview";
  if (/token|quota|context|usage|telemetry|monitor|dashboard|ledger/.test(lower)) {
    return "telemetry";
  }
  return "workflow";
}

function inferSurfaces(text) {
  const lower = text.toLowerCase();
  const surfaces = [];
  if (/side[- ]?pan|aux_pane|panel|dashboard|monitor|viewer/.test(lower)) {
    surfaces.push("aux_pane");
  }
  if (/inline|card|chip|suggest/.test(lower)) {
    surfaces.push("inline");
  }
  if (/global|sidebar/.test(lower)) {
    surfaces.push("global");
  }
  return surfaces.length > 0 ? surfaces : ["aux_pane"];
}

function inferPlatforms(text) {
  const lower = text.toLowerCase();
  const hasMac = /\bmacos\b|\bfinder\b|\bios\b|swift/.test(lower);
  const hasWin = /\bwindows\b|win32/.test(lower);
  const hasLinux = /\blinux\b/.test(lower);
  if (hasMac && !hasWin && !hasLinux) return ["macos"];
  if (hasWin && !hasMac && !hasLinux) return ["windows"];
  return ["macos", "windows", "linux"];
}

function toDisplayName(repoName) {
  return repoName
    .replace(/^antigravity[-_]/i, "")
    .replace(/^agy[-_]/i, "AGY ")
    .replace(/[-_]?mcp[-_]?app$/i, "")
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

async function discoverNewEntries(existingIds) {
  const candidatesMap = new Map();

  for (const query of REPO_SEARCH_QUERIES) {
    const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(
      query
    )}&sort=updated&per_page=30`;
    const res = await ghFetchJson(url);
    for (const item of res?.items ?? []) {
      if (!item?.full_name) continue;
      const key = item.full_name.toLowerCase();
      if (existingIds.has(key) || BLOCKLIST.has(key)) continue;
      if (item.fork || item.archived || item.private) continue;
      if (!candidatesMap.has(key)) {
        candidatesMap.set(key, item);
      }
    }
  }

  try {
    const codeUrl = `https://api.github.com/search/code?q=${encodeURIComponent(
      '"com.google.antigravity/ui"'
    )}&per_page=30`;
    const codeRes = await ghFetchJson(codeUrl);
    for (const item of codeRes?.items ?? []) {
      const repoObj = item?.repository;
      if (!repoObj?.full_name) continue;
      const key = repoObj.full_name.toLowerCase();
      if (existingIds.has(key) || BLOCKLIST.has(key)) continue;
      if (repoObj.fork || repoObj.private) continue;
      if (!candidatesMap.has(key)) {
        candidatesMap.set(key, null);
      }
    }
  } catch {
    // code search may be rate-limited or require auth; skip gracefully
  }

  const discovered = [];
  for (const [key, cachedRepo] of candidatesMap.entries()) {
    const repoData =
      cachedRepo && cachedRepo.default_branch
        ? cachedRepo
        : await ghFetchJson(`https://api.github.com/repos/${key}`);

    if (!repoData || repoData.fork || repoData.archived || repoData.private) {
      continue;
    }

    const fullName = repoData.full_name;
    const owner = repoData.owner?.login || fullName.split("/")[0];
    const repo = repoData.name || fullName.split("/")[1];
    const branch = repoData.default_branch || "main";

    const [pluginJson, hasMcpConfig, readmeText] = await Promise.all([
      fetchRawJson(owner, repo, branch, "plugin.json"),
      rawExists(owner, repo, branch, "mcp_config.json"),
      fetchRawText(owner, repo, branch, "README.md"),
    ]);

    if (!pluginJson || !hasMcpConfig) {
      continue;
    }

    const signalText = [
      fullName,
      repoData.description || "",
      (repoData.topics ?? []).join(" "),
      pluginJson.name || "",
      pluginJson.description || "",
      readmeText || "",
    ].join("\n");

    const mentionsAntigravity =
      /antigravity|\bagy\b|com\.google\.antigravity\/ui/i.test(signalText);
    const mentionsMcpApp =
      /mcp[- ]?app|text\/html;profile=mcp-app|com\.google\.antigravity\/ui/i.test(
        signalText
      );

    if (!mentionsAntigravity || !mentionsMcpApp) {
      continue;
    }

    const pluginName =
      (typeof pluginJson.name === "string" && pluginJson.name.trim()) || repo;
    const desc =
      repoData.description ||
      pluginJson.description ||
      "Antigravity MCP App plugin";
    const metaText = `${repo} ${desc} ${(repoData.topics ?? []).join(" ")} ${
      pluginJson.description || ""
    }`;

    const surfaceText = `${metaText} ${readmeText?.slice(0, 1500) || ""}`;

    const [releaseData, hasInstallScript, logoUrl, previewUrl] = await Promise.all([
      ghFetchJson(`https://api.github.com/repos/${owner}/${repo}/releases/latest`),
      rawExists(owner, repo, branch, "install.sh"),
      findFirstAsset(owner, repo, branch, LOGO_CANDIDATES),
      findFirstAsset(owner, repo, branch, PREVIEW_CANDIDATES),
    ]);

    const cloneCommand = `git clone https://github.com/${fullName}.git ~/.gemini/config/plugins/${pluginName}`;
    const installCommand = hasInstallScript
      ? `curl -fsSL https://raw.githubusercontent.com/${fullName}/${branch}/install.sh | bash`
      : cloneCommand;

    const entry = {
      id: fullName,
      owner,
      repo,
      name: toDisplayName(repo),
      pluginName,
      tagline: desc,
      taglineZh: desc,
      description: desc,
      category: inferCategory(metaText),
      surfaces: inferSurfaces(surfaceText),
      platforms: inferPlatforms(metaText),
      tags:
        repoData.topics && repoData.topics.length > 0
          ? repoData.topics.slice(0, 5)
          : ["antigravity", "mcp-app"],
      featured: false,
      verified: true,
      repoUrl: repoData.html_url || `https://github.com/${fullName}`,
      homepageUrl: repoData.homepage ?? "",
      defaultBranch: branch,
      language: repoData.language || "Unknown",
      license:
        repoData.license?.spdx_id && repoData.license.spdx_id !== "NOASSERTION"
          ? repoData.license.spdx_id
          : "Unknown",
      stars:
        typeof repoData.stargazers_count === "number"
          ? repoData.stargazers_count
          : 0,
      forks:
        typeof repoData.forks_count === "number" ? repoData.forks_count : 0,
      updatedAt:
        repoData.pushed_at || repoData.updated_at || new Date().toISOString(),
      latestRelease: releaseData?.tag_name ?? null,
      hasInstallScript,
      installCommand,
      cloneCommand,
      logoUrl,
      previewUrl,
    };

    discovered.push(entry);
    existingIds.add(fullName.toLowerCase());
    console.log(
      `+ Discovered ${entry.id} | ★ ${entry.stars} | plugin=${entry.pluginName}`
    );
  }

  return discovered;
}

async function syncEntry(entry) {
  const { owner, repo } = entry;
  const repoData = await ghFetchJson(
    `https://api.github.com/repos/${owner}/${repo}`
  );
  if (!repoData) {
    console.warn(`⚠️  Skipped ${entry.id}: GitHub API returned non-OK`);
    return entry;
  }

  const branch = repoData.default_branch || entry.defaultBranch || "main";

  const [releaseData, pluginJson, hasInstallScript, logoUrl, previewUrl] =
    await Promise.all([
      ghFetchJson(
        `https://api.github.com/repos/${owner}/${repo}/releases/latest`
      ),
      fetchRawJson(owner, repo, branch, "plugin.json"),
      rawExists(owner, repo, branch, "install.sh"),
      findFirstAsset(owner, repo, branch, LOGO_CANDIDATES),
      findFirstAsset(owner, repo, branch, PREVIEW_CANDIDATES),
    ]);

  const pluginName =
    (typeof pluginJson?.name === "string" && pluginJson.name.trim()) ||
    entry.pluginName ||
    repo;

  const cloneCommand = `git clone https://github.com/${owner}/${repo}.git ~/.gemini/config/plugins/${pluginName}`;
  const installCommand = hasInstallScript
    ? `curl -fsSL https://raw.githubusercontent.com/${owner}/${repo}/${branch}/install.sh | bash`
    : cloneCommand;

  return {
    ...entry,
    pluginName,
    description: repoData.description || entry.description,
    repoUrl: repoData.html_url || entry.repoUrl,
    homepageUrl: repoData.homepage ?? entry.homepageUrl ?? "",
    defaultBranch: branch,
    language: repoData.language || entry.language || "Unknown",
    license:
      repoData.license?.spdx_id && repoData.license.spdx_id !== "NOASSERTION"
        ? repoData.license.spdx_id
        : entry.license || "Unknown",
    stars:
      typeof repoData.stargazers_count === "number"
        ? repoData.stargazers_count
        : entry.stars,
    forks:
      typeof repoData.forks_count === "number"
        ? repoData.forks_count
        : entry.forks,
    updatedAt: repoData.pushed_at || repoData.updated_at || entry.updatedAt,
    latestRelease: releaseData?.tag_name ?? entry.latestRelease ?? null,
    hasInstallScript,
    installCommand,
    cloneCommand,
    logoUrl: logoUrl ?? entry.logoUrl ?? null,
    previewUrl: previewUrl ?? entry.previewUrl ?? null,
  };
}

async function main() {
  const skipDiscover = process.argv.includes("--no-discover");
  const raw = await fs.readFile(REGISTRY_PATH, "utf8");
  const doc = JSON.parse(raw);

  const existingIds = new Set(doc.apps.map((app) => app.id.toLowerCase()));
  const discovered = skipDiscover ? [] : await discoverNewEntries(existingIds);

  console.log(`Syncing ${doc.apps.length} existing Antigravity MCP Apps from GitHub...`);
  const synced = [];
  for (const app of doc.apps) {
    const next = await syncEntry(app);
    synced.push(next);
    console.log(
      `✓ ${next.id} | ★ ${next.stars} | plugin=${next.pluginName} | install.sh=${next.hasInstallScript} | release=${next.latestRelease ?? "-"}`
    );
  }

  const allApps = [...synced, ...discovered];
  const nextDoc = {
    schemaVersion: doc.schemaVersion ?? 1,
    updatedAt: new Date().toISOString(),
    count: allApps.length,
    apps: allApps,
  };

  await fs.writeFile(REGISTRY_PATH, `${JSON.stringify(nextDoc, null, 2)}\n`);
  console.log(
    `Updated ${REGISTRY_PATH} (total=${allApps.length}, newlyDiscovered=${discovered.length})`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
