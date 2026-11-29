import { execSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REGISTRY_PATH = path.resolve(__dirname, "../registry/apps.json");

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

async function ghFetchJson(url) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "mcp-apps-market-sync",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    return null;
  }
  return res.json();
}

async function rawExists(owner, repo, branch, filePath) {
  const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
  const res = await fetch(url, {
    method: "HEAD",
    headers: { "User-Agent": "mcp-apps-market-sync" },
  });
  return res.ok;
}

async function fetchRawJson(owner, repo, branch, filePath) {
  const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "mcp-apps-market-sync" },
  });
  if (!res.ok) return null;
  try {
    return await res.json();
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
  const raw = await fs.readFile(REGISTRY_PATH, "utf8");
  const doc = JSON.parse(raw);

  console.log(`Syncing ${doc.apps.length} Antigravity MCP Apps from GitHub...`);
  const synced = [];
  for (const app of doc.apps) {
    const next = await syncEntry(app);
    synced.push(next);
    console.log(
      `✓ ${next.id} | ★ ${next.stars} | plugin=${next.pluginName} | install.sh=${next.hasInstallScript} | release=${next.latestRelease ?? "-"}`
    );
  }

  const nextDoc = {
    schemaVersion: doc.schemaVersion ?? 1,
    updatedAt: new Date().toISOString(),
    count: synced.length,
    apps: synced,
  };

  await fs.writeFile(REGISTRY_PATH, `${JSON.stringify(nextDoc, null, 2)}\n`);
  console.log(`Updated ${REGISTRY_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
