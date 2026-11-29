import { useState } from "react";
import { getOwnerAvatarUrl } from "../lib/format";

interface AppLogoProps {
  logoUrl?: string | null;
  owner: string;
  name: string;
  size?: "sm" | "md" | "lg";
}

export function AppLogo({ logoUrl, owner, name, size = "md" }: AppLogoProps) {
  const avatarFallback = getOwnerAvatarUrl(owner);
  const [src, setSrc] = useState<string>(logoUrl || avatarFallback);
  const [failed, setFailed] = useState(false);

  const sizeClass =
    size === "sm"
      ? "h-8 w-8 rounded-lg"
      : size === "lg"
        ? "h-14 w-14 rounded-xl"
        : "h-10 w-10 rounded-lg";

  if (failed) {
    return (
      <div
        className={`${sizeClass} shrink-0 flex items-center justify-center border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono text-xs font-semibold text-[var(--text-primary)]`}
      >
        {name.slice(0, 2).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      loading="lazy"
      onError={() => {
        if (src !== avatarFallback) {
          setSrc(avatarFallback);
        } else {
          setFailed(true);
        }
      }}
      className={`${sizeClass} shrink-0 object-cover border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5`}
    />
  );
}
