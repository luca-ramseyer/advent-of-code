"use client";

import { Moon, Sun } from "lucide-react";

function currentTheme(): "light" | "dark" {
  const set = document.documentElement.dataset.theme;
  if (set === "light" || set === "dark") return set;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeToggle() {
  const toggle = () => {
    const next = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      // storage blocked: theme still applies for this page view
    }
  };
  return (
    <button className="btn btn-quiet" onClick={toggle} aria-label="Toggle color theme" title="Toggle color theme">
      <Sun size={16} strokeWidth={1.5} className="icon-sun" aria-hidden />
      <Moon size={16} strokeWidth={1.5} className="icon-moon" aria-hidden />
    </button>
  );
}
