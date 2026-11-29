import {
  ArrowUpRight,
  BadgeCheck,
  Clock,
  Flame,
  LayoutGrid,
  List,
  Search,
  Sparkles,
  Star,
  Terminal,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AppLogo } from "../components/AppLogo";
import { CopyButton } from "../components/CopyCommandButton";
import { PlatformBadge, SurfacePill } from "../components/SurfacePill";
import { formatRelativeTime, formatStars } from "../lib/format";
import {
  CATEGORY_LABELS,
  PLATFORM_LABELS,
  SURFACE_LABELS,
  UI_TEXT,
  type Locale,
} from "../lib/i18n";
import type { CategoryId, McpAppEntry, Platform, SurfaceType } from "../types/app";

interface HomePageProps {
  apps: McpAppEntry[];
  locale: Locale;
  onNavigate: (path: string) => void;
}

type SortMode = "featured" | "stars" | "updated";
type ViewMode = "leaderboard" | "grid";

const CATEGORIES: Array<CategoryId | "all"> = [
  "all",
  "git-review",
  "telemetry",
  "workspace",
  "editor-preview",
  "workflow",
  "mobile-qa",
];

const SURFACES: Array<SurfaceType | "all"> = ["all", "aux_pane", "inline", "global"];
const PLATFORMS: Array<Platform | "all"> = ["all", "macos", "windows", "linux"];

export function HomePage({ apps, locale, onNavigate }: HomePageProps) {
  const t = UI_TEXT[locale];
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortMode>("featured");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [surface, setSurface] = useState<SurfaceType | "all">("all");
  const [platform, setPlatform] = useState<Platform | "all">("all");
  const [viewMode, setViewMode] = useState<ViewMode>("leaderboard");

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (e.key === "/" && !inInput) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape" && document.activeElement === searchInputRef.current) {
        if (query) {
          setQuery("");
        } else {
          searchInputRef.current?.blur();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [query]);

  const metrics = useMemo(() => {
    const totalStars = apps.reduce((sum, app) => sum + app.stars, 0);
    const sidePaneCount = apps.filter((app) => app.surfaces.includes("aux_pane")).length;
    return {
      totalApps: apps.length,
      totalStars,
      sidePaneCount,
    };
  }, [apps]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: apps.length };
    for (const app of apps) {
      counts[app.category] = (counts[app.category] ?? 0) + 1;
    }
    return counts;
  }, [apps]);

  const spotlightApps = useMemo(() => {
    const featured = apps.filter((a) => a.featured);
    return (featured.length >= 3 ? featured : apps).slice(0, 3);
  }, [apps]);

  const heroFeaturedApp =
    apps.find((a) => a.id === "sleep9ull/antigravity-worktree-review") ?? apps[0];

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = apps.filter((app) => {
      if (category !== "all" && app.category !== category) return false;
      if (surface !== "all" && !app.surfaces.includes(surface)) return false;
      if (platform !== "all" && !app.platforms.includes(platform)) return false;
      if (!q) return true;
      return (
        app.name.toLowerCase().includes(q) ||
        app.id.toLowerCase().includes(q) ||
        app.pluginName.toLowerCase().includes(q) ||
        app.tagline.toLowerCase().includes(q) ||
        app.taglineZh.toLowerCase().includes(q) ||
        app.description.toLowerCase().includes(q) ||
        app.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });

    const sorted = [...list];
    if (sort === "stars") {
      sorted.sort((a, b) => b.stars - a.stars || b.updatedAt.localeCompare(a.updatedAt));
    } else if (sort === "updated") {
      sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    } else {
      sorted.sort((a, b) => {
        const feat = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
        if (feat !== 0) return feat;
        const ver = Number(Boolean(b.verified)) - Number(Boolean(a.verified));
        if (ver !== 0) return ver;
        return b.stars - a.stars || b.updatedAt.localeCompare(a.updatedAt);
      });
    }
    return sorted;
  }, [apps, category, platform, query, sort, surface]);

  function openApp(app: McpAppEntry) {
    onNavigate(`/app/${app.owner}/${app.repo}`);
  }

  function resetAllFilters() {
    setQuery("");
    setCategory("all");
    setSurface("all");
    setPlatform("all");
  }

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-[var(--border-subtle)]">
        <div className="hero-grid-bg pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-6xl px-4 pb-12 pt-12 sm:px-6 sm:pb-16 sm:pt-16">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-[11px] tracking-wider text-[var(--text-secondary)]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span>{t.heroEyebrow}</span>
          </div>

          <div className="mt-5 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <h1 className="text-3xl font-bold tracking-[-0.03em] text-[var(--text-primary)] sm:text-5xl sm:leading-[1.08]">
                {t.heroTitle}
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
                {t.heroSubtitle}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="/submit"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate("/submit");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-solid)] px-4 py-2 text-sm font-medium text-[var(--accent-solid-text)] transition hover:opacity-90 no-underline"
                >
                  <span>{t.heroSubmitCta}</span>
                  <ArrowUpRight className="h-4 w-4" />
                </a>
                <a
                  href="/guide"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate("/guide");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] no-underline"
                >
                  <span>{t.heroGuideCta}</span>
                </a>
              </div>
            </div>

            {heroFeaturedApp && (
              <div className="lg:col-span-5">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-4 shadow-sm">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-emerald-500">
                      <Terminal className="h-3.5 w-3.5" />
                      {t.quickInstallLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => openApp(heroFeaturedApp)}
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <span>{heroFeaturedApp.id}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] px-3 py-2.5">
                    <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-xs text-[var(--text-primary)]">
                      {heroFeaturedApp.installCommand}
                    </code>
                    <CopyButton
                      text={heroFeaturedApp.installCommand}
                      label={t.copyInstall}
                      copiedLabel={t.copied}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Metrics Strip */}
          <div className="mt-10 grid grid-cols-2 divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="px-4 py-3.5">
              <div className="font-mono text-xl font-semibold tabular-nums text-[var(--text-primary)]">
                {metrics.totalApps}
              </div>
              <div className="mt-0.5 text-xs text-[var(--text-muted)]">{t.metricApps}</div>
            </div>
            <div className="px-4 py-3.5">
              <div className="font-mono text-xl font-semibold tabular-nums text-[var(--text-primary)]">
                {formatStars(metrics.totalStars)}
              </div>
              <div className="mt-0.5 text-xs text-[var(--text-muted)]">{t.metricStars}</div>
            </div>
            <div className="px-4 py-3.5">
              <div className="font-mono text-xl font-semibold tabular-nums text-[var(--text-primary)]">
                {metrics.sidePaneCount}
              </div>
              <div className="mt-0.5 text-xs text-[var(--text-muted)]">{t.metricSidePane}</div>
            </div>
            <div className="px-4 py-3.5">
              <div className="font-mono text-xl font-semibold tabular-nums text-[var(--text-primary)]">
                100%
              </div>
              <div className="mt-0.5 text-xs text-[var(--text-muted)]">{t.metricOpenSource}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Container */}
      <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
        {/* Featured Spotlight */}
        <section>
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-[var(--text-primary)]">
                <Sparkles className="h-4 w-4 text-emerald-500" />
                <span>{t.featuredTitle}</span>
              </h2>
              <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                {t.featuredSubtitle}
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {spotlightApps.map((app) => (
              <div
                key={app.id}
                role="button"
                tabIndex={0}
                onClick={() => openApp(app)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openApp(app);
                  }
                }}
                className="group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <AppLogo logoUrl={app.logoUrl} owner={app.owner} name={app.name} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {app.name}
                          </span>
                          {app.verified && (
                            <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          )}
                        </div>
                        <div className="truncate font-mono text-xs text-[var(--text-muted)]">
                          {app.id}
                        </div>
                      </div>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                      <Star className="h-3 w-3 text-amber-400" />
                      {formatStars(app.stars)}
                    </span>
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {locale === "zh" ? app.taglineZh : app.tagline}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                  <div className="flex flex-wrap gap-1.5">
                    {app.surfaces.map((s) => (
                      <SurfacePill key={s} surface={s} />
                    ))}
                  </div>
                  <CopyButton
                    text={app.installCommand}
                    label={t.copyInstall}
                    copiedLabel={t.copied}
                    stopPropagation
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Search & Filters */}
        <section className="mt-10">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-10 pr-14 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)] sm:inline-block">
                  /
                </kbd>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
                <button
                  type="button"
                  onClick={() => setSort("featured")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    sort === "featured"
                      ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span>{t.sortFeatured}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSort("stars")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    sort === "stars"
                      ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Star className="h-3.5 w-3.5" />
                  <span>{t.sortStars}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSort("updated")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    sort === "updated"
                      ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>{t.sortUpdated}</span>
                </button>
              </div>

              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("leaderboard")}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition cursor-pointer ${
                    viewMode === "leaderboard"
                      ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                  title={t.viewLeaderboard}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition cursor-pointer ${
                    viewMode === "grid"
                      ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                  title={t.viewGrid}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Category + Surface + OS Pills */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                const count = categoryCounts[cat] ?? 0;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition cursor-pointer ${
                      active
                        ? "border-[var(--text-primary)] bg-[var(--accent-solid)] font-medium text-[var(--accent-solid-text)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span>{CATEGORY_LABELS[cat][locale]}</span>
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        active ? "opacity-75" : "text-[var(--text-muted)]"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={surface}
                onChange={(e) => setSurface(e.target.value as SurfaceType | "all")}
                aria-label="Filter by surface"
                className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-secondary)] focus:border-[var(--border-strong)] focus:outline-none"
              >
                {SURFACES.map((s) => (
                  <option key={s} value={s}>
                    {SURFACE_LABELS[s][locale]}
                  </option>
                ))}
              </select>

              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as Platform | "all")}
                aria-label="Filter by OS"
                className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-secondary)] focus:border-[var(--border-strong)] focus:outline-none"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {PLATFORM_LABELS[p][locale]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="font-mono">{t.resultsCount(filteredApps.length, apps.length)}</span>
            {(query || category !== "all" || surface !== "all" || platform !== "all") && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="font-mono text-xs text-[var(--text-secondary)] underline hover:text-[var(--text-primary)] cursor-pointer"
              >
                {t.resetFilters}
              </button>
            )}
          </div>
        </section>

        {/* Directory Results */}
        <section className="mt-4">
          {filteredApps.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] py-16 text-center">
              <div className="text-sm font-medium text-[var(--text-primary)]">
                {t.emptyTitle}
              </div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">{t.emptyDesc}</p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
              >
                {t.resetFilters}
              </button>
            </div>
          ) : viewMode === "leaderboard" ? (
            <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="w-12 px-4 py-3 font-medium">{t.colRank}</th>
                      <th className="px-4 py-3 font-medium">{t.colApp}</th>
                      <th className="hidden px-4 py-3 font-medium md:table-cell">
                        {t.colSurfaces}
                      </th>
                      <th className="hidden px-4 py-3 font-medium lg:table-cell">
                        {t.colCategory}
                      </th>
                      <th className="px-4 py-3 text-right font-medium">{t.colStars}</th>
                      <th className="hidden px-4 py-3 text-right font-medium sm:table-cell">
                        {t.colAction}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filteredApps.map((app, index) => (
                      <tr
                        key={app.id}
                        onClick={() => openApp(app)}
                        className="group transition hover:bg-[var(--bg-hover)]/70 cursor-pointer"
                      >
                        <td className="px-4 py-3.5 align-top font-mono text-xs tabular-nums text-[var(--text-muted)]">
                          #{index + 1}
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <div className="flex items-start gap-3">
                            <AppLogo
                              logoUrl={app.logoUrl}
                              owner={app.owner}
                              name={app.name}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-semibold text-[var(--text-primary)] group-hover:underline">
                                  {app.name}
                                </span>
                                {app.verified && (
                                  <BadgeCheck
                                    className="h-3.5 w-3.5 text-emerald-500"
                                    aria-label={t.verifiedBadge}
                                  />
                                )}
                                {app.featured && (
                                  <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.2 font-mono text-[10px] text-emerald-600 dark:text-emerald-300">
                                    {t.featuredBadge}
                                  </span>
                                )}
                                {app.latestRelease && (
                                  <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.2 font-mono text-[10px] text-[var(--text-muted)]">
                                    {app.latestRelease}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 font-mono text-xs text-[var(--text-muted)]">
                                {app.id}
                              </div>
                              <p className="mt-1 line-clamp-1 text-xs text-[var(--text-secondary)]">
                                {locale === "zh" ? app.taglineZh : app.tagline}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="hidden px-4 py-3.5 align-top md:table-cell">
                          <div className="flex flex-wrap gap-1">
                            {app.surfaces.map((s) => (
                              <SurfacePill key={s} surface={s} />
                            ))}
                          </div>
                        </td>
                        <td className="hidden px-4 py-3.5 align-top lg:table-cell">
                          <div className="text-xs text-[var(--text-secondary)]">
                            {CATEGORY_LABELS[app.category][locale]}
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {app.platforms.map((p) => (
                              <PlatformBadge key={p} platform={p} />
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right align-top">
                          <div className="inline-flex items-center justify-end gap-1 font-mono text-xs font-medium tabular-nums text-[var(--text-primary)]">
                            <Star className="h-3.5 w-3.5 text-amber-400" />
                            <span>{formatStars(app.stars)}</span>
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                            {formatRelativeTime(app.updatedAt, locale)}
                          </div>
                        </td>
                        <td className="hidden px-4 py-3.5 text-right align-top sm:table-cell">
                          <CopyButton
                            text={app.installCommand}
                            label={t.copyInstall}
                            copiedLabel={t.copied}
                            stopPropagation
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredApps.map((app) => (
                <div
                  key={app.id}
                  onClick={() => openApp(app)}
                  className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <AppLogo
                          logoUrl={app.logoUrl}
                          owner={app.owner}
                          name={app.name}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                              {app.name}
                            </span>
                            {app.verified && (
                              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                            )}
                          </div>
                          <div className="truncate font-mono text-xs text-[var(--text-muted)]">
                            {app.id}
                          </div>
                        </div>
                      </div>

                      <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                        <Star className="h-3.5 w-3.5 text-amber-400" />
                        {formatStars(app.stars)}
                      </span>
                    </div>

                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {locale === "zh" ? app.taglineZh : app.tagline}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {app.surfaces.map((s) => (
                        <SurfacePill key={s} surface={s} />
                      ))}
                      {app.platforms.map((p) => (
                        <PlatformBadge key={p} platform={p} />
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {app.language} · {formatRelativeTime(app.updatedAt, locale)}
                    </span>
                    <CopyButton
                      text={app.installCommand}
                      label={t.copyInstall}
                      copiedLabel={t.copied}
                      stopPropagation
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
