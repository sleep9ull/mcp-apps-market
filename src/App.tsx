import { useEffect, useState } from "react";
import registryData from "../registry/apps.json";
import { Footer } from "./components/Footer";
import { Navbar } from "./components/Navbar";
import type { Locale } from "./lib/i18n";
import { AppDetailPage } from "./pages/AppDetailPage";
import { GuidePage } from "./pages/GuidePage";
import { HomePage } from "./pages/HomePage";
import { SubmitPage } from "./pages/SubmitPage";
import type { McpAppEntry, RegistryDocument } from "./types/app";

const initialRegistry = registryData as RegistryDocument;

function getInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem("mcp_apps_locale");
    if (saved === "zh" || saved === "en") return saved;
  } catch {
    // ignore
  }
  return typeof navigator !== "undefined" && navigator.language.startsWith("zh")
    ? "zh"
    : "en";
}

function getInitialTheme(): "dark" | "light" {
  try {
    const saved = localStorage.getItem("mcp_apps_theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // ignore
  }
  return "dark";
}

export function App() {
  const [path, setPath] = useState<string>(() =>
    typeof window !== "undefined" ? window.location.pathname : "/"
  );
  const [locale, setLocale] = useState<Locale>(getInitialLocale);
  const [theme, setTheme] = useState<"dark" | "light">(getInitialTheme);
  const [apps, setApps] = useState<McpAppEntry[]>(initialRegistry.apps);

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
      root.classList.remove("light");
    } else {
      root.classList.add("light");
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem("mcp_apps_theme", theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem("mcp_apps_locale", locale);
    } catch {
      // ignore
    }
  }, [locale]);

  useEffect(() => {
    let active = true;
    fetch("/api/apps")
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { apps?: McpAppEntry[] };
      })
      .then((payload) => {
        if (active && payload?.apps && payload.apps.length > 0) {
          setApps(payload.apps);
        }
      })
      .catch(() => {
        // bundled registry remains active
      });
    return () => {
      active = false;
    };
  }, []);

  function navigate(nextPath: string) {
    if (nextPath === path) return;
    window.history.pushState(null, "", nextPath);
    setPath(nextPath);
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  const appMatch = path.match(/^\/app\/([^/]+)\/([^/]+)\/?$/);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar
        currentPath={path}
        onNavigate={navigate}
        locale={locale}
        onToggleLocale={() => setLocale((prev) => (prev === "en" ? "zh" : "en"))}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
      />

      <main className="flex-1">
        {appMatch ? (
          <AppDetailPage
            owner={decodeURIComponent(appMatch[1])}
            repo={decodeURIComponent(appMatch[2])}
            apps={apps}
            locale={locale}
            onNavigate={navigate}
          />
        ) : path === "/submit" ? (
          <SubmitPage locale={locale} />
        ) : path === "/guide" ? (
          <GuidePage locale={locale} />
        ) : (
          <HomePage apps={apps} locale={locale} onNavigate={navigate} />
        )}
      </main>

      <Footer locale={locale} onNavigate={navigate} />
    </div>
  );
}
