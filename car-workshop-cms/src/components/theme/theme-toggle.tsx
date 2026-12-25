"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { applyTheme, readThemePreference, saveThemePreference, THEME_CHANGE_EVENT, THEME_STORAGE_KEY, type ThemePreference } from "@/lib/theme/theme";

const OPTIONS: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light theme", icon: Sun },
  { value: "dark", label: "Dark theme", icon: Moon },
  { value: "system", label: "Use system theme", icon: Monitor },
];

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === THEME_STORAGE_KEY) { applyTheme(readThemePreference()); onChange(); } };
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Light / Dark / System switch. The server renders "system"; the stored choice applies after hydration. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const preference = useSyncExternalStore(subscribe, readThemePreference, () => "system" as ThemePreference);

  // Follow OS changes while the preference is "system".
  useEffect(() => {
    if (preference !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [preference]);

  return (
    <div role="group" aria-label="Colour theme" className={`inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 ${className}`}>
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const active = preference === value;
        return (
          <button
            key={value}
            type="button"
            aria-label={label}
            aria-pressed={active}
            title={label}
            onClick={() => saveThemePreference(value)}
            className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${active ? "bg-white text-slate-900 shadow-sm" : "text-slate-400 hover:text-slate-700"}`}
          >
            <Icon size={15} strokeWidth={1.9} />
          </button>
        );
      })}
    </div>
  );
}
