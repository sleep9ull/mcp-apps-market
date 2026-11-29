import { BookOpen, Github, Globe, Moon, Plus, Sun } from "lucide-react";
import { UI_TEXT, type Locale } from "../lib/i18n";

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  locale: Locale;
  onToggleLocale: () => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
}

export const MARKET_REPO_URL = "https://github.com/sleep9ull/mcp-apps-market";

export function Navbar({
  currentPath,
  onNavigate,
  locale,
  onToggleLocale,
  theme,
  onToggleTheme,
}: NavbarProps) {
  const t = UI_TEXT[locale];

  const isDirectory = currentPath === "/" || currentPath.startsWith("/app/");
  const isSubmit = currentPath === "/submit";
  const isGuide = currentPath === "/guide";

  function handleLinkClick(e: React.MouseEvent, path: string) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate(path);
  }

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/85 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, "/")}
            className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-[var(--text-primary)] no-underline"
          >
            <svg
              viewBox="0 0 32 32"
              fill="none"
              className="h-6 w-6 shrink-0"
              aria-hidden="true"
            >
              <rect width="32" height="32" rx="7" fill="#09090B" />
              <rect
                x="0.75"
                y="0.75"
                width="30.5"
                height="30.5"
                rx="6.25"
                stroke="#27272A"
                strokeWidth="1.5"
              />
              <rect x="7" y="7" width="8" height="8" rx="1.75" fill="#FAFAFA" />
              <rect
                x="17"
                y="7"
                width="8"
                height="8"
                rx="1.75"
                stroke="#FAFAFA"
                strokeWidth="1.5"
              />
              <rect
                x="7"
                y="17"
                width="8"
                height="8"
                rx="1.75"
                stroke="#FAFAFA"
                strokeWidth="1.5"
              />
              <path
                d="M21 17V25M17 21H25"
                stroke="#34D399"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <span className="font-mono text-[15px]">{t.brandName}</span>
            <span className="hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] sm:inline-flex">
              {t.brandTag}
            </span>
          </a>

          <nav className="flex items-center gap-1 text-sm">
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, "/")}
              className={`rounded-md px-2.5 py-1.5 transition no-underline ${
                isDirectory
                  ? "bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t.navDirectory}
            </a>
            <a
              href="/submit"
              onClick={(e) => handleLinkClick(e, "/submit")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 transition no-underline ${
                isSubmit
                  ? "bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.navSubmit}</span>
            </a>
            <a
              href="/guide"
              onClick={(e) => handleLinkClick(e, "/guide")}
              className={`hidden items-center gap-1 rounded-md px-2.5 py-1.5 transition no-underline sm:inline-flex ${
                isGuide
                  ? "bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>{t.navGuide}</span>
            </a>
            <a
              href="/api/registry.json"
              target="_blank"
              rel="noreferrer"
              className="hidden rounded-md px-2.5 py-1.5 font-mono text-xs text-[var(--text-muted)] transition hover:text-[var(--text-primary)] no-underline md:inline-flex"
            >
              {t.navApi}
            </a>
          </nav>
        </div>

        <div className="flex items-center gap-1.5">
          <a
            href={MARKET_REPO_URL}
            target="_blank"
            rel="noreferrer"
            title="GitHub Repository"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <Github className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={onToggleLocale}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs transition hover:border-[var(--border-strong)] cursor-pointer"
            title={locale === "en" ? "Switch to 中文" : "Switch to English"}
            aria-label={locale === "en" ? "Switch to Chinese" : "Switch to English"}
          >
            <Globe className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            <span
              className={
                locale === "en"
                  ? "font-semibold text-[var(--text-primary)]"
                  : "text-[var(--text-muted)]"
              }
            >
              EN
            </span>
            <span className="text-[var(--border-strong)]">/</span>
            <span
              className={
                locale === "zh"
                  ? "font-semibold text-[var(--text-primary)]"
                  : "text-[var(--text-muted)]"
              }
            >
              中
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
            title="Toggle theme"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
