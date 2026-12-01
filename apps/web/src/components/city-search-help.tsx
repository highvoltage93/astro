"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CircleHelp } from "lucide-react";

export function CitySearchHelp() {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const tooltip = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const [position, setPosition] = useState<{ left: number; top: number; width: number; above: boolean } | null>(null);
  const cancel = () => { if (timer.current) clearTimeout(timer.current); };
  const close = () => { cancel(); setPosition(null); };
  const show = () => {
    cancel();
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(288, window.innerWidth - 24);
    const above = window.innerHeight - rect.bottom < 140 && rect.top > 140;
    setPosition({ width, left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)), top: above ? rect.top - 8 : rect.bottom + 8, above });
  };
  const leave = () => {
    cancel();
    if (document.activeElement !== trigger.current) timer.current = setTimeout(() => setPosition(null), 150);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => {
    if (!position) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !trigger.current?.contains(event.target) && !tooltip.current?.contains(event.target)) close();
    };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    const dismiss = () => close();
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", key);
      window.removeEventListener("resize", dismiss); window.removeEventListener("scroll", dismiss, true);
    };
  }, [position]);
  return <>
    <button ref={trigger} type="button" aria-label="Підказка щодо пошуку міста" aria-describedby={position ? id : undefined}
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onPointerEnter={(event) => { if (event.pointerType === "mouse") show(); }} onPointerLeave={leave} onFocus={show} onBlur={close} onClick={show}>
      <CircleHelp aria-hidden="true" className="size-4" />
    </button>
    {position ? createPortal(<span ref={tooltip} id={id} role="tooltip" onPointerEnter={cancel} onPointerLeave={leave}
      className="fixed z-50 rounded-md border bg-popover p-3 text-sm font-normal leading-5 text-popover-foreground shadow-md"
      style={{ left: position.left, top: position.top, width: position.width, transform: position.above ? "translateY(-100%)" : undefined }}>
      Не знаходите місто? Спробуйте ввести назву латиницею замість кирилиці або навпаки. Наприклад: Київ / Kyiv.
    </span>, document.body) : null}
  </>;
}
