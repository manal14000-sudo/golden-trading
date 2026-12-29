"use client";

// جدول مواعيد نتائج الشركات: أيقونة 📊 بجانب التقويم تفتح الجدول.
// كل يوم عمود بلونه، مقسوم إلى «قبل الافتتاح» و«بعد الإغلاق»، واليوم الحالي ببريق ذهبي.
// المواعيد من تقويم المنصة (جدول market_calendar_events).
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useAgenda } from "@/components/market-agenda";
import { createClient } from "@/lib/supabase/client";
import { addDays, mondayOf, riyadhNow, tradingDays, weekday, type Agenda, type AgendaDay } from "@/lib/market-agenda";

const WEEKDAY_NAME = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const DM = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long", timeZone: "UTC" });
const fmt = (d: string) => DM.format(new Date(d + "T12:00:00Z"));

type TabKey = "today" | "week" | "month" | "next";
const TABS: [TabKey, string][] = [
  ["today", "اليوم"],
  ["week", "هذا الأسبوع"],
  ["month", "هذا الشهر"],
  ["next", "الشهر القادم"],
];

type Week = { mon: string; days: AgendaDay[] };

function monthWeeks(agenda: Agenda, y: number, m: number): Week[] {
  const first = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const last = new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
  const weeks: Week[] = [];
  for (let mon = mondayOf(first); mon <= last; mon = addDays(mon, 7)) {
    const days = tradingDays(mon, addDays(mon, 4))
      .filter((d) => d >= first && d <= last)
      .map(agenda.day);
    if (days.length) weeks.push({ mon, days });
  }
  return weeks;
}

export function earningsWeeks(agenda: Agenda, tab: TabKey, today: string): Week[] {
  if (tab === "today") return [{ mon: mondayOf(today), days: [agenda.day(today)] }];
  if (tab === "week") {
    const mon = mondayOf(today);
    return [{ mon, days: tradingDays(mon, addDays(mon, 4)).map(agenda.day) }];
  }
  const [y, m] = today.split("-").map(Number);
  return tab === "month" ? monthWeeks(agenda, y, m - 1) : monthWeeks(agenda, m === 12 ? y + 1 : y, m === 12 ? 0 : m);
}

// شعارات الشركات: أولًا شعار قائمة النخبة، ثم مكتبة الشعارات في المنصة، ثم شعار عام بالرمز مقصوص الحواف (api/logo).
// إذا لم يتوفر شعار يظهر الرمز فقط.
const STORAGE = (process.env.NEXT_PUBLIC_SUPABASE_URL || "") + "/storage/v1/object/public/elite-company-logos/";
let eliteLogos: Promise<Record<string, string>> | null = null;
function loadEliteLogos() {
  if (!eliteLogos) {
    eliteLogos = (async () => {
      try {
        const { data } = await createClient().from("elite_companies").select("symbol, logo_path").not("logo_path", "is", null);
        const map: Record<string, string> = {};
        for (const r of (data || []) as { symbol: string; logo_path: string }[]) map[String(r.symbol).toUpperCase()] = STORAGE + r.logo_path;
        return map;
      } catch {
        return {};
      }
    })();
  }
  return eliteLogos;
}
function useEliteLogos() {
  const [map, setMap] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    loadEliteLogos().then((m) => alive && setMap(m));
    return () => {
      alive = false;
    };
  }, []);
  return map;
}

function Logo({ sym, elite }: { sym: string; elite?: string }) {
  const sources = [elite, `${STORAGE}logo-library/${sym}.png`, `/api/logo/${sym}?v=3`].filter(Boolean) as string[];
  const [i, setI] = useState(0);
  if (i >= sources.length) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="eb-logo" src={sources[i]} alt="" loading="lazy" onError={() => setI(i + 1)} />
  );
}

function Tile({ sym, name, open, elite }: { sym: string; name: string; open: boolean; elite?: string }) {
  return (
    <div className={`eb-tile${open ? " open" : ""}`} title={open ? `${name} · فيها صفقة مفتوحة` : name}>
      <span className="eb-logo-box">
        <Logo key={sym + (elite || "")} sym={sym} elite={elite} />
      </span>
      <b>{sym}</b>
      <small>{name}</small>
    </div>
  );
}

export function EarningsWeeks({ weeks, today, logos }: { weeks: Week[]; today: string; logos?: Record<string, string> }) {
  const loaded = useEliteLogos();
  const logoMap = logos || loaded;
  const thisMon = mondayOf(today);
  const anyOpen = weeks.some((w) => w.days.some((d) => d.companies.some((c) => c.open)));
  return (
    <div className="eb-weeks">
      {weeks.map((w) => (
        weeks.length > 1 && !w.days.some((d) => d.companies.length) ? (
          <div className={`eb-week-empty${w.mon === thisMon ? " current" : ""}`} key={w.mon}>
            الأسبوع من {fmt(w.mon)} إلى {fmt(addDays(w.mon, 4))}: لا توجد نتائج شركات
            {w.days.some((d) => d.closure?.type === "closed") ? ` · 🔒 ${w.days.filter((d) => d.closure?.type === "closed").map((d) => `${WEEKDAY_NAME[weekday(d.date)]} ${fmt(d.date)} السوق مغلق`).join("، ")}` : ""}
            {w.mon === thisMon ? <em>الأسبوع الحالي</em> : null}
          </div>
        ) : (
        <div className={`eb-week${w.mon === thisMon && weeks.length > 1 ? " current" : ""}`} key={w.mon}>
          {weeks.length > 1 ? (
            <div className="eb-week-head">
              الأسبوع من {fmt(w.mon)} إلى {fmt(addDays(w.mon, 4))}
              {w.mon === thisMon ? <em>الأسبوع الحالي</em> : null}
            </div>
          ) : null}
          <div className="eb-days" style={{ ["--n" as string]: String(w.days.length) }}>
            {w.days.map((d) => {
              const bmo = d.companies.filter((c) => c.when !== "amc");
              const amc = d.companies.filter((c) => c.when === "amc");
              return (
                <div className={`eb-day wd${weekday(d.date)}${d.date === today ? " is-today" : ""}`} key={d.date}>
                  <div className="eb-day-head">
                    <b>{WEEKDAY_NAME[weekday(d.date)]}</b>
                    <span>{fmt(d.date)}</span>
                    {d.date === today ? <em>اليوم</em> : null}
                  </div>
                  {d.closure?.type === "closed" ? (
                    <div className="eb-closed">🔒 السوق مغلق — {d.closure.reason}</div>
                  ) : (
                    <div className="eb-split">
                      <div className="eb-half">
                        <div className="eb-half-head">☀️ قبل الافتتاح</div>
                        {bmo.length ? bmo.map((c) => <Tile key={c.sym} {...c} elite={logoMap[c.sym]} />) : <div className="eb-none">—</div>}
                      </div>
                      <div className="eb-half">
                        <div className="eb-half-head">🌙 بعد الإغلاق</div>
                        {amc.length ? amc.map((c) => <Tile key={c.sym} {...c} elite={logoMap[c.sym]} />) : <div className="eb-none">—</div>}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        )
      ))}
      <div className="eb-legend">
        {anyOpen ? (
          <span>
            <i className="dot" /> فيها صفقة مفتوحة
          </span>
        ) : null}
        <span>المواعيد متوقعة حسب عادة كل شركة وقد تتغير حسب إعلانها</span>
      </div>
    </div>
  );
}

export function EarningsDialog({ onClose }: { onClose: () => void }) {
  const agenda = useAgenda();
  const [tab, setTab] = useState<TabKey>("week");
  const today = riyadhNow().date;

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [onClose]);

  return createPortal(
    <div className="eb-backdrop" onClick={onClose} role="presentation">
      <div className="eb-modal" role="dialog" aria-modal="true" aria-label="مواعيد نتائج الشركات" onClick={(e) => e.stopPropagation()}>
        <EarningsHeader onClose={onClose} tab={tab} setTab={setTab} today={today} />
        {agenda ? <EarningsWeeks weeks={earningsWeeks(agenda, tab, today)} today={today} /> : <div className="eb-loading">جارٍ التحميل…</div>}
      </div>
      <style>{EARNINGS_CSS}</style>
    </div>,
    document.body
  );
}

export function EarningsHeader({
  onClose,
  tab,
  setTab,
  today,
}: {
  onClose?: () => void;
  tab: TabKey;
  setTab?: (t: TabKey) => void;
  today: string;
}) {
  const ew = `https://www.earningswhispers.com/calendar`;
  return (
    <>
      {onClose ? (
        <button type="button" className="eb-x" onClick={onClose} aria-label="إغلاق">
          ✕
        </button>
      ) : (
        <button type="button" className="eb-x">✕</button>
      )}
      <h2>📊 مواعيد نتائج الشركات</h2>
      <div className="eb-sub">
        {WEEKDAY_NAME[weekday(today)]} {fmt(today)} · مرجع لمواعيد إعلان النتائج الفصلية للشركات الأمريكية
      </div>
      <div className="eb-bar">
        <div className="eb-tabs" role="tablist">
          {TABS.map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab?.(k)}>
              {label}
            </button>
          ))}
        </div>
        <a className="eb-ew" href={ew} target="_blank" rel="noopener noreferrer">
          تأكيد المواعيد في Earnings Whispers ↗
        </a>
      </div>
    </>
  );
}

function EarningsIcon() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M12 11v7" />
      <path d="M14 12.3c-.4-.5-1.1-.8-2-.8-1.1 0-2 .6-2 1.4 0 1.9 4 1 4 2.9 0 .8-.9 1.4-2 1.4-.9 0-1.7-.3-2.1-.9" />
    </svg>
  );
}

/** أيقونة الشريط العلوي بجانب التقويم */
export function TopbarEarnings() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="gt-topcal-btn" onClick={() => setOpen(true)} aria-label="مواعيد نتائج الشركات" title="مواعيد نتائج الشركات">
        <EarningsIcon />
      </button>
      {open ? <EarningsDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export const EARNINGS_CSS = `
.eb-backdrop{position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;padding:12px;direction:rtl}
.eb-modal{width:min(1240px,100%);max-height:92vh;overflow:auto;background:linear-gradient(180deg,#15130c,#0e0f12);border:1px solid rgba(244,211,94,.45);border-radius:18px;padding:18px 18px 14px;position:relative;color:#e8e8e8;font-family:inherit;box-shadow:0 20px 50px rgba(0,0,0,.6)}
.eb-x{position:absolute;top:12px;left:12px;width:34px;height:34px;border-radius:50%;border:1px solid #3a3a3a;background:#1b1b1d;color:#ddd;font-size:15px;cursor:pointer}
.eb-modal h2{margin:0 0 3px;font-size:21px;color:#f4d35e;padding-left:40px}
.eb-sub{color:#aaa;font-size:13px;margin-bottom:12px}
.eb-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:14px}
.eb-tabs{display:flex;gap:8px;flex-wrap:wrap}
.eb-tabs button{min-height:38px;padding:6px 14px;border-radius:10px;border:1px solid #383b42;background:#121419;color:#ddd;font-weight:900;font-family:inherit;cursor:pointer}
.eb-tabs button.on{border-color:#f4d35e;color:#171208;background:linear-gradient(135deg,#b88a12,#f4d35e)}
.eb-ew{font-size:12.5px;color:#f4d35e;text-decoration:none;border:1px solid rgba(244,211,94,.35);border-radius:999px;padding:6px 12px;font-weight:700}
.eb-weeks{display:flex;flex-direction:column;gap:14px}
.eb-week.current{border:1.5px solid rgba(244,211,94,.6);border-radius:16px;padding:8px;background:rgba(244,211,94,.035)}
.eb-week-empty{font-size:13px;color:#999;border:1px dashed #33353b;border-radius:12px;padding:9px 12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.eb-week-empty.current{border-color:rgba(244,211,94,.6);color:#ddd}
.eb-week-empty em{font-style:normal;font-size:11px;font-weight:900;color:#171208;background:#f4d35e;border-radius:999px;padding:1px 9px}
.eb-week-head{font-size:13.5px;font-weight:900;color:#ddd;margin:0 4px 8px;display:flex;gap:8px;align-items:center}
.eb-week-head em,.eb-day-head em{font-style:normal;font-size:11px;font-weight:900;color:#171208;background:#f4d35e;border-radius:999px;padding:1px 9px}
.eb-days{display:grid;grid-template-columns:repeat(var(--n,5),minmax(0,1fr));gap:8px;align-items:stretch}
.eb-day{position:relative;border:1px solid #2b2d33;border-top:4px solid var(--wd,#666);background:#121317;border-radius:12px;padding:8px;min-width:0;overflow:hidden}
.eb-day.wd1{--wd:#4f9cf9}.eb-day.wd2{--wd:#2ec4b6}.eb-day.wd3{--wd:#a78bfa}.eb-day.wd4{--wd:#f59e0b}.eb-day.wd5{--wd:#f472b6}
.eb-day.is-today{border-color:rgba(244,211,94,.75);animation:ebGlow 2.6s ease-in-out infinite}
.eb-day.is-today::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,transparent 35%,rgba(255,230,150,.16) 50%,transparent 65%);background-size:250% 100%;animation:ebShine 3.5s ease-in-out infinite}
@keyframes ebGlow{0%,100%{box-shadow:0 0 0 0 rgba(244,211,94,0)}50%{box-shadow:0 0 18px 2px rgba(244,211,94,.35)}}
@keyframes ebShine{0%{background-position:150% 0}60%,100%{background-position:-60% 0}}
@media (prefers-reduced-motion:reduce){.eb-day.is-today,.eb-day.is-today::after{animation:none}}
.eb-day-head{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;margin-bottom:6px}
.eb-day-head b{font-size:15px;color:var(--wd)}
.eb-day-head span{color:#bbb;font-size:12px}
.eb-day-head em{margin-inline-start:auto}
.eb-split{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.eb-half{display:flex;flex-direction:column;gap:5px;min-width:0}
.eb-half-head{font-size:11px;font-weight:900;color:#999;text-align:center;padding:3px 0;border-bottom:1px solid #26282e;margin-bottom:2px;white-space:nowrap}
.eb-tile{border:1px solid #2e3138;background:#181a1f;border-radius:9px;padding:5px 4px;text-align:center;min-width:0}
.eb-logo-box{display:flex;align-items:center;justify-content:center;height:46px;margin:1px auto 4px;background:#f4f5f7;border-radius:8px;width:100%;overflow:hidden;padding:3px;box-sizing:border-box}
.eb-logo-box:empty{display:none}
.eb-logo{width:100%;height:100%;object-fit:contain;image-rendering:auto;filter:drop-shadow(0 0 .6px rgba(0,0,0,.7))}
.eb-tile b{display:block;font-size:13px;color:#fff;direction:ltr;letter-spacing:.3px}
.eb-tile small{display:block;font-size:10px;color:#a8a8a8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.eb-tile.open{border:2px solid #f4d35e;background:rgba(244,211,94,.1);box-shadow:0 0 10px rgba(244,211,94,.3)}
.eb-tile.open small{color:#f4d35e}
.eb-none{text-align:center;color:#555;font-size:12px;padding:4px 0}
.eb-closed{border:1px solid rgba(255,107,107,.45);background:rgba(255,80,80,.08);border-radius:9px;padding:8px;font-size:12.5px;text-align:center}
.eb-legend{display:flex;flex-wrap:wrap;gap:6px 16px;justify-content:center;color:#999;font-size:12px;margin-top:4px}
.eb-legend .dot{display:inline-block;width:11px;height:11px;border-radius:3px;border:2px solid #f4d35e;vertical-align:-1px}
.eb-loading{color:#888;text-align:center;padding:30px 0}
@media (max-width:820px){.eb-days{grid-template-columns:1fr}}
body:has(.gt-theme-light) .eb-modal{background:linear-gradient(180deg,#e2f1ef,#d3e8e6);color:#222;border-color:#c9a94a}
body:has(.gt-theme-light) .eb-modal h2{color:#8a6d16}
body:has(.gt-theme-light) .eb-sub,body:has(.gt-theme-light) .eb-day-head span{color:#555}
body:has(.gt-theme-light) .eb-x{background:#f3f3f3;color:#333;border-color:#ddd}
body:has(.gt-theme-light) .eb-tabs button{background:#fff;color:#333;border-color:#ddd}
body:has(.gt-theme-light) .eb-day{background:#f7fbfa;border-color:#c4dcd9;border-top-color:var(--wd);box-shadow:0 2px 8px rgba(15,74,82,.07)}
body:has(.gt-theme-light) .eb-tile{background:#fff;border-color:#d5e3e1;box-shadow:0 1px 3px rgba(15,74,82,.08)}
body:has(.gt-theme-light) .eb-tile b{color:#111}
body:has(.gt-theme-light) .eb-tile small{color:#666}
body:has(.gt-theme-light) .eb-tile.open{background:#fff3c4;border-color:#d4a72c}
body:has(.gt-theme-light) .eb-tile.open small{color:#8a6d16}
body:has(.gt-theme-light) .eb-ew{color:#8a6d16}
body:has(.gt-theme-light) .eb-week-head{color:#333}
body:has(.gt-theme-light) .eb-week-empty{color:#4b5563;border-color:#9fbcb9;background:rgba(255,255,255,.55)}
body:has(.gt-theme-light) .eb-week-empty.current{color:#3d3a2a;border-color:#b8860b;background:#fbf3da}
body:has(.gt-theme-light) .eb-week.current{border-color:#b8860b;background:rgba(184,134,11,.06)}
`;
