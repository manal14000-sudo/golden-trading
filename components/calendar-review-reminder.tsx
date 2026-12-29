"use client";

// تذكير أسبوعي للإدارة فقط: مراجعة مواعيد نتائج الشركات والأخبار الاقتصادية في التقويم.
// يظهر من مساء السبت 9 مساءً بتوقيت السعودية حتى نهاية الأحد، مرة لكل أسبوع، ويختفي بعد «تمت المراجعة».
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { loadAgenda } from "@/components/market-agenda";
import { EarningsDialog } from "@/components/earnings-board";
import { addDays, mondayOf, riyadhNow, tradingDays } from "@/lib/market-agenda";

export function CalendarReviewReminder() {
  const [info, setInfo] = useState<{ key: string; expected: number; companies: number; news: number; from: string; to: string } | null>(null);
  const [board, setBoard] = useState(false);

  useEffect(() => {
    let alive = true;
    const check = async () => {
      const { date, hour } = riyadhNow();
      const wd = new Date(date + "T12:00:00Z").getUTCDay(); // 6 السبت، 0 الأحد
      if (!((wd === 6 && hour >= 21) || wd === 0)) return;
      const mon = mondayOf(date);
      const key = `gt-cal-review-${mon}`;
      try {
        if (window.localStorage.getItem(key) === "1") return;
      } catch {
        // التخزين غير متاح
      }
      const agenda = await loadAgenda();
      if (!alive) return;
      const days = tradingDays(mon, addDays(mon, 11)).map(agenda.day);
      const cos = days.flatMap((d) => d.companies);
      setInfo({
        key,
        companies: cos.length,
        expected: cos.filter((c) => c.expected).length,
        news: days.reduce((n, d) => n + d.news.filter((x) => x.stars >= 3).length, 0),
        from: mon,
        to: addDays(mon, 11),
      });
    };
    const t = window.setTimeout(check, 3500);
    const iv = window.setInterval(check, 10 * 60000);
    return () => {
      alive = false;
      window.clearTimeout(t);
      window.clearInterval(iv);
    };
  }, []);

  if (board) return <EarningsDialog onClose={() => setBoard(false)} />;
  if (!info) return null;

  const done = () => {
    try {
      window.localStorage.setItem(info.key, "1");
    } catch {
      // التخزين غير متاح
    }
    setInfo(null);
  };
  const later = () => setInfo(null);
  const fmt = (d: string) =>
    new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z"));

  return createPortal(
    <div className="gt-crr-backdrop" onClick={later} role="presentation">
      <div className="gt-crr" role="dialog" aria-modal="true" aria-label="تذكير مراجعة التقويم" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="gt-crr-x" onClick={later} aria-label="إغلاق">
          ✕
        </button>
        <div className="gt-crr-icon">🗓️</div>
        <h2>تذكير أسبوعي: مراجعة مواعيد التقويم</h2>
        <p className="gt-crr-sub">
          راجعي مواعيد نتائج الشركات والأخبار الاقتصادية للأسبوعين القادمين ({fmt(info.from)} – {fmt(info.to)}).
        </p>
        <div className="gt-crr-stats">
          <div>
            <b>{info.companies}</b>
            <span>إعلان نتائج</span>
          </div>
          <div>
            <b>{info.expected}</b>
            <span>منها متوقع ويحتاج تأكيد</span>
          </div>
          <div>
            <b>{info.news}</b>
            <span>خبر اقتصادي ★★★</span>
          </div>
        </div>
        <p className="gt-crr-tip">يمكنك أيضًا طلب المراجعة من Claude ليقارن المواعيد بالمصادر الرسمية ويعرض عليك الاختلافات قبل أي تعديل.</p>
        <div className="gt-crr-actions">
          <button type="button" className="gt-crr-go" onClick={() => setBoard(true)}>
            📊 فتح جدول النتائج
          </button>
          <button
            type="button"
            className="gt-crr-go alt"
            onClick={() => {
              setInfo(null);
              window.dispatchEvent(new CustomEvent("gt-open-calendar", { detail: { date: info.from } }));
            }}
          >
            📅 فتح التقويم
          </button>
        </div>
        <button type="button" className="gt-crr-done" onClick={done}>
          ✅ تمت المراجعة لهذا الأسبوع
        </button>
      </div>
      <style>{`
.gt-crr-backdrop{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px;direction:rtl}
.gt-crr{position:relative;width:min(460px,100%);text-align:center;padding:26px 22px 18px;border-radius:20px;background:radial-gradient(120% 90% at 50% 0%,rgba(167,139,250,.16),transparent 60%),#111113;border:1px solid rgba(167,139,250,.55);color:#f3f0e6;box-shadow:0 24px 70px rgba(0,0,0,.6);font-family:inherit}
.gt-crr-x{position:absolute;top:12px;left:12px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#f3f0e6;font-size:15px;cursor:pointer}
.gt-crr-icon{font-size:42px;line-height:1;margin-bottom:6px}
.gt-crr h2{margin:0 0 6px;font-size:20px;color:#c4b5fd}
.gt-crr-sub{margin:0 0 14px;color:#cfcfcf;font-size:13.5px;line-height:1.8}
.gt-crr-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px}
.gt-crr-stats div{padding:10px 6px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}
.gt-crr-stats b{display:block;font-size:22px;color:#f4d35e}
.gt-crr-stats span{font-size:11.5px;color:#aaa}
.gt-crr-tip{margin:0 0 14px;font-size:12px;color:#999;line-height:1.7}
.gt-crr-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.gt-crr-go{padding:11px 10px;border-radius:12px;border:0;background:linear-gradient(135deg,#f4d35e,#d8aa19);color:#111;font-size:14px;font-weight:1000;font-family:inherit;cursor:pointer}
.gt-crr-go.alt{background:#1d1b24;color:#e5e0ff;border:1px solid rgba(167,139,250,.5)}
.gt-crr-done{margin-top:12px;background:none;border:0;color:#9ae6b4;font-family:inherit;font-size:13.5px;font-weight:700;cursor:pointer}
body:has(.gt-theme-light) .gt-crr{background:#faf8ff;color:#222;border-color:#c9bdf5}
body:has(.gt-theme-light) .gt-crr h2{color:#5b3fc4}
body:has(.gt-theme-light) .gt-crr-sub{color:#444}
body:has(.gt-theme-light) .gt-crr-stats div{background:#fff;border-color:#e6e1f7}
body:has(.gt-theme-light) .gt-crr-stats b{color:#8a6d16}
body:has(.gt-theme-light) .gt-crr-go.alt{background:#fff;color:#5b3fc4}
body:has(.gt-theme-light) .gt-crr-done{color:#1f8f4e}
body:has(.gt-theme-light) .gt-crr-x{background:#eee;color:#333}
      `}</style>
    </div>,
    document.body
  );
}
