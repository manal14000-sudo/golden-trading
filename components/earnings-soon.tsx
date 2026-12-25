"use client";

// تنبيه فوق بطاقة الصفقة: «باقي 3 أيام على إعلان نتائج أبل» إذا قرب موعد نتائج الشركة (خلال 7 أيام)،
// مع لمعتين على البطاقة عند ظهوره، ويبقى السطر حتى يمر الموعد.
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { defaultEarningsFor, tickerOf } from "@/lib/market-calendar";

type Hit = { date: string; name: string; expected: boolean };
let rowsPromise: Promise<{ event_date: string; title: string; expected: boolean | null }[]> | null = null;
const loadRows = () =>
  (rowsPromise ||= Promise.resolve(
    createClient()
      .from("market_calendar_events")
      .select("event_date,title,expected")
      .eq("kind", "earnings")
      .then(({ data, error }) => (error ? [] : data || []))
  ).catch(() => []));

// تاريخ اليوم بتوقيت الرياض
const todayRiyadh = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(new Date());
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
const near = (a: string, b: string) => Math.abs(daysBetween(a, b)) <= 40;

export function EarningsSoon({ symbol, active = true }: { symbol: string; active?: boolean }) {
  const [hit, setHit] = useState<{ h: Hit; days: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active || !symbol) return;
    let gone = false;
    const sym = symbol.trim().toUpperCase();
    loadRows().then((rows) => {
      if (gone) return;
      const t = todayRiyadh();
      const defaults = defaultEarningsFor(sym);
      const mine: Hit[] = rows.filter((r) => tickerOf(r.title) === sym || (sym === "GOOG" && tickerOf(r.title) === "GOOGL")).map((r) => ({ date: r.event_date, name: defaults[0]?.name || r.title.replace(/^نتائج\s*/, "").replace(/\b[A-Z]{1,5}(?:\.[A-Z])?\b/, "").trim() || sym, expected: !!r.expected }));
      // بعد نقل المواعيد إلى الجدول يُعتمد الجدول وحده، فما تحذفه المدربة أو تؤجله يختفي من البطاقة
      const all = rows.length ? mine : [...defaults.filter((d) => !mine.some((m) => near(m.date, d.date))), ...mine];
      const next = all
        .map((h) => ({ h, days: daysBetween(t, h.date) }))
        .filter((x) => x.days >= 0 && x.days <= 7)
        .sort((a, b) => a.days - b.days)[0];
      setHit(next || null);
    });
    return () => {
      gone = true;
    };
  }, [symbol, active]);

  // لمعتان على البطاقة عند ظهور التنبيه
  useEffect(() => {
    if (!hit) return;
    const card = ref.current?.closest(".trade-card") as HTMLElement | null;
    if (!card) return;
    card.classList.add("gt-earn-shine");
    const t = setTimeout(() => card.classList.remove("gt-earn-shine"), 4200);
    return () => clearTimeout(t);
  }, [hit]);

  if (!hit) return null;
  const { h, days } = hit;
  const when = days === 0 ? "اليوم إعلان نتائج" : days === 1 ? "غدًا إعلان نتائج" : days === 2 ? "باقي يومان على إعلان نتائج" : `باقي ${days} أيام على إعلان نتائج`;
  return (
    <div ref={ref} className={`gt-earn-soon${days <= 1 ? " hot" : ""}`} role="note">
      <span>⚠️ {when} {h.name}</span>
      {h.expected ? <small>موعد متوقع</small> : null}
      <style>{CSS}</style>
    </div>
  );
}

const CSS = `
.gt-earn-soon{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 10px;padding:8px 12px;border-radius:12px;background:linear-gradient(90deg,rgba(244,211,94,.2),rgba(244,211,94,.06));border:1px solid rgba(244,211,94,.55);color:#f4d35e;font-weight:900;font-size:14px}
.gt-earn-soon small{font-weight:700;font-size:11.5px;padding:1px 8px;border-radius:999px;background:rgba(244,211,94,.14);color:#e9d79a}
.gt-earn-soon.hot{border-color:#ff8a65;color:#ffb199;background:linear-gradient(90deg,rgba(255,138,101,.22),rgba(255,138,101,.06))}
.gt-shell.gt-theme-light .gt-earn-soon{color:#8a6400;background:#fff6dc;border-color:#e3c27e}.gt-shell.gt-theme-light .gt-earn-soon.hot{color:#b42318;background:#fff0eb;border-color:#f3b5a5}
.trade-card.gt-earn-shine{position:relative;overflow:hidden}
.trade-card.gt-earn-shine::after{content:"";position:absolute;top:-30%;bottom:-30%;left:-60%;width:40%;transform:skewX(-20deg);background:linear-gradient(90deg,transparent,rgba(255,236,170,.55),transparent);animation:gtEarnSweep 1.7s ease-in-out .5s 2 both;pointer-events:none;z-index:5}
@keyframes gtEarnSweep{from{left:-60%}to{left:130%}}
@media(prefers-reduced-motion:reduce){.trade-card.gt-earn-shine::after{animation:none;display:none}}
`;
