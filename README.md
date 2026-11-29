# MCP Apps Market

Open directory and registry for **Google Antigravity MCP Apps** (SEP-1865 + `com.google.antigravity/ui`), inspired by [skills.sh](https://skills.sh) and deployed on **Cloudflare Workers**.

- **Live Site**: https://mcp-apps-market.sleep9ull.workers.dev
- **Open Registry JSON**: https://mcp-apps-market.sleep9ull.workers.dev/api/registry.json

## Features

- **Curated Antigravity MCP Apps Leaderboard & Grid**: Search, filter by category (`Git & Review`, `Usage & Telemetry`, `Files & Workspace`, `Editor & Preview`, `Agents & Workflow`, `Mobile & QA`), Antigravity surface (`aux_pane`, `inline`, `global`), and OS (`macOS`, `Windows`, `Linux`).
- **One-Click Install Commands**: Copies each plugin's `install.sh` one-liner or `~/.gemini/config/plugins/<name>` `git clone` command, plus an *Ask Antigravity* install prompt.
- **Live GitHub README Viewer**: Fetches and renders `README.md` (and `README.zh-CN.md` when available) with edge caching on Cloudflare Workers.
- **Interactive GitHub Inspector (`/submit`)**: Validates any public GitHub repository (`plugin.json`, `mcp_config.json`, `install.sh`, `README.md`) and generates a ready-to-submit `registry/apps.json` entry.
- **Automated Daily Sync & Live Pull**: Driven by a local Antigravity scheduled automation (daily at 11:00 AM `Asia/Shanghai`) that runs `npm run sync:registry`, commits/pushes to GitHub, and deploys via `cf deploy`, while the Worker dynamically fetches the latest `registry/apps.json` from GitHub with edge caching.

## Development

```bash
npm install
npm run dev        # Runs Vite + Cloudflare Workers locally via `cf dev`
```

### Sync Registry from GitHub

```bash
npm run sync:registry
```

### Typecheck, Build & Deploy to Cloudflare

```bash
npm run typecheck
npm run build      # Builds SPA + Worker bundle via `cf build`
npm run deploy     # Deploys to Cloudflare Workers via `cf deploy`
```

## Submitting an MCP App

1. Ensure your repository includes `plugin.json` and `mcp_config.json` (and optionally `install.sh` + `assets/logo.svg`).
2. Visit `/submit` on the live site to inspect your repo and generate the JSON entry.
3. Open an Issue or PR editing [`registry/apps.json`](./registry/apps.json).
