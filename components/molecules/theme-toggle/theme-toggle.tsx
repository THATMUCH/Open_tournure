"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Moon, Sun } from "../../atoms/icons";
import "./theme-toggle.css";

type Theme = "light" | "dark";
const KEY = "tournure-theme";

function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeToggle() {
  const t = useTranslations("Theme");
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    setTheme((document.documentElement.dataset.theme as Theme | undefined) ?? systemTheme());
  }, []);

  function choose(next: Theme) {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(KEY, next); } catch {}
  }

  return (
    <div className="seg theme-toggle" role="group" aria-label={t("label")}>
      <button type="button" aria-pressed={theme === "light"} aria-label={t("light")} title={t("light")} onClick={() => choose("light")}><Sun size={28} /></button>
      <button type="button" aria-pressed={theme === "dark"} aria-label={t("dark")} title={t("dark")} onClick={() => choose("dark")}><Moon size={28} /></button>
    </div>
  );
}
