import { Code2, FolderTree, Layers, Server } from "lucide-react";
import { CopyButton } from "../components/CopyCommandButton";
import { UI_TEXT, type Locale } from "../lib/i18n";

export function GuidePage({ locale }: { locale: Locale }) {
  const t = UI_TEXT[locale];

  const pluginLayout = `~/.gemini/config/plugins/my-mcp-app/
├── plugin.json        # {"name": "my-mcp-app", "description": "..."}
├── mcp_config.json    # stdio MCP server command & args
├── install.sh         # optional one-line installer
├── assets/
│   ├── logo.svg       # optional icon shown in the directory
│   └── preview.jpg    # optional screenshot
└── dist/              # single-file MCP App HTML + server`;

  const entrypointsSnippet = `// Tool metadata enabling Antigravity Side Pane & Global Sidebar
const PANE_META = {
  ui: { resourceUri: "ui://my-app/index.html" },
  "com.google.antigravity/ui": {
    entrypoints: [
      { type: "aux_pane", title: "My MCP App" },
      { type: "global", title: "My MCP App" }
    ]
  }
};`;

  const apiSnippet = `# Machine-readable directory feed
curl -s https://mcp-apps-market.sleep9ull.workers.dev/api/registry.json

# Filter by query, surface, or sort order
curl -s "https://mcp-apps-market.sleep9ull.workers.dev/api/apps?surface=aux_pane&sort=stars"

# Validate a GitHub repository before submitting
curl -s "https://mcp-apps-market.sleep9ull.workers.dev/api/inspect?repo=sleep9ull/antigravity-worktree-review"`;

  return (
    <div className="mx-auto max-w-4xl px-4 pt-10 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
        {t.guideTitle}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
        {t.guideSubtitle}
      </p>

      <div className="mt-8 space-y-6">
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Layers className="h-4 w-4 text-emerald-500" />
            <span>
              {locale === "zh"
                ? "1. 声明 SEP-1865 ui:// 资源与 Antigravity 宿主位"
                : "1. Declare SEP-1865 ui:// Resources & Antigravity Entrypoints"}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {locale === "zh"
              ? "MCP App 是自带交互式单文件 HTML（MIME: text/html;profile=mcp-app）的 MCP 工具。通过 _meta[\"com.google.antigravity/ui\"].entrypoints 可声明在右侧辅助栏（aux_pane）、对话内联卡片（inline）或全局侧边栏（global）打开。"
              : "An MCP App pairs an MCP tool with a self-contained HTML bundle (MIME: text/html;profile=mcp-app). Set _meta[\"com.google.antigravity/ui\"].entrypoints to expose aux_pane (side panel), inline (chat card), or global (sidebar) views."}
          </p>
          <div className="mt-3 flex items-start justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] p-3.5">
            <pre className="m-0 overflow-x-auto font-mono text-xs leading-relaxed text-[var(--text-primary)]">
              {entrypointsSnippet}
            </pre>
            <CopyButton
              text={entrypointsSnippet}
              label={t.copyInstall}
              copiedLabel={t.copied}
            />
          </div>
        </section>

        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <FolderTree className="h-4 w-4 text-sky-500" />
            <span>
              {locale === "zh"
                ? "2. Antigravity 插件目录结构"
                : "2. Antigravity Plugin Directory Layout"}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {locale === "zh"
              ? "Antigravity 会自动扫描 ~/.gemini/config/plugins/<name>/ 目录下的 plugin.json 与 mcp_config.json，无需额外注册即可在界面中加载。"
              : "Antigravity automatically discovers any folder inside ~/.gemini/config/plugins/<name>/ containing plugin.json and mcp_config.json."}
          </p>
          <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] p-3.5">
            <pre className="m-0 overflow-x-auto font-mono text-xs leading-relaxed text-[var(--text-secondary)]">
              {pluginLayout}
            </pre>
          </div>
        </section>

        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Code2 className="h-4 w-4 text-violet-500" />
            <span>
              {locale === "zh"
                ? "3. 收录到 MCP Apps Market"
                : "3. Publishing to MCP Apps Market"}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {locale === "zh"
              ? "在仓库根目录保留 plugin.json 与 mcp_config.json（建议补充 install.sh 和 assets/logo.svg），随后在 Submit App 页面输入 owner/repo 自动校验并提交 Issue 或 PR 即可。"
              : "Include plugin.json and mcp_config.json in your GitHub repository (plus optional install.sh and assets/logo.svg), then validate your repo on the Submit App page and open an Issue or PR."}
          </p>
        </section>

        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Server className="h-4 w-4 text-amber-500" />
            <span>
              {locale === "zh" ? "4. 开放 Registry API" : "4. Open Registry API"}
            </span>
          </div>
          <div className="mt-3 flex items-start justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] p-3.5">
            <pre className="m-0 overflow-x-auto font-mono text-xs leading-relaxed text-[var(--text-primary)]">
              {apiSnippet}
            </pre>
            <CopyButton text={apiSnippet} label={t.copyInstall} copiedLabel={t.copied} />
          </div>
        </section>
      </div>
    </div>
  );
}
