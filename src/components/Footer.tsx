import { UI_TEXT, type Locale } from "../lib/i18n";
import { MARKET_REPO_URL } from "./Navbar";

export function Footer({
  locale,
  onNavigate,
}: {
  locale: Locale;
  onNavigate: (path: string) => void;
}) {
  const t = UI_TEXT[locale];

  return (
    <footer className="mt-20 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 py-8">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <span>{t.footerLeft}</span>
          <span className="text-[var(--border-strong)]">·</span>
          <a
            href={MARKET_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] no-underline"
          >
            GitHub
          </a>
          <a
            href="/api/registry.json"
            target="_blank"
            rel="noreferrer"
            className="font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] no-underline"
          >
            /api/registry.json
          </a>
          <a
            href="https://github.com/modelcontextprotocol/ext-apps"
            target="_blank"
            rel="noreferrer"
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] no-underline"
          >
            SEP-1865
          </a>
          <a
            href="/guide"
            onClick={(e) => {
              e.preventDefault();
              onNavigate("/guide");
            }}
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] no-underline"
          >
            {t.navGuide}
          </a>
        </div>
        <div className="font-mono">{t.footerRight}</div>
      </div>
    </footer>
  );
}
