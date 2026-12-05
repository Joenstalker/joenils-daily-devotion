"use client";

import { useSyncExternalStore } from "react";

type ThemeChoice = "system" | "light" | "dark";

function getStoredChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem("jdd-theme");
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch { return "system"; }
}

function subscribeToTheme(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("jdd-theme-change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("jdd-theme-change", onChange);
  };
}

export function ThemeToggle() {
  const choice = useSyncExternalStore(subscribeToTheme, getStoredChoice, () => "system");

  function toggle() {
    let saved: string | null = null;
    try { saved = localStorage.getItem("jdd-theme"); } catch { /* The current tab can still change its theme. */ }
    const current: ThemeChoice = saved === "light" || saved === "dark" ? saved : "system";
    const next: ThemeChoice = current === "system" ? "dark" : current === "dark" ? "light" : "system";
    if (next === "system") {
      delete document.documentElement.dataset.theme;
      try { localStorage.removeItem("jdd-theme"); } catch { /* The current tab remains in system mode. */ }
    } else {
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("jdd-theme", next); } catch { /* The current tab keeps the selected theme. */ }
    }
    window.dispatchEvent(new Event("jdd-theme-change"));
  }

  return (
    <button className="icon-button" type="button" onClick={toggle} aria-label={`Theme: ${choice}. Activate to change theme.`} title={`Theme: ${choice}`}>
      {choice === "dark" ? <span aria-hidden="true">☼</span> : choice === "light" ? <span aria-hidden="true">☾</span> : <span aria-hidden="true">◐</span>}
    </button>
  );
}
