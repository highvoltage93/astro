import Link from "next/link";
import { Archive, CircleUserRound, Crown } from "lucide-react";
import { ThemeToggle } from "./theme-toggle";

export function AccountMenuLinks({ isAdmin = false, onOpenSavedForecasts }: { isAdmin?: boolean; onOpenSavedForecasts: () => void }) {
  const itemClass = "flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return <>
    <Link href="/profile" role="menuitem" className={itemClass}><CircleUserRound className="size-4" />Мій профіль</Link>
    <button type="button" role="menuitem" className={itemClass} onClick={onOpenSavedForecasts}><Archive className="size-4" />Збережені прогнози</button>
    <Link href="/plans" role="menuitem" className={itemClass}><Crown className="size-4" />Плани та переваги</Link>
    {isAdmin ? <ThemeToggle /> : null}
  </>;
}
