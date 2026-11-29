import type { Locale } from "./i18n";

export function formatStars(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(count >= 10000 ? 0 : 1)}k`;
  }
  return String(count);
}

export function formatRelativeTime(isoDate: string, locale: Locale): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  const diffDays = Math.floor(diffSec / 86400);

  if (diffSec < 3600) {
    const mins = Math.max(1, Math.floor(diffSec / 60));
    return locale === "zh" ? `${mins} 分钟前` : `${mins}m ago`;
  }
  if (diffDays === 0) {
    const hrs = Math.max(1, Math.floor(diffSec / 3600));
    return locale === "zh" ? `${hrs} 小时前` : `${hrs}h ago`;
  }
  if (diffDays < 30) {
    return locale === "zh" ? `${diffDays} 天前` : `${diffDays}d ago`;
  }
  const months = Math.floor(diffDays / 30);
  if (months < 12) {
    return locale === "zh" ? `${months} 个月前` : `${months}mo ago`;
  }
  const years = Math.floor(months / 12);
  return locale === "zh" ? `${years} 年前` : `${years}y ago`;
}

export function getOwnerAvatarUrl(owner: string): string {
  return `https://github.com/${owner}.png?size=96`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}
