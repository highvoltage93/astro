"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Theme = "dark" | "light";
export const THEME_STORAGE_KEY = "zoria.theme";
const ThemeContext = createContext<{ theme: Theme; ready: boolean; toggle: () => void }>({ theme: "dark", ready: false, toggle: () => {} });

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("light", theme === "light");
  document.documentElement.classList.toggle("dark", theme === "dark");
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("dark");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let saved: Theme = "dark";
    try { if (localStorage.getItem(THEME_STORAGE_KEY) === "light") saved = "light"; } catch { /* Storage may be disabled. */ }
    applyTheme(saved); setTheme(saved); setReady(true);
    const sync = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
      const next = event.newValue === "light" ? "light" : "dark";
      applyTheme(next); setTheme(next);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    applyTheme(next); setTheme(next);
    try { localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* Keep the selected theme for this session. */ }
  };
  return <ThemeContext.Provider value={{ theme, ready, toggle }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
