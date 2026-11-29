import registryData from "../registry/apps.json";
import type {
  CategoryId,
  InspectResult,
  McpAppEntry,
  Platform,
  ReadmeResponse,
  RegistryDocument,
  SurfaceType,
} from "../src/types/app";

export interface Env {
  ASSETS?: Fetcher;
  GITHUB_TOKEN?: string;
}

const typedRegistry = registryData as RegistryDocument;
const GITHUB_REGISTRY_RAW_URL =
  "https://raw.githubusercontent.com/sleep9ull/mcp-apps-market/main/registry/apps.json";
const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

async function loadRegistry(forceRefresh = false): Promise<{
  registry: RegistryDocument;
  source: "github-live" | "bundled";
}> {
  const cache = (caches as unknown as { default?: Cache }).default;
  const cacheKey = new Request("https://mcp-apps-market.internal/cache/registry-v1");

  if (!forceRefresh && cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) {
        const doc = (await hit.json()) as RegistryDocument;
        if (doc && Array.isArray(doc.apps) && doc.apps.length > 0) {
          return { registry: doc, source: "github-live" };
        }
      }
    } catch {
      // ignore cache errors
    }
  }

  try {
    const fetchUrl = forceRefresh
      ? `${GITHUB_REGISTRY_RAW_URL}?t=${Date.now()}`
      : GITHUB_REGISTRY_RAW_URL;
    const res = await fetch(fetchUrl, {
      headers: {
        Accept: "application/json",
        "User-Agent": "mcp-apps-market",
      },
    });
    if (res.ok) {
      const doc = (await res.json()) as RegistryDocument;
      if (doc && Array.isArray(doc.apps) && doc.apps.length > 0) {
        if (cache) {
          try {
            await cache.put(
              cacheKey,
              new Response(JSON.stringify(doc), {
                headers: {
                  "Content-Type": "application/json",
                  "Cache-Control": "public, max-age=300",
                },
              })
            );
          } catch {
            // ignore cache put errors
          }
        }
        return { registry: doc, source: "github-live" };
      }
    }
  } catch {
    // fallback to bundled snapshot
  }

  return { registry: typedRegistry, source: "bundled" };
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
];

function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      ...extraHeaders,
    },
  });
}

function githubHeaders(env: Env, accept = "application/vnd.github+json"): HeadersInit {
  const headers: Record<string, string> = {
    Accept: accept,
    "User-Agent": "mcp-apps-market",
  };
  if (env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  }
  return headers;
}

function normalizeRepoInput(raw: string): string | null {
  let value = raw.trim();
  if (!value) return null;

  value = value
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/^github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/^\/+|\/+$/g, "");

  const parts = value.split("/").filter(Boolean);
  if (parts.length < 2) return null;

  const candidate = `${parts[0]}/${parts[1]}`;
  return REPO_RE.test(candidate) ? candidate : null;
}

async function fetchRawText(
  owner: string,
  repo: string,
  branch: string,
  filePath: string
): Promise<string | null> {
  const res = await fetch(
    `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`,
    { headers: { "User-Agent": "mcp-apps-market" } }
  );
  if (!res.ok) return null;
  return res.text();
}

async function rawHead(
  owner: string,
  repo: string,
  branch: string,
  filePath: string
): Promise<boolean> {
  const res = await fetch(
    `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`,
    { method: "HEAD", headers: { "User-Agent": "mcp-apps-market" } }
  );
  return res.ok;
}

async function findFirstRawAsset(
  owner: string,
  repo: string,
  branch: string,
  candidates: string[]
): Promise<string | null> {
  const results = await Promise.all(
    candidates.map(async (filePath) => ({
      filePath,
      ok: await rawHead(owner, repo, branch, filePath),
    }))
  );
  const found = results.find((item) => item.ok);
  return found
    ? `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${found.filePath}`
    : null;
}

function inferCategory(text: string): CategoryId {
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

function inferSurfaces(text: string): SurfaceType[] {
  const lower = text.toLowerCase();
  const surfaces: SurfaceType[] = [];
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

function inferPlatforms(text: string): Platform[] {
  const lower = text.toLowerCase();
  const hasMac = /\bmacos\b|\bfinder\b|\bios\b|swift/.test(lower);
  const hasWin = /\bwindows\b|win32/.test(lower);
  const hasLinux = /\blinux\b/.test(lower);
  if (hasMac && !hasWin && !hasLinux) return ["macos"];
  if (hasWin && !hasMac && !hasLinux) return ["windows"];
  return ["macos", "windows", "linux"];
}

function toDisplayName(repoName: string): string {
  return repoName
    .replace(/^antigravity[-_]/i, "")
    .replace(/^agy[-_]/i, "AGY ")
    .replace(/[-_]?mcp[-_]?app$/i, "")
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

async function handleApps(
  url: URL,
  env: Env,
  registry: RegistryDocument,
  source: "github-live" | "bundled"
): Promise<Response> {
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const category = url.searchParams.get("category");
  const surface = url.searchParams.get("surface");
  const platform = url.searchParams.get("platform");
  const sort = url.searchParams.get("sort") ?? "featured";
  const wantLive = url.searchParams.get("live") === "1";

  let apps: McpAppEntry[] = [...registry.apps];

  if (wantLive && env.GITHUB_TOKEN) {
    try {
      const cache = (caches as unknown as { default?: Cache }).default;
      const cacheKey = new Request("https://mcp-apps-market.internal/cache/live-stats");
      let statsMap: Record<string, { stars: number; forks: number; updatedAt: string }> | null =
        null;

      if (cache) {
        const cached = await cache.match(cacheKey);
        if (cached) {
          statsMap = (await cached.json()) as Record<
            string,
            { stars: number; forks: number; updatedAt: string }
          >;
        }
      }

      if (!statsMap) {
        const nextMap: Record<string, { stars: number; forks: number; updatedAt: string }> =
          {};
        await Promise.all(
          apps.map(async (app) => {
            try {
              const res = await fetch(`https://api.github.com/repos/${app.id}`, {
                headers: githubHeaders(env),
              });
              if (!res.ok) return;
              const data = (await res.json()) as {
                stargazers_count?: number;
                forks_count?: number;
                pushed_at?: string;
              };
              nextMap[app.id] = {
                stars: data.stargazers_count ?? app.stars,
                forks: data.forks_count ?? app.forks,
                updatedAt: data.pushed_at ?? app.updatedAt,
              };
            } catch {
              // ignore upstream errors per entry
            }
          })
        );
        statsMap = nextMap;
        if (cache) {
          await cache.put(
            cacheKey,
            new Response(JSON.stringify(statsMap), {
              headers: {
                "Content-Type": "application/json",
                "Cache-Control": "public, max-age=900",
              },
            })
          );
        }
      }

      apps = apps.map((app) => {
        const live = statsMap?.[app.id];
        return live ? { ...app, ...live } : app;
      });
    } catch {
      // Fall back silently to bundled registry
    }
  }

  if (q) {
    apps = apps.filter(
      (app) =>
        app.name.toLowerCase().includes(q) ||
        app.id.toLowerCase().includes(q) ||
        app.tagline.toLowerCase().includes(q) ||
        app.taglineZh.toLowerCase().includes(q) ||
        app.description.toLowerCase().includes(q) ||
        app.tags.some((tag) => tag.toLowerCase().includes(q))
    );
  }

  if (category && category !== "all") {
    apps = apps.filter((app) => app.category === category);
  }

  if (surface && surface !== "all") {
    apps = apps.filter((app) => app.surfaces.includes(surface as SurfaceType));
  }

  if (platform && platform !== "all") {
    apps = apps.filter((app) => app.platforms.includes(platform as Platform));
  }

  if (sort === "stars") {
    apps.sort((a, b) => b.stars - a.stars || b.updatedAt.localeCompare(a.updatedAt));
  } else if (sort === "updated") {
    apps.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } else {
    apps.sort((a, b) => {
      const feat = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
      if (feat !== 0) return feat;
      const ver = Number(Boolean(b.verified)) - Number(Boolean(a.verified));
      if (ver !== 0) return ver;
      return b.stars - a.stars || b.updatedAt.localeCompare(a.updatedAt);
    });
  }

  return jsonResponse(
    {
      schemaVersion: registry.schemaVersion,
      updatedAt: registry.updatedAt,
      count: apps.length,
      total: registry.apps.length,
      apps,
    },
    200,
    {
      "Cache-Control": "public, max-age=120",
      "X-Registry-Source": source,
    }
  );
}

async function handleReadme(
  request: Request,
  url: URL,
  env: Env,
  registry: RegistryDocument
): Promise<Response> {
  const repoParam = url.searchParams.get("repo") ?? "";
  const lang = url.searchParams.get("lang") === "zh" ? "zh" : "en";
  const normalized = normalizeRepoInput(repoParam);

  if (!normalized || !REPO_RE.test(normalized)) {
    return jsonResponse({ error: "Invalid repo parameter. Expected owner/repo." }, 400);
  }

  const cache = (caches as unknown as { default?: Cache }).default;
  const cacheUrl = new URL(request.url);
  cacheUrl.search = `?repo=${normalized}&lang=${lang}`;
  const cacheKey = new Request(cacheUrl.toString());

  try {
    if (cache) {
      const hit = await cache.match(cacheKey);
      if (hit) return hit;
    }
  } catch {
    // ignore cache errors
  }

  const [owner, repo] = normalized.split("/");
  const listed = registry.apps.find(
    (entry) => entry.id.toLowerCase() === normalized.toLowerCase()
  );

  let branch = listed?.defaultBranch || "main";
  if (!listed) {
    try {
      const res = await fetch(`https://api.github.com/repos/${normalized}`, {
        headers: githubHeaders(env),
      });
      if (res.ok) {
        const data = (await res.json()) as { default_branch?: string };
        if (data.default_branch) branch = data.default_branch;
      }
    } catch {
      // keep fallback branch
    }
  }

  const [zhCnExists, zhExists] = await Promise.all([
    rawHead(owner, repo, branch, "README.zh-CN.md"),
    rawHead(owner, repo, branch, "README.zh.md"),
  ]);
  const zhFile = zhCnExists ? "README.zh-CN.md" : zhExists ? "README.zh.md" : null;
  const hasZh = Boolean(zhFile);

  let filename = "README.md";
  let markdown: string | null = null;

  if (lang === "zh" && zhFile) {
    markdown = await fetchRawText(owner, repo, branch, zhFile);
    if (markdown) filename = zhFile;
  }

  if (!markdown) {
    markdown = await fetchRawText(owner, repo, branch, "README.md");
    if (!markdown && branch !== "master") {
      const masterMd = await fetchRawText(owner, repo, "master", "README.md");
      if (masterMd) {
        branch = "master";
        markdown = masterMd;
      }
    }
  }

  if (!markdown) {
    return jsonResponse({ error: `README not found for ${normalized}` }, 404);
  }

  const payload: ReadmeResponse = {
    repo: normalized,
    branch,
    filename,
    markdown,
    hasZh,
  };

  const response = jsonResponse(payload, 200, {
    "Cache-Control": "public, max-age=1800",
  });

  try {
    if (cache) {
      await cache.put(cacheKey, response.clone());
    }
  } catch {
    // ignore cache put errors
  }

  return response;
}

async function handleInspect(
  request: Request,
  url: URL,
  env: Env,
  registry: RegistryDocument
): Promise<Response> {
  const rawRepo = url.searchParams.get("repo") ?? "";
  const normalized = normalizeRepoInput(rawRepo);

  if (!normalized) {
    return jsonResponse(
      { error: "Please enter a valid GitHub repository (owner/repo or GitHub URL)." },
      400
    );
  }

  const cache = (caches as unknown as { default?: Cache }).default;
  const cacheUrl = new URL(request.url);
  cacheUrl.search = `?repo=${normalized}`;
  const cacheKey = new Request(cacheUrl.toString());

  try {
    if (cache) {
      const hit = await cache.match(cacheKey);
      if (hit) return hit;
    }
  } catch {
    // ignore
  }

  const [owner, repo] = normalized.split("/");
  const repoRes = await fetch(`https://api.github.com/repos/${normalized}`, {
    headers: githubHeaders(env),
  });

  if (repoRes.status === 404) {
    const notFound: InspectResult = {
      repo: normalized,
      repoExists: false,
      hasPluginJson: false,
      hasMcpConfig: false,
      hasInstallScript: false,
      alreadyListed: false,
      checks: {
        hasReadme: false,
        hasLicense: false,
        hasRelease: false,
        hasLogo: false,
        hasPreview: false,
      },
      error: "GitHub repository not found or is private.",
    };
    return jsonResponse(notFound, 404);
  }

  if (!repoRes.ok) {
    return jsonResponse(
      { error: `GitHub API returned ${repoRes.status}. Try again shortly.` },
      502
    );
  }

  const repoData = (await repoRes.json()) as {
    full_name: string;
    name: string;
    owner: { login: string };
    description: string | null;
    html_url: string;
    homepage: string | null;
    default_branch: string;
    language: string | null;
    license: { spdx_id?: string } | null;
    stargazers_count: number;
    forks_count: number;
    pushed_at: string;
    topics?: string[];
  };

  const branch = repoData.default_branch || "main";

  const [pluginRaw, hasMcpConfig, hasInstallScript, hasReadme, releaseRes, logoUrl, previewUrl] =
    await Promise.all([
      fetchRawText(owner, repo, branch, "plugin.json"),
      rawHead(owner, repo, branch, "mcp_config.json"),
      rawHead(owner, repo, branch, "install.sh"),
      rawHead(owner, repo, branch, "README.md"),
      fetch(`https://api.github.com/repos/${normalized}/releases/latest`, {
        headers: githubHeaders(env),
      }).catch(() => null),
      findFirstRawAsset(owner, repo, branch, LOGO_CANDIDATES),
      findFirstRawAsset(owner, repo, branch, PREVIEW_CANDIDATES),
    ]);

  let pluginJson: InspectResult["pluginJson"] = null;
  if (pluginRaw) {
    try {
      const parsed = JSON.parse(pluginRaw) as {
        name?: string;
        description?: string;
        version?: string;
      };
      pluginJson = {
        name: parsed.name,
        description: parsed.description,
        version: parsed.version,
      };
    } catch {
      pluginJson = {};
    }
  }

  let latestRelease: string | null = null;
  if (releaseRes && releaseRes.ok) {
    try {
      const rel = (await releaseRes.json()) as { tag_name?: string };
      latestRelease = rel.tag_name ?? null;
    } catch {
      latestRelease = null;
    }
  }

  const pluginName =
    (typeof pluginJson?.name === "string" && pluginJson.name.trim()) || repoData.name;
  const desc = repoData.description || pluginJson?.description || "";
  const combinedText = `${repoData.name} ${desc} ${(repoData.topics ?? []).join(" ")}`;
  const alreadyListed = registry.apps.some(
    (entry) => entry.id.toLowerCase() === repoData.full_name.toLowerCase()
  );

  const cloneCommand = `git clone https://github.com/${repoData.full_name}.git ~/.gemini/config/plugins/${pluginName}`;
  const installCommand = hasInstallScript
    ? `curl -fsSL https://raw.githubusercontent.com/${repoData.full_name}/${branch}/install.sh | bash`
    : cloneCommand;

  const license =
    repoData.license?.spdx_id && repoData.license.spdx_id !== "NOASSERTION"
      ? repoData.license.spdx_id
      : "Unknown";

  const suggestedEntry: McpAppEntry = {
    id: repoData.full_name,
    owner: repoData.owner.login,
    repo: repoData.name,
    name: toDisplayName(repoData.name),
    pluginName,
    tagline: desc || "Antigravity MCP App plugin",
    taglineZh: desc || "Antigravity MCP App 插件",
    description: desc || "Antigravity MCP App plugin",
    category: inferCategory(combinedText),
    surfaces: inferSurfaces(combinedText),
    platforms: inferPlatforms(combinedText),
    tags:
      repoData.topics && repoData.topics.length > 0
        ? repoData.topics.slice(0, 5)
        : ["antigravity", "mcp-app"],
    featured: false,
    verified: Boolean(pluginRaw && hasMcpConfig),
    repoUrl: repoData.html_url,
    homepageUrl: repoData.homepage ?? "",
    defaultBranch: branch,
    language: repoData.language || "Unknown",
    license,
    stars: repoData.stargazers_count ?? 0,
    forks: repoData.forks_count ?? 0,
    updatedAt: repoData.pushed_at || new Date().toISOString(),
    latestRelease,
    hasInstallScript,
    installCommand,
    cloneCommand,
    logoUrl,
    previewUrl,
  };

  const result: InspectResult = {
    repo: repoData.full_name,
    repoExists: true,
    hasPluginJson: Boolean(pluginRaw),
    hasMcpConfig,
    hasInstallScript,
    alreadyListed,
    checks: {
      hasReadme,
      hasLicense: license !== "Unknown",
      hasRelease: Boolean(latestRelease),
      hasLogo: Boolean(logoUrl),
      hasPreview: Boolean(previewUrl),
    },
    pluginJson,
    suggestedEntry,
  };

  const response = jsonResponse(result, 200, {
    "Cache-Control": "public, max-age=300",
  });

  try {
    if (cache) {
      await cache.put(cacheKey, response.clone());
    }
  } catch {
    // ignore
  }

  return response;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS" && url.pathname.startsWith("/api/")) {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        },
      });
    }

    const forceRefresh = url.searchParams.get("refresh") === "1";

    if (url.pathname === "/api/health") {
      const { registry, source } = await loadRegistry(forceRefresh);
      return jsonResponse({
        ok: true,
        count: registry.apps.length,
        updatedAt: registry.updatedAt,
        source,
      });
    }

    if (url.pathname === "/api/registry.json") {
      const { registry, source } = await loadRegistry(forceRefresh);
      return jsonResponse(registry, 200, {
        "Cache-Control": "public, max-age=300",
        "X-Registry-Source": source,
      });
    }

    if (url.pathname === "/api/apps") {
      const { registry, source } = await loadRegistry(forceRefresh);
      return handleApps(url, env, registry, source);
    }

    if (url.pathname === "/api/readme") {
      const { registry } = await loadRegistry(forceRefresh);
      return handleReadme(request, url, env, registry);
    }

    if (url.pathname === "/api/inspect") {
      const { registry } = await loadRegistry(forceRefresh);
      return handleInspect(request, url, env, registry);
    }

    if (url.pathname.startsWith("/api/")) {
      return jsonResponse({ error: "Not found" }, 404);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not found", { status: 404 });
  },
};
