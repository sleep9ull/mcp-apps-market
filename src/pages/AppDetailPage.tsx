import DOMPurify from "dompurify";
import {
  ArrowLeft,
  BadgeCheck,
  ExternalLink,
  GitFork,
  Globe,
  Star,
  Tag,
  Terminal,
} from "lucide-react";
import { marked } from "marked";
import { useEffect, useMemo, useState } from "react";
import { AppLogo } from "../components/AppLogo";
import { CopyButton } from "../components/CopyCommandButton";
import { PlatformBadge, SurfacePill } from "../components/SurfacePill";
import { formatRelativeTime, formatStars } from "../lib/format";
import { CATEGORY_LABELS, UI_TEXT, type Locale } from "../lib/i18n";
import type { McpAppEntry, ReadmeResponse } from "../types/app";

interface AppDetailPageProps {
  owner: string;
  repo: string;
  apps: McpAppEntry[];
  locale: Locale;
  onNavigate: (path: string) => void;
}

type InstallTab = "oneliner" | "clone" | "agent";

function rewriteRelativeUrl(rawUrl: string, base: string): string {
  if (
    !rawUrl ||
    rawUrl.startsWith("http://") ||
    rawUrl.startsWith("https://") ||
    rawUrl.startsWith("#") ||
    rawUrl.startsWith("mailto:") ||
    rawUrl.startsWith("data:")
  ) {
    return rawUrl;
  }
  const clean = rawUrl.replace(/^\.\//, "").replace(/^\/+/, "");
  return `${base}${clean}`;
}

function renderReadmeHtml(
  markdown: string,
  owner: string,
  repo: string,
  branch: string
): string {
  const parsed = marked.parse(markdown, { async: false, gfm: true, breaks: false });
  const sanitized = DOMPurify.sanitize(typeof parsed === "string" ? parsed : "");

  if (typeof window === "undefined") return sanitized;

  const doc = new DOMParser().parseFromString(sanitized, "text/html");
  const rawBase = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/`;
  const blobBase = `https://github.com/${owner}/${repo}/blob/${branch}/`;

  for (const img of doc.querySelectorAll("img")) {
    const src = img.getAttribute("src");
    if (src) {
      img.setAttribute("src", rewriteRelativeUrl(src, rawBase));
      img.setAttribute("loading", "lazy");
    }
  }

  for (const link of doc.querySelectorAll("a")) {
    const href = link.getAttribute("href");
    if (href) {
      if (!href.startsWith("#")) {
        link.setAttribute("href", rewriteRelativeUrl(href, blobBase));
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noreferrer");
      }
    }
  }

  return doc.body.innerHTML;
}

export function AppDetailPage({
  owner,
  repo,
  apps,
  locale,
  onNavigate,
}: AppDetailPageProps) {
  const t = UI_TEXT[locale];
  const fullId = `${owner}/${repo}`;

  const app = useMemo(
    () =>
      apps.find((entry) => entry.id.toLowerCase() === fullId.toLowerCase()) ?? null,
    [apps, fullId]
  );

  const [installTab, setInstallTab] = useState<InstallTab>(
    app?.hasInstallScript ? "oneliner" : "clone"
  );
  const [readmeLang, setReadmeLang] = useState<Locale>(locale);
  const [readmeState, setReadmeState] = useState<{
    loading: boolean;
    error: string | null;
    data: ReadmeResponse | null;
  }>({ loading: true, error: null, data: null });
  const [previewFailed, setPreviewFailed] = useState(false);

  useEffect(() => {
    setInstallTab(app?.hasInstallScript ? "oneliner" : "clone");
    setPreviewFailed(false);
  }, [app?.id, app?.hasInstallScript]);

  useEffect(() => {
    let active = true;
    setReadmeState({ loading: true, error: null, data: null });

    fetch(`/api/readme?repo=${encodeURIComponent(fullId)}&lang=${readmeLang}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as ReadmeResponse;
      })
      .then((data) => {
        if (active) {
          setReadmeState({ loading: false, error: null, data });
        }
      })
      .catch((err) => {
        if (active) {
          setReadmeState({
            loading: false,
            error: err instanceof Error ? err.message : "Failed to load README",
            data: null,
          });
        }
      });

    return () => {
      active = false;
    };
  }, [fullId, readmeLang]);

  const readmeHtml = useMemo(() => {
    if (!readmeState.data) return "";
    return renderReadmeHtml(
      readmeState.data.markdown,
      owner,
      repo,
      readmeState.data.branch || app?.defaultBranch || "main"
    );
  }, [readmeState.data, owner, repo, app?.defaultBranch]);

  const pluginName = app?.pluginName || repo;
  const cloneCmd =
    app?.cloneCommand ||
    `git clone https://github.com/${fullId}.git ~/.gemini/config/plugins/${pluginName}`;
  const oneLinerCmd = app?.installCommand || cloneCmd;
  const agentPrompt = `Install the Antigravity MCP App ${fullId} into ~/.gemini/config/plugins/${pluginName} by running its setup steps, then verify plugin.json and mcp_config.json.`;

  const activeCommand =
    installTab === "oneliner"
      ? oneLinerCmd
      : installTab === "clone"
        ? cloneCmd
        : agentPrompt;

  const activeHint =
    installTab === "oneliner"
      ? t.installHintOneLiner
      : installTab === "clone"
        ? t.installHintClone
        : t.installHintAgent;

  const repoUrl = app?.repoUrl || `https://github.com/${fullId}`;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 font-mono text-xs text-[var(--text-muted)]">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("/");
          }}
          className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] no-underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{t.backToDirectory}</span>
        </a>
        <span>/</span>
        <span>{owner}</span>
        <span>/</span>
        <span className="text-[var(--text-primary)]">{repo}</span>
      </div>

      {/* Main 2-column grid */}
      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        {/* Left column: Header, Preview, README */}
        <div className="min-w-0 lg:col-span-8">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                <AppLogo
                  logoUrl={app?.logoUrl}
                  owner={owner}
                  name={app?.name || repo}
                  size="lg"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                      {app?.name || repo}
                    </h1>
                    {app?.verified && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] text-emerald-600 dark:text-emerald-300">
                        <BadgeCheck className="h-3 w-3" />
                        {t.verifiedBadge}
                      </span>
                    )}
                    {app?.latestRelease && (
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                        {app.latestRelease}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-mono text-xs text-[var(--text-muted)]">
                    {fullId}
                  </div>
                </div>
              </div>

              <a
                href={repoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--border-strong)] no-underline"
              >
                <span>{t.openGithub}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            {app && (
              <>
                <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {locale === "zh" ? app.taglineZh : app.tagline}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-xs text-[var(--text-secondary)]">
                    {CATEGORY_LABELS[app.category][locale]}
                  </span>
                  {app.surfaces.map((s) => (
                    <SurfacePill key={s} surface={s} />
                  ))}
                  {app.platforms.map((p) => (
                    <PlatformBadge key={p} platform={p} />
                  ))}
                </div>

                {app.tags.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-4">
                    <Tag className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    {app.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-muted)]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {app?.previewUrl && !previewFailed && (
            <div className="mt-6 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="border-b border-[var(--border-subtle)] px-4 py-2.5 font-mono text-xs text-[var(--text-muted)]">
                {t.previewTitle}
              </div>
              <div className="bg-[var(--bg-code)] p-3">
                <img
                  src={app.previewUrl}
                  alt={`${app.name} preview`}
                  onError={() => setPreviewFailed(true)}
                  className="mx-auto max-h-[420px] w-auto rounded-lg object-contain"
                />
              </div>
            </div>
          )}

          {/* Live README */}
          <div className="mt-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                  {t.readmeTitle}
                </span>
                {readmeState.data?.filename && (
                  <span className="font-mono text-xs text-[var(--text-muted)]">
                    {readmeState.data.filename}
                  </span>
                )}
              </div>

              {readmeState.data?.hasZh && (
                <div className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => setReadmeLang("en")}
                    className={`rounded px-2 py-0.5 cursor-pointer ${
                      readmeLang === "en"
                        ? "bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setReadmeLang("zh")}
                    className={`rounded px-2 py-0.5 cursor-pointer ${
                      readmeLang === "zh"
                        ? "bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    中文
                  </button>
                </div>
              )}
            </div>

            <div className="p-5 sm:p-6">
              {readmeState.loading ? (
                <div className="space-y-3 py-4">
                  <div className="h-4 w-1/3 animate-pulse rounded bg-[var(--bg-elevated)]" />
                  <div className="h-3 w-full animate-pulse rounded bg-[var(--bg-elevated)]" />
                  <div className="h-3 w-5/6 animate-pulse rounded bg-[var(--bg-elevated)]" />
                  <div className="h-3 w-2/3 animate-pulse rounded bg-[var(--bg-elevated)]" />
                  <div className="pt-2 font-mono text-xs text-[var(--text-muted)]">
                    {t.readmeLoading}
                  </div>
                </div>
              ) : readmeState.error ? (
                <div className="py-6 text-sm text-[var(--text-muted)]">
                  <p>{t.readmeError}</p>
                  <a
                    href={repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-xs text-[var(--text-primary)] underline"
                  >
                    <span>{t.openGithub}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ) : (
                <div
                  className="md-prose"
                  dangerouslySetInnerHTML={{ __html: readmeHtml }}
                />
              )}
            </div>
          </div>
        </div>

        {/* Right sticky sidebar */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="lg:sticky lg:top-20 lg:space-y-4">
            {/* Install Panel */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <Terminal className="h-4 w-4 text-emerald-500" />
                <span>{t.installPanelTitle}</span>
              </div>

              <div className="mt-3 flex flex-wrap gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 text-xs">
                {app?.hasInstallScript && (
                  <button
                    type="button"
                    onClick={() => setInstallTab("oneliner")}
                    className={`flex-1 rounded-md px-2 py-1.5 font-medium transition cursor-pointer ${
                      installTab === "oneliner"
                        ? "bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t.tabOneLiner}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInstallTab("clone")}
                  className={`flex-1 rounded-md px-2 py-1.5 font-medium transition cursor-pointer ${
                    installTab === "clone"
                      ? "bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {t.tabGitClone}
                </button>
                <button
                  type="button"
                  onClick={() => setInstallTab("agent")}
                  className={`flex-1 rounded-md px-2 py-1.5 font-medium transition cursor-pointer ${
                    installTab === "agent"
                      ? "bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {t.tabAskAgent}
                </button>
              </div>

              <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] p-3">
                <pre className="m-0 overflow-x-auto whitespace-pre-wrap break-all font-mono text-xs leading-relaxed text-[var(--text-primary)]">
                  {activeCommand}
                </pre>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-[11px] leading-snug text-[var(--text-muted)]">
                  {activeHint}
                </span>
                <CopyButton
                  text={activeCommand}
                  label={t.copyInstall}
                  copiedLabel={t.copied}
                  className="shrink-0"
                />
              </div>
            </div>

            {/* Plugin Metadata */}
            {app && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {t.metadataTitle}
                </h2>

                <dl className="mt-3 divide-y divide-[var(--border-subtle)] text-xs">
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-[var(--text-muted)]">{t.metaStars}</dt>
                    <dd className="inline-flex items-center gap-1 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                      <Star className="h-3.5 w-3.5 text-amber-400" />
                      {formatStars(app.stars)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-[var(--text-muted)]">{t.metaForks}</dt>
                    <dd className="inline-flex items-center gap-1 font-mono tabular-nums text-[var(--text-primary)]">
                      <GitFork className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                      {app.forks}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-[var(--text-muted)]">{t.metaLanguage}</dt>
                    <dd className="font-mono text-[var(--text-primary)]">{app.language}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-[var(--text-muted)]">{t.metaLicense}</dt>
                    <dd className="font-mono text-[var(--text-primary)]">{app.license}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-[var(--text-muted)]">{t.metaRelease}</dt>
                    <dd className="font-mono text-[var(--text-primary)]">
                      {app.latestRelease ?? "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-[var(--text-muted)]">{t.metaPluginDir}</dt>
                    <dd className="font-mono text-[var(--text-primary)]">
                      {app.pluginName}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-[var(--text-muted)]">{t.metaUpdated}</dt>
                    <dd className="font-mono text-[var(--text-primary)]">
                      {formatRelativeTime(app.updatedAt, locale)}
                    </dd>
                  </div>
                </dl>
              </div>
            )}

            {/* Quick Links */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {t.linksTitle}
              </h2>
              <div className="mt-3 flex flex-col gap-2 text-xs">
                <a
                  href={repoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-[var(--text-primary)] hover:border-[var(--border-strong)] no-underline"
                >
                  <span>{t.openGithub}</span>
                  <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                </a>
                <a
                  href={`${repoUrl}/releases`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-[var(--text-primary)] hover:border-[var(--border-strong)] no-underline"
                >
                  <span>{t.openReleases}</span>
                  <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                </a>
                <a
                  href={`${repoUrl}/issues`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-[var(--text-primary)] hover:border-[var(--border-strong)] no-underline"
                >
                  <span>{t.openIssues}</span>
                  <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                </a>
                {app?.homepageUrl && (
                  <a
                    href={app.homepageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-[var(--text-primary)] hover:border-[var(--border-strong)] no-underline"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5" />
                      Homepage
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
