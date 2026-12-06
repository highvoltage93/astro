"use client";

import { useEffect, useRef, useState } from "react";
import { DateTime } from "luxon";
import { Calculator, CalendarDays } from "lucide-react";
import { useRouter } from "next/navigation";
import { requestProgressionCalendar, requestRectification } from "@/lib/api";
import type { RectificationResult } from "@/lib/api";
import type { NatalPreviewPayload, SecondaryProgressionResult } from "@/lib/chart-types";
import { newCalculationRules } from "@/lib/calculation-profiles";
import { AUTH_TOKEN_STORAGE_KEY } from "@/lib/auth-storage";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { NewBadge } from "./ui/new-badge";
import { BirthDateInput, BirthTimeInput } from "./birth-inputs";
import { ReturnPlaceSearch } from "./return-place-search";
import { CitySearchHelp } from "./city-search-help";
import { SecondaryProgressionPanel } from "./astro-workbench";
import { useMembershipAccess } from "./membership-access";

const labels: Record<string, string> = { sun: "Сонце", moon: "Місяць", mercury: "Меркурій", venus: "Венера", mars: "Марс",
  jupiter: "Юпітер", saturn: "Сатурн", uranus: "Уран", neptune: "Нептун", pluto: "Плутон" };
const selectClass = "h-11 w-full min-w-0 rounded-md border bg-background px-3 text-sm";

export function RectificationWorkspace() {
  const router = useRouter();
  const { canWork } = useMembershipAccess();
  const [natal, setNatal] = useState<NatalPreviewPayload>(() => ({
    birthDate: "", birthTime: "", birthTimeKnown: true, latitude: 0, longitude: 0,
    timezone: "Europe/Kyiv", houseSystem: "koch", zodiac: "tropical", calculationRules: newCalculationRules()
  }));
  const [birthplaceName, setBirthplaceName] = useState("");
  const [pendingBirthplace, setPendingBirthplace] = useState(false);
  const [sex, setSex] = useState<"female" | "male">("female");
  const [method, setMethod] = useState<"vronsky" | "planets">("planets");
  const [eventDate, setEventDate] = useState("");
  const [eventTime, setEventTime] = useState("00:00:00");
  const [place, setPlace] = useState({ name: "", latitude: 0, longitude: 0, timezone: "Europe/Kyiv" });
  const [pendingPlace, setPendingPlace] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [result, setResult] = useState<RectificationResult | null>(null);
  const [selected, setSelected] = useState("");
  const [calendar, setCalendar] = useState<SecondaryProgressionResult | null>(null);
  const [busy, setBusy] = useState<"candidates" | "calendar" | null>(null);
  const [error, setError] = useState("");
  const generation = useRef(0);

  useEffect(() => {
    const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!token) { router.replace("/login"); return; }
    setFromDate(DateTime.now().setZone("Europe/Kyiv").toISODate()!);
    return () => { generation.current++; };
  }, [router]);

  const invalidate = () => { generation.current++; setResult(null); setSelected(""); setCalendar(null); setError(""); };
  const updateNatal = (patch: Partial<NatalPreviewPayload>) => {
    invalidate(); setNatal(current => ({ ...current, ...patch }));
  };
  const birthMoment = natal.birthDate && natal.birthTime ? DateTime.fromISO(`${natal.birthDate}T${natal.birthTime}`, { zone: natal.timezone }) : null;
  const eventMoment = eventDate && eventTime ? DateTime.fromISO(`${eventDate}T${eventTime}`, { zone: place.timezone }) : null;
  const inputsReady = !!birthMoment?.isValid && !!eventMoment?.isValid && !!birthplaceName && !!place.name && !pendingBirthplace && !pendingPlace;
  const calculate = async () => {
    if (!inputsReady || busy || !canWork) return;
    invalidate(); const request = generation.current; setBusy("candidates");
    try {
      const next = await requestRectification({ natal, sex, event: { date: eventDate, time: eventTime,
        timezone: place.timezone, latitude: place.latitude, longitude: place.longitude } });
      if (request !== generation.current) return;
      setResult(next); setSelected(method === "vronsky" ? next.vronskyPlanet : next.candidates[0]?.planet ?? "");
    } catch (reason) { if (request === generation.current) setError(reason instanceof Error ? reason.message : "Помилка розрахунку."); }
    finally { if (request === generation.current) setBusy(null); }
  };
  const candidate = result?.candidates.find(item => item.planet === selected);
  const calculateCalendar = async () => {
    if (!inputsReady || !candidate || busy || !canWork) return;
    // The existing non-relocated progression calendar uses Europe/Kyiv.
    const start = DateTime.fromISO(fromDate, { zone: "Europe/Kyiv" }).startOf("day");
    if (!start.isValid) { setError("Перевірте дату початку прогнозу."); return; }
    const request = ++generation.current; setBusy("calendar"); setCalendar(null); setError("");
    try {
      const next = await requestProgressionCalendar({ method: "progression", includeProgressionCalendar: true,
        fromDateTime: start.toISO()!, progressionTargetDateTime: start.toISO()!,
        natal: { ...natal, birthDate: candidate.birthDate, birthTime: candidate.birthTime }, days: 366 });
      if (request === generation.current) setCalendar(next);
    } catch (reason) { if (request === generation.current) setError(reason instanceof Error ? reason.message : "Не вдалося завантажити календар."); }
    finally { if (request === generation.current) setBusy(null); }
  };
  const rows = result?.candidates.filter(item => method === "planets" || item.planet === result.vronskyPlanet) ?? [];

  return <main className="mx-auto w-full max-w-[1500px] space-y-6 p-4 sm:p-6">
    <header className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-semibold">Ректифікація</h1><NewBadge /><span className="text-sm text-muted-foreground">Попередня версія</span></header>
    <fieldset disabled={busy !== null} className="min-w-0 space-y-4 border-b pb-6 disabled:opacity-70">
      <h2 className="text-lg font-semibold">Дані народження</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-2"><span>Дата народження</span><BirthDateInput value={natal.birthDate} onValueChange={birthDate => updateNatal({ birthDate })} /></div>
        <div className="space-y-2"><span>Приблизний час народження</span><BirthTimeInput value={natal.birthTime} onValueChange={birthTime => updateNatal({ birthTime })} /></div>
        <label className="space-y-2"><span>Часовий пояс народження</span><Input value={natal.timezone} onChange={e => updateNatal({ timezone: e.target.value })} placeholder="Europe/Kyiv або UTC+3" /></label>
        <div className="space-y-2 sm:col-span-2"><div className="flex items-center gap-2">Місто народження<CitySearchHelp /></div>
          <ReturnPlaceSearch name={birthplaceName} label="Місто народження" onPendingChange={setPendingBirthplace} onSelect={p => {
            setBirthplaceName(p.displayName);
            updateNatal({ latitude: p.latitude, longitude: p.longitude, timezone: p.timezone ?? "" });
          }} />
        </div>
        <label className="space-y-2"><span>Система домів</span><select className={selectClass} value={natal.houseSystem} onChange={e => updateNatal({ houseSystem: e.target.value })}>
          <option value="koch">Кох</option><option value="placidus">Плацидус</option><option value="whole-sign">Цілознакова</option>
          <option value="equal">Рівнодомна</option><option value="campanus">Кампанус</option><option value="regiomontanus">Регіомонтан</option><option value="porphyry">Порфирій</option>
        </select></label>
      </div>
      <h2 className="border-t pt-4 text-lg font-semibold">Подія</h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Метод ректифікації">
        {(["planets", "vronsky"] as const).map(value => <Button key={value} type="button" variant={method === value ? "default" : "outline"} aria-pressed={method === value} onClick={() => { setMethod(value); setCalendar(null); setSelected(result ? value === "vronsky" ? result.vronskyPlanet : result.candidates[0]?.planet ?? "" : ""); }}>{value === "vronsky" ? "Вронський · перший шлюб" : "Сигніфікатори події"}</Button>)}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="space-y-2"><span>Стать</span><select className={selectClass} value={sex} onChange={e => { invalidate(); setSex(e.target.value as "female" | "male"); }}><option value="female">Жінка</option><option value="male">Чоловік</option></select></label>
        <div className="space-y-2"><span>Дата події</span><BirthDateInput value={eventDate} onValueChange={value => { invalidate(); setEventDate(value); }} /></div>
        <div className="space-y-2"><span>Час події</span><BirthTimeInput value={eventTime} onValueChange={value => { invalidate(); setEventTime(value); }} /></div>
        <div className="space-y-2 sm:col-span-2"><div className="flex items-center gap-2">Місто події<CitySearchHelp /></div>
          <ReturnPlaceSearch name={place.name} label="Місто події" onPendingChange={setPendingPlace} onSelect={p => { invalidate(); setPlace({ name: p.displayName, latitude: p.latitude, longitude: p.longitude, timezone: p.timezone ?? "" }); }} />
        </div>
        <label className="space-y-2"><span>Часовий пояс події</span><Input value={place.timezone} onChange={e => { invalidate(); setPlace({ ...place, timezone: e.target.value }); }} placeholder="Europe/Kyiv або UTC+3" /></label>
      </div>
      <Button disabled={!canWork || !inputsReady || !!busy} onClick={() => void calculate()}><Calculator className="size-4" />Розрахувати час</Button>
    </fieldset>
    {pendingPlace || pendingBirthplace ? <p className="text-sm text-muted-foreground">Оберіть місто зі списку.</p> : null}
    {busy ? <p role="status">{busy === "calendar" ? "Розраховую календар на рік…" : "Завантаження…"}</p> : null}
    {error ? <p role="alert" className="text-destructive">{error}</p> : null}
    {result && inputsReady ? <section className="space-y-4">
      <p className="text-sm text-muted-foreground">Попередній перегляд без збереження карти. Початковий час: {natal.birthTime} · {natal.timezone}. Час події: {DateTime.fromISO(result.eventDateTime, { setZone: true }).toFormat("dd.MM.yyyy HH:mm:ss ZZ")}.</p>
      <fieldset disabled={!!busy} className="min-w-0"><legend className="mb-3 font-semibold">Кандидати часу · {natal?.timezone}</legend>
        <div className="divide-y border-y">{rows.map(row => <label key={row.planet} className="grid min-h-12 cursor-pointer grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-3 px-2 py-3 hover:bg-secondary">
          <input type="radio" name="rectification-candidate" value={row.planet} checked={selected === row.planet} onChange={() => { setSelected(row.planet); setCalendar(null); setError(""); }} className="size-4 accent-primary" />
          <span>{labels[row.planet]}<span className="ml-2 text-xs text-muted-foreground">{row.planet === result.vronskyPlanet ? "Вронський" : ""}</span></span>
          <span className="text-right tabular-nums"><strong>{row.birthTime}</strong><span className="block text-xs text-muted-foreground">{row.birthDate !== natal?.birthDate ? `${row.birthDate} · ` : ""}{row.offsetSeconds >= 0 ? "+" : "−"}{Math.floor(Math.abs(row.offsetSeconds) / 60)} хв {Math.abs(row.offsetSeconds) % 60} с</span></span>
        </label>)}</div>
      </fieldset>
      <div className="flex flex-wrap items-end gap-4"><div className="w-full space-y-2 sm:w-56"><span>Початок прогнозу · Europe/Kyiv</span><BirthDateInput disabled={!!busy} value={fromDate} onValueChange={value => { setFromDate(value); setCalendar(null); }} /></div>
        <Button disabled={!canWork || !candidate || !fromDate || !!busy} onClick={() => void calculateCalendar()}><CalendarDays className="size-4" />Календар на рік</Button>
      </div>
      {candidate ? <p className="text-sm">Обрано: {labels[candidate.planet]} · {candidate.birthDate} {candidate.birthTime} · {natal?.timezone}</p> : null}
      {calendar ? <SecondaryProgressionPanel key={`${selected}:${fromDate}`} progression={calendar} onLoadCalendar={calculateCalendar} calendarOnly /> : null}
    </section> : null}
  </main>;
}
