"use client";

import { useEffect, useState, type FormEvent } from "react";
import { RefreshCw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NewBadge } from "@/components/ui/new-badge";
import { membershipRequest } from "@/lib/membership";

type Verdict = "confirmed" | "not-confirmed" | "uncertain";
type Review = { verdict: Verdict; notes: string; revision: number; eventRevision: number; windowDays: number; timezone: string; updatedAt: string };
const labels: Record<Verdict, string> = { confirmed: "Підтвердилося", "not-confirmed": "Не підтвердилося", uncertain: "Потребує уточнення" };

export function ClientEventReview({ clientId, eventId, eventRevision, forecastId, days, timezone, onDirty }: {
  clientId: string; eventId: string; eventRevision: number; forecastId: string; days: number; timezone: string; onDirty: (value: boolean) => void;
}) {
  const [review, setReview] = useState<Review | null>(null);
  const [verdict, setVerdict] = useState<Verdict>("uncertain");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  const path = `/clients/${encodeURIComponent(clientId)}/events/${encodeURIComponent(eventId)}/reviews/${encodeURIComponent(forecastId)}`;
  const dirty = !loading && (verdict !== (review?.verdict ?? "uncertain") || notes !== (review?.notes ?? ""));
  useEffect(() => { onDirty(dirty || busy); return () => onDirty(false); }, [dirty, busy, onDirty]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const navigate = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (link && link.target !== "_blank" && !window.confirm("Вийти без збереження висновку?")) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", warn); document.addEventListener("click", navigate, true);
    return () => { window.removeEventListener("beforeunload", warn); document.removeEventListener("click", navigate, true); };
  }, [dirty]);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError("");
    void membershipRequest<{ review: Review | null }>(path, { signal: controller.signal }).then(({ review: value }) => {
      if (!controller.signal.aborted) { setReview(value); setVerdict(value?.verdict ?? "uncertain"); setNotes(value?.notes ?? ""); }
    }).catch((cause: unknown) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Не вдалося прочитати висновок."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [path, refresh]);
  async function save(event: FormEvent) {
    event.preventDefault(); if (busy || loading) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await membershipRequest<{ review: Review }>(path, { method: "PUT", body: JSON.stringify({ verdict, notes, eventRevision, revision: review?.revision ?? 0, windowDays: days, timezone }) });
      setReview(result.review); setNotice("Приватний висновок збережено.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Не вдалося зберегти висновок."); } finally { setBusy(false); }
  }
  return <form onSubmit={save} className="space-y-3 border-t pt-4">
    <h4 className="flex flex-wrap items-center gap-2 font-semibold">Ваш висновок<NewBadge /></h4>
    {loading ? <p role="status">Завантаження висновку…</p> : <>
      {review ? <p className="text-xs text-muted-foreground">Збережено: {new Date(review.updatedAt).toLocaleString("uk-UA", { timeZone: "Europe/Kyiv" })} (Київ). Проміжок: ±{review.windowDays} дн., {review.timezone}.</p> : null}
      {review && review.eventRevision !== eventRevision ? <p role="status" className="text-sm text-amber-800 dark:text-amber-300">Подію змінено після цього висновку. Перегляньте оцінку перед повторним збереженням.</p> : null}
      <div className="space-y-2"><Label htmlFor="review-verdict">Оцінка зіставлення</Label><Select value={verdict} disabled={busy} onValueChange={(value: Verdict) => setVerdict(value)}><SelectTrigger id="review-verdict"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(labels).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2"><Label htmlFor="review-notes">Приватний коментар</Label><textarea id="review-notes" rows={5} maxLength={20000} disabled={busy} value={notes} onChange={(event) => setNotes(event.target.value)} className="w-full rounded-md border border-input bg-background p-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" /></div>
    </>}
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    {notice ? <p role="status" className="text-sm">{notice}</p> : null}
    <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy || loading}><Save />Зберегти висновок</Button><Button type="button" variant="outline" disabled={busy || loading} onClick={() => { if (!dirty || window.confirm("Перечитати висновок і відкинути незбережені зміни?")) { setNotice(""); setRefresh((value) => value + 1); } }}><RefreshCw />Перечитати</Button></div>
  </form>;
}
