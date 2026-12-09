"use client";

import { useSyncExternalStore } from "react";
import { MonitorIcon, MoonIcon, SunIcon } from "./icons";
import { themeStorageKey } from "./theme";
import { cx } from "./tone";

type Theme = "system" | "light" | "dark";
const change = "signal-theme-change";

// The choice lives on <html data-theme> (set before paint by the script in
// the root layout) and in localStorage. "System" removes both, so the
// prefers-color-scheme rules apply again.
function subscribe(onChange: () => void) {
  window.addEventListener(change, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(change, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function current(): Theme {
  const value = document.documentElement.dataset.theme;
  return value === "light" || value === "dark" ? value : "system";
}

function choose(theme: Theme) {
  const root = document.documentElement;
  try {
    if (theme === "system") localStorage.removeItem(themeStorageKey);
    else localStorage.setItem(themeStorageKey, theme);
  } catch {
    // Storage can be unavailable; the choice still applies to this page.
  }
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  window.dispatchEvent(new Event(change));
}

const options = [
  { theme: "system", label: "Use system theme", icon: MonitorIcon },
  { theme: "light", label: "Use light theme", icon: SunIcon },
  { theme: "dark", label: "Use dark theme", icon: MoonIcon },
] as const;

export function ThemeSwitcher({ chrome = false }: { chrome?: boolean }) {
  const theme = useSyncExternalStore(subscribe, current, () => "system");
  return (
    <div
      role="group"
      aria-label="Theme"
      className={cx(
        "inline-flex w-fit gap-0.5 rounded-full border p-0.5",
        chrome ? "border-white/15" : "border-border",
      )}
    >
      {options.map(({ theme: value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-label={label}
          title={label}
          aria-pressed={theme === value}
          onClick={() => choose(value)}
          className={cx(
            "grid size-8 place-items-center rounded-full transition-colors duration-(--signal-duration-fast)",
            chrome
              ? "text-on-chrome-muted hover:text-on-chrome aria-pressed:bg-chrome-raised aria-pressed:text-on-chrome"
              : "text-muted hover:text-foreground aria-pressed:bg-surface-sunken aria-pressed:text-foreground",
          )}
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>
  );
}
