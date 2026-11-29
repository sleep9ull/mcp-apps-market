import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  GitPullRequest,
  Loader2,
  Search,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import { CopyButton } from "../components/CopyCommandButton";
import { MARKET_REPO_URL } from "../components/Navbar";
import { CATEGORY_LABELS, UI_TEXT, type Locale } from "../lib/i18n";
import type { CategoryId, InspectResult, McpAppEntry, SurfaceType } from "../types/app";

interface SubmitPageProps {
  locale: Locale;
}

const CATEGORIES: CategoryId[] = [
  "git-review",
  "telemetry",
  "workspace",
  "editor-preview",
  "workflow",
  "mobile-qa",
];

const ALL_SURFACES: SurfaceType[] = ["aux_pane", "inline", "global"];

export function SubmitPage({ locale }: SubmitPageProps) {
  const t = UI_TEXT[locale];
  const [repoInput, setRepoInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InspectResult | null>(null);

  const [categoryOverride, setCategoryOverride] = useState<CategoryId>("workflow");
  const [taglineEn, setTaglineEn] = useState("");
  const [taglineZh, setTaglineZh] = useState("");
  const [surfacesOverride, setSurfacesOverride] = useState<SurfaceType[]>(["aux_pane"]);

  async function inspectRepo(inputValue: string) {
    const value = inputValue.trim();
    if (!value) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch(`/api/inspect?repo=${encodeURIComponent(value)}`);
      const payload = (await res.json()) as InspectResult & { error?: string };
      if (!res.ok && !payload.repoExists) {
        setError(payload.error || `Request failed (${res.status})`);
        return;
      }
      setResult(payload);
      if (payload.suggestedEntry) {
        setCategoryOverride(payload.suggestedEntry.category);
        setTaglineEn(payload.suggestedEntry.tagline);
        setTaglineZh(payload.suggestedEntry.taglineZh);
        setSurfacesOverride(payload.suggestedEntry.surfaces);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to inspect repository");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    inspectRepo(repoInput);
  }

  function toggleSurface(surface: SurfaceType) {
    setSurfacesOverride((prev) => {
      if (prev.includes(surface)) {
        return prev.length > 1 ? prev.filter((item) => item !== surface) : prev;
      }
      return [...prev, surface];
    });
  }

  const finalEntry: McpAppEntry | null = useMemo(() => {
    if (!result?.suggestedEntry) return null;
    return {
      ...result.suggestedEntry,
      category: categoryOverride,
      tagline: taglineEn.trim() || result.suggestedEntry.tagline,
      taglineZh: taglineZh.trim() || result.suggestedEntry.taglineZh,
      surfaces: surfacesOverride,
    };
  }, [result, categoryOverride, taglineEn, taglineZh, surfacesOverride]);

  const jsonSnippet = useMemo(() => {
    if (!finalEntry) return "";
    return JSON.stringify(finalEntry, null, 2);
  }, [finalEntry]);

  const issueHref = useMemo(() => {
    if (!finalEntry) return `${MARKET_REPO_URL}/issues/new`;
    const title = `Add MCP App: ${finalEntry.id}`;
    const body = [
      `### Submit Antigravity MCP App`,
      ``,
      `- **Repository**: ${finalEntry.repoUrl}`,
      `- **Plugin Name**: \`${finalEntry.pluginName}\``,
      `- **Surfaces**: ${finalEntry.surfaces.join(", ")}`,
      ``,
      `\`\`\`json`,
      jsonSnippet,
      `\`\`\``,
    ].join("\n");
    return `${MARKET_REPO_URL}/issues/new?title=${encodeURIComponent(
      title
    )}&body=${encodeURIComponent(body)}`;
  }, [finalEntry, jsonSnippet]);

  return (
    <div className="mx-auto max-w-4xl px-4 pt-10 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
        {t.submitTitle}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
        {t.submitSubtitle}
      </p>

      <form onSubmit={handleSubmit} className="mt-6">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder={t.inspectPlaceholder}
              className="h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-10 pr-4 font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !repoInput.trim()}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[var(--accent-solid)] px-5 text-sm font-medium text-[var(--accent-solid-text)] transition hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{loading ? t.inspecting : t.inspectBtn}</span>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
          <span>{t.tryExample}</span>
          {[
            "sleep9ull/antigravity-worktree-review",
            "jinxingtaire/finder-explorer",
            "Lyl101010/antigravity-codex-monitor",
          ].map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => {
                setRepoInput(example);
                inspectRepo(example);
              }}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {example}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div className="mt-6 flex items-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-500">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && result.repoExists && finalEntry && (
        <div className="mt-8 space-y-6">
          {result.alreadyListed && (
            <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-500">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{t.alreadyListedWarn}</span>
            </div>
          )}

          {/* Checklist */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t.checksTitle} · <span className="font-mono">{result.repo}</span>
            </h2>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {[
                { label: t.checkRepo, ok: result.repoExists },
                { label: t.checkPluginJson, ok: result.hasPluginJson },
                { label: t.checkMcpConfig, ok: result.hasMcpConfig },
                { label: t.checkInstallScript, ok: result.hasInstallScript },
                { label: t.checkReadme, ok: result.checks.hasReadme },
                { label: t.checkNotListed, ok: !result.alreadyListed },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 py-2 text-xs"
                >
                  <span className="text-[var(--text-secondary)]">{item.label}</span>
                  {item.ok ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <XCircle className="h-4 w-4 text-[var(--text-muted)]" />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Customize */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t.customizeTitle}
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-[var(--text-muted)]">
                  {t.fieldCategory}
                </label>
                <select
                  value={categoryOverride}
                  onChange={(e) => setCategoryOverride(e.target.value as CategoryId)}
                  className="mt-1.5 h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs text-[var(--text-primary)] focus:outline-none"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat][locale]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[var(--text-muted)]">
                  {t.metaSurfaces}
                </label>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {ALL_SURFACES.map((surface) => {
                    const active = surfacesOverride.includes(surface);
                    return (
                      <button
                        key={surface}
                        type="button"
                        onClick={() => toggleSurface(surface)}
                        className={`rounded-md border px-2.5 py-1.5 font-mono text-xs cursor-pointer ${
                          active
                            ? "border-[var(--text-primary)] bg-[var(--accent-solid)] text-[var(--accent-solid-text)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {surface}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs text-[var(--text-muted)]">
                  {t.fieldTaglineEn}
                </label>
                <input
                  type="text"
                  value={taglineEn}
                  onChange={(e) => setTaglineEn(e.target.value)}
                  className="mt-1.5 h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs text-[var(--text-primary)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-[var(--text-muted)]">
                  {t.fieldTaglineZh}
                </label>
                <input
                  type="text"
                  value={taglineZh}
                  onChange={(e) => setTaglineZh(e.target.value)}
                  className="mt-1.5 h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs text-[var(--text-primary)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Generated JSON + Submit actions */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {t.generatedEntryTitle}
              </h2>
              <CopyButton
                text={jsonSnippet}
                label={t.copyJson}
                copiedLabel={t.copied}
              />
            </div>

            <pre className="mt-3 max-h-96 overflow-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] p-4 font-mono text-xs leading-relaxed text-[var(--text-secondary)]">
              {jsonSnippet}
            </pre>

            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href={issueHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-solid)] px-4 py-2 text-xs font-medium text-[var(--accent-solid-text)] transition hover:opacity-90 no-underline"
              >
                <span>{t.submitIssueBtn}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={`${MARKET_REPO_URL}/edit/main/registry/apps.json`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--border-strong)] no-underline"
              >
                <GitPullRequest className="h-3.5 w-3.5" />
                <span>{t.submitPrBtn}</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
