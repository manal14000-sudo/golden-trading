"use client";

// نافذة «أهم المواعيد» التلقائية:
// عند فتح المنصة: إغلاق السوق الأمريكي اليوم أو غدًا (كامل أو مبكر مع السبب)، وأخبار ★★★ اليوم،
// ونتائج الشركات اليوم وغدًا وبعد يومين، وفي الجمعة والسبت والأحد نتائج الأسبوع القادم.
// بعد الساعة 9 مساءً بتوقيت السعودية: تنبيه بمواعيد الغد (إغلاق، أخبار ★★★، نتائج شركات).
// إغلاقها بـ✕ يمنع ظهورها مرة أخرى لذلك اليوم (أو لتلك الليلة) على نفس الجهاز.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AGENDA_CSS, AgendaDays, FULL_FMT, loadAgenda } from "@/components/market-agenda";
import { addDays, hasContent, mondayOf, riyadhNow, tradingDays, weekday, type AgendaDay } from "@/lib/market-agenda";

const NIGHT_HOUR = 21;

type Mode = "day" | "night";

function dismissed(key: string) {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function EconomicNewsPopup() {
  const [view, setView] = useState<{ mode: Mode; date: string; days: AgendaDay[]; storeKey: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const agenda = await loadAgenda();
      if (cancelled) return;
      const { date: today, hour } = riyadhNow();
      const tomorrow = addDays(today, 1);
      const in2 = addDays(today, 2);

      const datesFor = (mode: Mode) => {
        if (mode === "night") return [tomorrow];
        const set = new Set([today, tomorrow, in2]);
        const wd = weekday(today); // 5 الجمعة، 6 السبت، 0 الأحد
        if (wd === 5 || wd === 6 || wd === 0) {
          const mon = mondayOf(addDays(today, wd === 5 ? 3 : 0));
          tradingDays(mon, addDays(mon, 4)).forEach((d) => set.add(d));
        }
        return [...set].sort();
      };

      const candidates: Mode[] = hour >= NIGHT_HOUR ? ["night", "day"] : ["day"];
      for (const mode of candidates) {
        const storeKey = `gt-news-popup-${mode}-${today}`;
        if (dismissed(storeKey)) continue;
        const days = datesFor(mode).map(agenda.day).filter((d) => hasContent(d, 3));
        if (days.length) {
          setView({ mode, date: mode === "night" ? tomorrow : today, days, storeKey });
          return;
        }
      }
    }, 1500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  if (!view) return null;

  const close = () => {
    try {
      window.localStorage.setItem(view.storeKey, "1");
    } catch {
      // التخزين غير متاح: تُغلق النافذة لهذه الزيارة فقط
    }
    setView(null);
  };

  const openCalendar = () => {
    close();
    window.dispatchEvent(new CustomEvent("gt-open-calendar", { detail: { date: view.date } }));
  };

  const title = view.mode === "day" ? "📌 أهم المواعيد" : "🔔 تنبيه: مواعيد مهمة غدًا";

  return createPortal(
    <div className="ag-backdrop" onClick={close} role="presentation">
      <div className="ag-modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ag-x" onClick={close} aria-label="إغلاق">
          ✕
        </button>
        <h2>{title}</h2>
        <div className="ag-sub">{FULL_FMT.format(new Date(view.date + "T12:00:00Z"))}</div>
        <AgendaDays days={view.days} today={riyadhNow().date} minStars={3} />
        <button type="button" className="ag-btn" onClick={openCalendar}>
          فتح التقويم
        </button>
        <div className="ag-note">
          {view.mode === "day" ? "لن تظهر هذه النافذة مرة أخرى اليوم بعد إغلاقها" : "لن تظهر هذه النافذة مرة أخرى الليلة بعد إغلاقها"}
        </div>
      </div>
      <style>{AGENDA_CSS}</style>
    </div>,
    document.body
  );
}
