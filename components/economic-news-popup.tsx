"use client";

// نافذة «أهم الأخبار الاقتصادية»: تظهر عند فتح المنصة في يوم فيه خبر ★★★،
// وبعد الساعة 9 مساءً بتوقيت السعودية إذا كان في الغد خبر ★★★.
// إغلاقها بـ✕ يمنع ظهورها مرة أخرى لذلك اليوم (أو لتلك الليلة) على نفس الجهاز.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import { OFFICIAL_EVENTS, type MarketEvent } from "@/lib/market-calendar";

const NIGHT_HOUR = 21;

type Mode = "today" | "tomorrow";

function riyadhNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value || "";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  return { date, hour: Number(get("hour")) };
}

function addDay(date: string) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const DATE_FMT = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function keyFor(mode: Mode, date: string) {
  return `gt-news-popup-${mode}-${date}`;
}

function dismissed(key: string) {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function important(events: MarketEvent[], date: string) {
  return events.filter(
    (e) => e.date === date && e.kind !== "earnings" && (e.stars || 0) >= 3
  );
}

export function EconomicNewsPopup() {
  const [state, setState] = useState<{ mode: Mode; date: string; events: MarketEvent[] } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      let extra: MarketEvent[] = [];
      try {
        const { data } = await createClient()
          .from("market_calendar_events")
          .select("event_date,kind,title,detail,time_note,stars")
          .gte("stars", 3);
        extra = (data || []).map(
          (r: { event_date: string; kind: MarketEvent["kind"]; title: string; detail: string | null; time_note: string | null; stars: number | null }) => ({
            date: r.event_date,
            kind: r.kind,
            title: r.title,
            detail: r.detail,
            time: r.time_note,
            stars: r.stars,
          })
        );
      } catch {
        // تعذر قراءة إضافات التقويم: نكتفي بالمواعيد الرسمية
      }
      if (cancelled) return;

      const all = [...OFFICIAL_EVENTS, ...extra];
      const { date: today, hour } = riyadhNow();
      const tomorrow = addDay(today);
      const candidates: { mode: Mode; date: string }[] =
        hour >= NIGHT_HOUR
          ? [{ mode: "tomorrow", date: tomorrow }, { mode: "today", date: today }]
          : [{ mode: "today", date: today }];

      for (const c of candidates) {
        const events = important(all, c.date);
        if (events.length && !dismissed(keyFor(c.mode, c.date))) {
          setState({ ...c, events });
          return;
        }
      }
    }, 1500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  if (!state) return null;

  const close = () => {
    try {
      window.localStorage.setItem(keyFor(state.mode, state.date), "1");
    } catch {
      // التخزين غير متاح: تُغلق النافذة لهذه الزيارة فقط
    }
    setState(null);
  };

  const openCalendar = () => {
    close();
    window.dispatchEvent(new CustomEvent("gt-open-calendar", { detail: { date: state.date } }));
  };

  const title =
    state.mode === "today" ? "📅 أهم الأخبار الاقتصادية اليوم" : "🔔 تنبيه: أخبار مهمة غدًا";

  return createPortal(
    <div className="gt-news-pop-backdrop" onClick={close} role="presentation">
      <div
        className="gt-news-pop"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="gt-news-pop-x" onClick={close} aria-label="إغلاق">
          ✕
        </button>
        <h2>{title}</h2>
        <div className="gt-news-pop-sub">{DATE_FMT.format(new Date(state.date + "T12:00:00Z"))}</div>
        {state.events.map((e, i) => (
          <div className="gt-news-pop-ev" key={i}>
            <b>
              {e.title}
              <span className="st">★★★</span>
            </b>
            {e.detail ? <small>{e.detail}</small> : null}
            {e.time ? <span className="tm">🕓 {e.time}</span> : null}
          </div>
        ))}
        <button type="button" className="gt-news-pop-btn" onClick={openCalendar}>
          فتح التقويم
        </button>
        <div className="gt-news-pop-note">
          {state.mode === "today"
            ? "لن تظهر هذه النافذة مرة أخرى اليوم بعد إغلاقها"
            : "لن تظهر هذه النافذة مرة أخرى الليلة بعد إغلاقها"}
        </div>
      </div>
      <style>{`
.gt-news-pop-backdrop{position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;direction:rtl}
.gt-news-pop{width:min(420px,100%);max-height:85vh;overflow:auto;background:linear-gradient(180deg,#16130a,#0f1012);border:1px solid rgba(244,211,94,.45);border-radius:18px;box-shadow:0 20px 50px rgba(0,0,0,.6),0 0 30px rgba(244,211,94,.08);padding:20px 20px 16px;position:relative;color:#e8e8e8;font-family:inherit}
.gt-news-pop-x{position:absolute;top:12px;left:12px;width:32px;height:32px;border-radius:50%;border:1px solid #3a3a3a;background:#1b1b1d;color:#ddd;font-size:16px;cursor:pointer}
.gt-news-pop h2{margin:0 0 4px;font-size:19px;color:#f4d35e;padding-left:36px}
.gt-news-pop-sub{color:#aaa;font-size:13px;margin-bottom:14px}
.gt-news-pop-ev{border:1px solid rgba(255,107,107,.35);background:rgba(255,80,80,.06);border-radius:12px;padding:11px 13px;margin-bottom:10px}
.gt-news-pop-ev b{display:block;font-size:15px}
.gt-news-pop-ev .st{color:#ff6b6b;letter-spacing:1px;margin-inline-start:6px;font-size:13px}
.gt-news-pop-ev small{display:block;color:#bbb;margin-top:4px;font-size:12.5px}
.gt-news-pop-ev .tm{color:#f4d35e;font-weight:700;font-size:13px;margin-top:6px;display:block}
.gt-news-pop-btn{display:block;width:100%;margin-top:12px;min-height:40px;border-radius:10px;border:1px solid rgba(244,211,94,.4);background:#211c10;color:#f4d35e;font-weight:900;font-family:inherit;cursor:pointer}
.gt-news-pop-note{color:#888;font-size:11.5px;margin-top:8px;text-align:center}
.gt-shell.gt-theme-light .gt-news-pop,body:has(.gt-theme-light) .gt-news-pop{background:#fffdf6;color:#222;border-color:#e2c766}
body:has(.gt-theme-light) .gt-news-pop-sub,body:has(.gt-theme-light) .gt-news-pop-ev small{color:#555}
body:has(.gt-theme-light) .gt-news-pop-ev .tm{color:#8a6d16}
body:has(.gt-theme-light) .gt-news-pop h2{color:#8a6d16}
body:has(.gt-theme-light) .gt-news-pop-x{background:#f3f3f3;color:#333;border-color:#ddd}
body:has(.gt-theme-light) .gt-news-pop-btn{background:#fff8dc;color:#8a6d16}
      `}</style>
    </div>,
    document.body
  );
}
