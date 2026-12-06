"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "./theme-provider";
import { cn } from "@/lib/utils";

export function ThemeToggle() {
  const { theme, ready, toggle } = useTheme();
  const dark = theme === "dark";
  return <div role="none" className="flex min-h-11 items-center justify-between gap-2 border-t px-3 py-1 text-sm">
    <span className={cn("flex items-center gap-1.5", dark ? "text-muted-foreground" : "font-medium text-foreground")}>
      <Sun aria-hidden="true" className="size-4 shrink-0" />Light
    </span>
    <button type="button" role="switch" aria-checked={dark} aria-label="Темна тема"
      title={dark ? "Увімкнути Light mode" : "Увімкнути Dark mode"}
      disabled={!ready} onClick={toggle}
      className="relative flex h-11 w-12 shrink-0 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
      <span aria-hidden="true" className={cn("relative block h-6 w-11 rounded-full border transition-colors motion-reduce:transition-none", dark ? "border-primary bg-primary" : "border-primary/50 bg-primary/15")}>
        <span className={cn("absolute left-0.5 top-0.5 size-[18px] rounded-full shadow-sm transition-transform motion-reduce:transition-none", dark ? "translate-x-5 bg-primary-foreground" : "translate-x-0 bg-primary")} />
      </span>
    </button>
    <span className={cn("flex items-center gap-1.5", dark ? "font-medium text-foreground" : "text-muted-foreground")}>
      <Moon aria-hidden="true" className="size-4 shrink-0" />Dark
    </span>
  </div>;
}
