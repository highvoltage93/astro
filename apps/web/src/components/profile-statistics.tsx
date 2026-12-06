import Link from "next/link";
import { CalendarDays, FileText, NotebookPen, Orbit } from "lucide-react";
import type { Account } from "@/lib/membership";
import { NewBadge } from "./ui/new-badge";

export function ProfileStatistics({ counts }: { counts: Account["user"]["_count"] }) {
  const categories = [
    { label: "Карти", value: counts.birthProfiles, color: "#376A91", icon: Orbit },
    { label: "Прогнози", value: counts.savedForecasts, color: "#387C72", icon: CalendarDays },
    { label: "Консультації", value: counts.consultations, color: "#91652F", icon: FileText },
    { label: "Спостереження", value: counts.knowledgeNotes, color: "#975B74", icon: NotebookPen }
  ];
  const total = categories.reduce((sum, item) => sum + (item.value ?? 0), 0);
  const number = (value: number) => value.toLocaleString("uk-UA");
  const percent = (value: number) => total ? value / total * 100 : 0;

  return <section aria-labelledby="profile-statistics-title" className="space-y-6 border-b border-border pb-6">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="profile-statistics-title" className="flex items-center gap-2 text-xl font-semibold">Ваші матеріали<NewBadge /></h2>
      {counts.knowledgeNotes !== undefined ? <p className="text-sm text-muted-foreground">Усього: <strong className="tabular-nums text-foreground">{number(total)}</strong></p> : null}
    </header>
    <dl className="grid grid-cols-2 gap-x-5 gap-y-6 lg:grid-cols-4">
      {categories.map(({ label, value, color, icon: Icon }) => <div key={label} className="min-w-0 border-l-2 pl-3" style={{ borderColor: color }}>
        <dt className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="size-4 shrink-0" aria-hidden="true" /><span className="break-words">{label}</span></dt>
        <dd className="mt-2 break-words text-2xl font-semibold tabular-nums">{value === undefined ? "—" : number(value)}</dd>
      </div>)}
    </dl>
    {total > 0 ? <figure className="space-y-4 border-t border-border pt-5">
      <figcaption className="font-medium">Розподіл збережених матеріалів</figcaption>
      <ul className="space-y-4">
        {categories.filter(item => item.value !== undefined).map(item => <li key={item.label}>
          <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
            <span>{item.label}</span>
            <span className="tabular-nums"><strong>{number(item.value!)}</strong><span className="ml-2 text-muted-foreground">{percent(item.value!).toLocaleString("uk-UA", { maximumFractionDigits: 1 })}%</span></span>
          </div>
          <div aria-hidden="true" className="h-3 overflow-hidden rounded-sm bg-secondary">
            <div className="h-full rounded-sm" style={{ width: `${percent(item.value!)}%`, backgroundColor: item.color }} />
          </div>
        </li>)}
      </ul>
      <p className="text-sm leading-6 text-muted-foreground">Поточні збережені матеріали, включно з чернетками та архівними спостереженнями. Повторні розрахунки карти не додають нових карт до статистики.</p>
    </figure> : <div className="space-y-2 border-t border-border pt-5">
      <p className="text-muted-foreground">У вас ще немає збережених матеріалів.</p>
      <Link href="/" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">Створити першу карту</Link>
    </div>}
    {counts.knowledgeNotes === undefined ? <p className="text-sm text-muted-foreground">Статистика спостережень поки недоступна.</p> : null}
  </section>;
}
