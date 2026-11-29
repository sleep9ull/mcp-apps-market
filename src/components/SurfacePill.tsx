import type { Platform, SurfaceType } from "../types/app";

const SURFACE_STYLES: Record<SurfaceType, { label: string; dot: string; badge: string }> = {
  aux_pane: {
    label: "aux_pane",
    dot: "bg-emerald-400",
    badge:
      "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  inline: {
    label: "inline",
    dot: "bg-sky-400",
    badge: "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  },
  global: {
    label: "global",
    dot: "bg-violet-400",
    badge: "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  },
};

export function SurfacePill({ surface }: { surface: SurfaceType }) {
  const style = SURFACE_STYLES[surface];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] leading-tight ${style.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}

const PLATFORM_SHORT: Record<Platform, string> = {
  macos: "macOS",
  windows: "Win",
  linux: "Linux",
};

export function PlatformBadge({ platform }: { platform: Platform }) {
  return (
    <span className="inline-flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
      {PLATFORM_SHORT[platform]}
    </span>
  );
}
