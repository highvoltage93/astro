"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "./theme-provider";
import { Button } from "./ui/button";

export function ThemeToggle({ menu = false }: { menu?: boolean }) {
  const { theme, ready, toggle } = useTheme();
  const label = theme === "dark" ? "Увімкнути світлу тему" : "Увімкнути темну тему";
  const Icon = theme === "dark" ? Sun : Moon;
  if (menu) return <button type="button" role="menuitem" disabled={!ready} onClick={toggle}
    className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
    <Icon aria-hidden="true" className="size-4 shrink-0" />{label}
  </button>;
  return <Button type="button" variant="ghost" size="icon" disabled={!ready} onClick={toggle} title={label} aria-label={label}>
    <Icon aria-hidden="true" />
  </Button>;
}
