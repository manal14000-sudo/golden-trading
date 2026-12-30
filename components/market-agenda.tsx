"use client";

// عرض «أهم المواعيد» مقسّمًا على الأيام: لكل يوم عمود بلونه، فيه إغلاق السوق إن وُجد،
// والأخبار الاقتصادية بنجوم أهميتها، ونتائج الشركات في دوائر (الشركة التي فيها صفقة مفتوحة بإطار ذهبي).
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import {
  OPEN_STATUSES,
  addDays,
  baseSym,
  buildAgenda,
  hasContent,
  mondayOf,
  riyadhNow,
  tradingDays,
  weekday,
  type Agenda,
  type AgendaDay,
  type CalendarRow,
} from "@/lib/market-agenda";

let agendaPromise: Promise<Agenda> | null = null;

export function loadAgenda() {
  if (!agendaPromise) {
    agendaPromise = (async () => {
      const supabase = createClient();
      let rows: CalendarRow[] = [];
      let openSyms = new Set<string>();
      try {
        const [ev, tr] = await Promise.all([
          supabase.from("market_calendar_events").select("event_date,kind,title,detail,time_note,stars,expected"),
          supabase.from("trades").select("symbol,status").is("deleted_at", null).in("status", OPEN_STATUSES),
        ]);
        rows = (ev.data || []) as CalendarRow[];
        openSyms = new Set(((tr.data || []) as { symbol: string | null }[]).map((t) => baseSym(t.symbol || "")).filter(Boolean));
      } catch {
        // تعذر قراءة الجداول: نكتفي بالمواعيد الرسمية
      }
      return buildAgenda(rows, openSyms);
    })();
  }
  return agendaPromise;
}

export function useAgenda() {
  const [agenda, setAgenda] = useState<Agenda | null>(null);
  useEffect(() => {
    let alive = true;
    loadAgenda().then((a) => alive && setAgenda(a));
    return () => {
      alive = false;
    };
  }, []);
  return agenda;
}

const WEEKDAY_NAME = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const DM_FMT = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long", timeZone: "UTC" });
export const FULL_FMT = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const fmt = (f: Intl.DateTimeFormat, d: string) => f.format(new Date(d + "T12:00:00Z"));

function relTag(date: string, today: string) {
  if (date === today) return "اليوم";
  if (date === addDays(today, 1)) return "غدًا";
  if (date === addDays(today, 2)) return "بعد يومين";
  return "";
}

export function AgendaDays({
  days,
  today,
  minStars = 2,
  emptyText,
}: {
  days: AgendaDay[];
  today: string;
  minStars?: number;
  emptyText?: string;
}) {
  if (!days.length) return <div className="ag-empty">{emptyText || "لا توجد مواعيد مهمة في هذه الفترة."}</div>;
  const anyOpen = days.some((d) => d.companies.some((c) => c.open));
  const anyCo = days.some((d) => d.companies.length);
  return (
    <>
      <div className="ag-days">
        {days.map((d) => {
          const news = d.news.filter((n) => n.stars >= minStars);
          const tag = relTag(d.date, today);
          return (
            <div className={`ag-day wd${weekday(d.date)}${d.date === today ? " is-today" : ""}`} key={d.date}>
              <div className="ag-day-head">
                <b>{WEEKDAY_NAME[weekday(d.date)]}</b>
                <span>{fmt(DM_FMT, d.date)}</span>
                {tag ? <em>{tag}</em> : null}
              </div>
              {d.closure ? (
                <div className={`ag-closure ${d.closure.type}`}>
                  <b>{d.closure.type === "closed" ? "🔒 السوق الأمريكي مغلق" : "⏱️ إغلاق مبكر للسوق الأمريكي"}</b>
                  <small>السبب: {d.closure.reason}</small>
                  {d.closure.type === "early" ? <small>{d.closure.note}</small> : null}
                </div>
              ) : null}
              {news.map((n, i) => (
                <div className={`ag-news s${n.stars}`} key={i}>
                  <b>
                    {n.title} <span className="st" title={n.stars >= 3 ? "بالغ الأهمية" : "متوسط الأهمية"}>{"★".repeat(n.stars)}</span>
                  </b>
                  {n.time ? <small>🕓 {n.time}</small> : null}
                </div>
              ))}
              {d.companies.length ? (
                <div className="ag-cos">
                  {d.companies.map((c) => (
                    <div
                      className={`ag-co${c.open ? " open" : ""}`}
                      key={c.sym}
                      title={`${c.name}${c.when ? " · " + (c.when === "bmo" ? "قبل افتتاح السوق" : "بعد إغلاق السوق") : ""}${c.open ? " · فيها صفقة مفتوحة" : ""}`}
                    >
                      <span className="ring">
                        <span className="sym">{c.sym}</span>
                        {c.when ? <i aria-hidden="true">{c.when === "bmo" ? "☀️" : "🌙"}</i> : null}
                      </span>
                      <small>{c.name}</small>
                    </div>
                  ))}
                </div>
              ) : null}
              {!d.closure && !news.length && !d.companies.length ? <div className="ag-day-empty">لا مواعيد</div> : null}
            </div>
          );
        })}
      </div>
      {anyCo ? (
        <div className="ag-legend">
          <span>☀️ قبل افتتاح السوق</span>
          <span>🌙 بعد إغلاق السوق</span>
          {anyOpen ? (
            <span>
              <i className="dot" /> فيها صفقة مفتوحة
            </span>
          ) : null}
          <span>مواعيد النتائج متوقعة وقد تتغير حسب إعلان الشركة</span>
        </div>
      ) : null}
    </>
  );
}

type TabKey = "today" | "week" | "next" | "month";
const TABS: [TabKey, string][] = [
  ["today", "اليوم"],
  ["week", "هذا الأسبوع"],
  ["next", "الأسبوع القادم"],
  ["month", "الشهر القادم"],
];

export function agendaRange(agenda: Agenda, tab: TabKey, today: string): AgendaDay[] {
  if (tab === "today") {
    const d = agenda.day(today);
    return hasContent(d) ? [d] : [];
  }
  if (tab === "week" || tab === "next") {
    const thisMon = mondayOf(today);
    const mon = tab === "week" ? thisMon : addDays(thisMon, 7);
    const from = tab === "week" && today > mon ? today : mon;
    return tradingDays(from, addDays(mon, 4)).map(agenda.day);
  }
  const [y, m] = today.split("-").map(Number);
  const first = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const last = new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
  return tradingDays(first, last).map(agenda.day).filter((d) => hasContent(d));
}

export function AgendaDialog({ onClose, initialTab = "week" }: { onClose: () => void; initialTab?: TabKey }) {
  const agenda = useAgenda();
  const [tab, setTab] = useState<TabKey>(initialTab);
  const today = riyadhNow().date;

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [onClose]);

  return createPortal(
    <div className="ag-backdrop" onClick={onClose} role="presentation">
      <div className="ag-modal" role="dialog" aria-modal="true" aria-label="أهم المواعيد" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ag-x" onClick={onClose} aria-label="إغلاق">
          ✕
        </button>
        <h2>📌 أهم المواعيد</h2>
        <div className="ag-sub">الأخبار الاقتصادية ونتائج الشركات وإغلاقات السوق الأمريكي</div>
        <div className="ag-tabs" role="tablist">
          {TABS.map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
              {label}
            </button>
          ))}
        </div>
        {agenda ? (
          <AgendaDays days={agendaRange(agenda, tab, today)} today={today} />
        ) : (
          <div className="ag-empty">جارٍ التحميل…</div>
        )}
        <div className="ag-stars-key">
          <span className="s3">★★★</span> بالغ الأهمية <span className="s2">★★</span> متوسط الأهمية
        </div>
      </div>
      <style>{AGENDA_CSS}</style>
    </div>,
    document.body
  );
}

/** بطاقة الصفحة الرئيسية: أقرب المواعيد خلال 7 أيام، وزر يفتح النافذة الكاملة */
export function AgendaCard({ preview, admin = false }: { preview?: { agenda: Agenda; today: string }; admin?: boolean } = {}) {
  const loaded = useAgenda();
  const agenda = preview?.agenda || loaded;
  const [open, setOpen] = useState(false);
  const today = preview?.today || riyadhNow().date;

  const days = agenda
    ? Array.from({ length: 8 }, (_, i) => agenda.day(addDays(today, i))).filter((d) => hasContent(d))
    : [];
  const items: { key: string; node: React.ReactNode }[] = [];
  for (const d of days) {
    const tag = relTag(d.date, today) || `${WEEKDAY_NAME[weekday(d.date)]} ${fmt(DM_FMT, d.date)}`;
    if (d.closure)
      items.push({
        key: d.date + "c",
        node: (
          <div className={`agc-row closure ${d.closure.type}`}>
            <span className="when">{tag}</span>
            <span>
              {d.closure.type === "closed" ? "🔒 إغلاق السوق الأمريكي" : "⏱️ إغلاق مبكر"} — {d.closure.reason}
            </span>
          </div>
        ),
      });
    for (const n of d.news)
      items.push({
        key: d.date + n.title,
        node: (
          <div className="agc-row">
            <span className="when">{tag}</span>
            <span>
              {n.title} <em className={`st s${n.stars}`}>{"★".repeat(n.stars)}</em>
            </span>
          </div>
        ),
      });
    if (d.companies.length)
      items.push({
        key: d.date + "e",
        node: (
          <div className="agc-row">
            <span className="when">{tag}</span>
            <span className="agc-cos">
              {d.companies.slice(0, 6).map((c) => (
                <b key={c.sym} className={c.open ? "open" : ""} title={c.name}>
                  {c.sym}
                </b>
              ))}
              {d.companies.length > 6 ? <i>+{d.companies.length - 6}</i> : null}
            </span>
          </div>
        ),
      });
  }

  return (
    <div className={admin ? "admin-summary-card agenda-card" : "summary-card agenda-card"}>
      <div className={admin ? "admin-summary-head" : "summary-card-head"}>
        <h3>📌 أهم المواعيد</h3>
        <button type="button" className={admin ? "admin-view-all agc-all" : "view-all agc-all"} onClick={() => setOpen(true)}>
          عرض الكل
        </button>
      </div>
      {!agenda ? (
        <div className="empty-mini">جارٍ التحميل…</div>
      ) : items.length === 0 ? (
        <div className="empty-mini">لا توجد أخبار مهمة أو نتائج شركات خلال الأيام القادمة.</div>
      ) : (
        <div className="agc-list" onClick={() => setOpen(true)} role="button" tabIndex={0}>
          {items.slice(0, 5).map((it) => (
            <div key={it.key}>{it.node}</div>
          ))}
          {items.length > 5 ? <div className="agc-more">انقر لعرض كل المواعيد ({items.length - 5} أخرى) ←</div> : null}
        </div>
      )}
      {open ? <AgendaDialog onClose={() => setOpen(false)} /> : null}
      <style>{AGENDA_CARD_CSS}</style>
    </div>
  );
}

export const AGENDA_CSS = `
.ag-backdrop{position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:14px;direction:rtl}
.ag-modal{width:min(1100px,100%);max-height:90vh;overflow:auto;background:linear-gradient(180deg,#16130a,#0f1012);border:1px solid rgba(244,211,94,.45);border-radius:18px;box-shadow:0 20px 50px rgba(0,0,0,.6);padding:20px 20px 16px;position:relative;color:#e8e8e8;font-family:inherit}
.ag-x{position:absolute;top:12px;left:12px;width:34px;height:34px;border-radius:50%;border:1px solid #3a3a3a;background:#1b1b1d;color:#ddd;font-size:16px;cursor:pointer}
.ag-modal h2{margin:0 0 4px;font-size:20px;color:#f4d35e;padding-left:40px}
.ag-sub{color:#aaa;font-size:13px;margin-bottom:12px}
.ag-alerts{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-bottom:12px}
.ag-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}
.ag-tabs button{min-height:38px;padding:6px 14px;border-radius:10px;border:1px solid #383b42;background:#121419;color:#ddd;font-weight:900;font-family:inherit;cursor:pointer}
.ag-tabs button.on{border-color:#f4d35e;color:#171208;background:linear-gradient(135deg,#b88a12,#f4d35e)}
.ag-days{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;align-items:start}
.ag-day{border:1px solid #2b2d33;border-top:4px solid var(--wd,#666);background:#121317;border-radius:12px;padding:10px;min-width:0}
.ag-day.wd1{--wd:#4f9cf9}.ag-day.wd2{--wd:#2ec4b6}.ag-day.wd3{--wd:#a78bfa}.ag-day.wd4{--wd:#f59e0b}.ag-day.wd5{--wd:#f472b6}.ag-day.wd0,.ag-day.wd6{--wd:#777}
.ag-day.is-today{box-shadow:0 0 0 1px rgba(244,211,94,.5)}
.ag-day-head{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.ag-day-head b{font-size:15.5px;color:var(--wd)}
.ag-day-head span{color:#bbb;font-size:12.5px}
.ag-day-head em{font-style:normal;font-size:11px;font-weight:900;color:#171208;background:#f4d35e;border-radius:999px;padding:1px 8px;margin-inline-start:auto}
.ag-day-empty{color:#666;font-size:12px;text-align:center;padding:10px 0}
.ag-closure{border-radius:10px;padding:8px 10px;margin-bottom:8px;border:1px solid}
.ag-closure.closed{border-color:rgba(255,107,107,.5);background:rgba(255,80,80,.1)}
.ag-closure.early{border-color:rgba(245,158,11,.5);background:rgba(245,158,11,.1)}
.ag-closure b{display:block;font-size:13.5px}
.ag-closure small{display:block;color:#ccc;font-size:12px;margin-top:3px}
.ag-news{border:1px solid rgba(255,107,107,.3);background:rgba(255,80,80,.05);border-radius:10px;padding:8px 10px;margin-bottom:8px}
.ag-news.s2{border-color:#33353b;background:#16171b}
.ag-news b{display:block;font-size:13.5px;line-height:1.5}
.ag-news .st{color:#ff6b6b;letter-spacing:1px;font-size:12px;white-space:nowrap}
.ag-news small{display:block;color:#d9c27a;font-size:11.5px;margin-top:3px}
.ag-cos{display:grid;grid-template-columns:repeat(auto-fill,minmax(62px,1fr));gap:8px 4px;margin-top:4px}
.ag-co{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0}
.ag-co .ring{position:relative;width:54px;height:54px;border-radius:50%;border:1.5px solid #3b3e46;background:radial-gradient(circle at 50% 35%,#20232a,#121317);display:flex;align-items:center;justify-content:center}
.ag-co .sym{font-weight:900;font-size:12px;color:#fff;direction:ltr;letter-spacing:.2px}
.ag-co .ring i{position:absolute;bottom:-4px;left:-4px;font-style:normal;font-size:12px;background:#121317;border-radius:50%;width:20px;height:20px;display:flex;align-items:center;justify-content:center;border:1px solid #2b2d33}
.ag-co small{font-size:10.5px;color:#aaa;text-align:center;line-height:1.3;max-width:68px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ag-co.open .ring{border:2.5px solid #f4d35e;box-shadow:0 0 12px rgba(244,211,94,.4);background:radial-gradient(circle at 50% 35%,#3a3010,#17140a)}
.ag-co.open small{color:#f4d35e;font-weight:700}
.ag-legend{display:flex;flex-wrap:wrap;gap:6px 16px;justify-content:center;margin-top:12px;color:#999;font-size:12px}
.ag-legend .dot{display:inline-block;width:11px;height:11px;border-radius:50%;border:2.5px solid #f4d35e;vertical-align:-1px}
.ag-stars-key{text-align:center;color:#999;font-size:12px;margin-top:8px}
.ag-stars-key span{color:#ff6b6b;letter-spacing:1px;margin:0 4px}
.ag-empty{color:#888;text-align:center;padding:26px 0;font-size:14px}
.ag-btn{display:block;width:min(320px,100%);margin:14px auto 0;min-height:40px;border-radius:10px;border:1px solid rgba(244,211,94,.4);background:#211c10;color:#f4d35e;font-weight:900;font-family:inherit;cursor:pointer}
.ag-note{color:#888;font-size:11.5px;margin-top:8px;text-align:center}
@media (max-width:560px){.ag-modal{padding:16px 12px 12px}.ag-days{grid-template-columns:1fr}.ag-cos{grid-template-columns:repeat(auto-fill,minmax(58px,1fr))}}
body:has(.gt-theme-light) .ag-modal{background:linear-gradient(180deg,#e2f1ef,#d3e8e6);color:#222;border-color:#c9a94a}
body:has(.gt-theme-light) .ag-modal h2{color:#8a6d16}
body:has(.gt-theme-light) .ag-sub,body:has(.gt-theme-light) .ag-day-head span,body:has(.gt-theme-light) .ag-closure small{color:#555}
body:has(.gt-theme-light) .ag-x{background:#f3f3f3;color:#333;border-color:#ddd}
body:has(.gt-theme-light) .ag-tabs button{background:#fff;color:#333;border-color:#ddd}
body:has(.gt-theme-light) .ag-day{background:#f7fbfa;border-color:#c4dcd9;border-top-color:var(--wd);box-shadow:0 2px 8px rgba(15,74,82,.07)}
body:has(.gt-theme-light) .ag-news.s2{background:#fff;border-color:#d5e3e1;box-shadow:0 1px 3px rgba(15,74,82,.08)}
body:has(.gt-theme-light) .ag-news small{color:#8a6d16}
body:has(.gt-theme-light) .ag-co .ring{background:#fff;border-color:#c4dcd9;box-shadow:0 1px 3px rgba(15,74,82,.1)}
body:has(.gt-theme-light) .ag-co .sym{color:#111}
body:has(.gt-theme-light) .ag-co .ring i{background:#fff;border-color:#ddd}
body:has(.gt-theme-light) .ag-co small{color:#555}
body:has(.gt-theme-light) .ag-co.open .ring{background:#fff3c4;border-color:#d4a72c}
body:has(.gt-theme-light) .ag-co.open small{color:#8a6d16}
body:has(.gt-theme-light) .ag-btn{background:#fff8dc;color:#8a6d16}
`;

const AGENDA_CARD_CSS = `
.agenda-card .agc-all{background:none;border:0;cursor:pointer;font-family:inherit;padding:0}
.agenda-card .agc-list{display:flex;flex-direction:column;gap:7px;cursor:pointer}
.agenda-card .agc-row{display:flex;gap:8px;align-items:flex-start;font-size:13px;line-height:1.5;border:1px solid rgba(255,255,255,.06);background:rgba(255,255,255,.02);border-radius:10px;padding:7px 9px}
.agenda-card .agc-row .when{flex:0 0 auto;font-size:11px;font-weight:900;color:#171208;background:#f4d35e;border-radius:999px;padding:1px 8px;margin-top:2px;white-space:nowrap}
.agenda-card .agc-row.closure.closed{border-color:rgba(255,107,107,.45);background:rgba(255,80,80,.08)}
.agenda-card .agc-row.closure.early{border-color:rgba(245,158,11,.45);background:rgba(245,158,11,.08)}
.agenda-card .st{font-style:normal;color:#ff6b6b;letter-spacing:1px;font-size:12px}
.agenda-card .agc-cos{display:flex;flex-wrap:wrap;gap:5px}
.agenda-card .agc-cos b{display:inline-flex;align-items:center;justify-content:center;min-width:40px;height:40px;padding:0 4px;border-radius:50%;border:1.5px solid #3b3e46;font-size:10.5px;direction:ltr}
.agenda-card .agc-cos b.open{border:2px solid #f4d35e;color:#f4d35e;box-shadow:0 0 8px rgba(244,211,94,.35)}
.agenda-card .agc-cos i{font-style:normal;align-self:center;color:#aaa;font-size:12px}
.agenda-card .agc-more{font-size:12px;color:#f4d35e;text-align:center;margin-top:2px}
body:has(.gt-theme-light) .agenda-card .agc-row{border-color:#ececec;background:#fafafa}
body:has(.gt-theme-light) .agenda-card .agc-cos b{border-color:#d5d5d5}
body:has(.gt-theme-light) .agenda-card .agc-cos b.open{border-color:#d4a72c;color:#8a6d16}
body:has(.gt-theme-light) .agenda-card .agc-more{color:#8a6d16}
`;
