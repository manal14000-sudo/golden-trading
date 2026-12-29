"use client";

// تذكير للإدارة فقط: مراجعة ترتيب «أكبر 20 شركة» في قائمة النخبة كل أسبوعين،
// لأن المراكز الأولى تتبدّل كثيرًا مع حركة الأسعار.
// يظهر بعد مرور 14 يومًا على تاريخ اللقطة أو على آخر «تمت المراجعة»، أيهما أحدث.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { addDays, riyadhNow } from "@/lib/market-agenda";
import { MARKET_CAP_AS_OF, MARKET_CAP_AS_OF_ISO, TOP_MARKET_CAP_COMPANIES } from "@/components/top-market-cap-panel";

const LAST_KEY = "gt-elite-review-last";
const SNOOZE_KEY = "gt-elite-review-snooze";
const EVERY_DAYS = 14;

export function EliteReviewReminder() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      const { date } = riyadhNow();
      let last = MARKET_CAP_AS_OF_ISO;
      try {
        const saved = window.localStorage.getItem(LAST_KEY);
        if (saved && saved > last) last = saved;
        if (window.localStorage.getItem(SNOOZE_KEY) === date) return;
      } catch {
        // التخزين غير متاح
      }
      if (date >= addDays(last, EVERY_DAYS)) setOpen(true);
    }, 5000);
    return () => window.clearTimeout(t);
  }, []);

  if (!open) return null;

  const store = (key: string) => {
    try {
      window.localStorage.setItem(key, riyadhNow().date);
    } catch {
      // التخزين غير متاح
    }
    setOpen(false);
  };

  return createPortal(
    <div className="gt-err-backdrop" onClick={() => store(SNOOZE_KEY)} role="presentation">
      <div className="gt-err" role="dialog" aria-modal="true" aria-label="تذكير مراجعة قائمة النخبة" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="gt-err-x" onClick={() => store(SNOOZE_KEY)} aria-label="إغلاق">
          ✕
        </button>
        <div className="gt-err-icon">🏆</div>
        <h2>حان وقت مراجعة قائمة النخبة</h2>
        <p className="gt-err-sub">
          ترتيب أكبر 20 شركة مسجَّل حسب {MARKET_CAP_AS_OF}. المراكز الأولى تتبدّل كثيرًا، فراجعيه لتبقى القائمة مواكبة للحدث.
        </p>
        <ol className="gt-err-top">
          {TOP_MARKET_CAP_COMPANIES.slice(0, 5).map((c) => (
            <li key={c.symbol}>
              <b>{c.rank}</b>
              <span>{c.name}</span>
              <em>{c.cap}</em>
            </li>
          ))}
        </ol>
        <p className="gt-err-tip">اطلبي من Claude مقارنة الترتيب بآخر الأرقام، ويعرض عليك التغييرات قبل أي تعديل.</p>
        <div className="gt-err-actions">
          <Link href="/admin/elite-companies" className="gt-err-go" onClick={() => setOpen(false)}>
            🏆 فتح قائمة النخبة
          </Link>
          <button type="button" className="gt-err-go alt" onClick={() => store(SNOOZE_KEY)}>
            ⏰ ذكّريني غدًا
          </button>
        </div>
        <button type="button" className="gt-err-done" onClick={() => store(LAST_KEY)}>
          ✅ تمت المراجعة
        </button>
      </div>
      <style>{`
.gt-err-backdrop{position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px;direction:rtl}
.gt-err{position:relative;width:min(440px,100%);text-align:center;padding:26px 22px 18px;border-radius:20px;background:radial-gradient(120% 90% at 50% 0%,rgba(216,170,25,.16),transparent 60%),#111113;border:1px solid rgba(216,170,25,.55);color:#f3f0e6;box-shadow:0 24px 70px rgba(0,0,0,.6);font-family:inherit}
.gt-err-x{position:absolute;top:12px;left:12px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#f3f0e6;font-size:15px;cursor:pointer}
.gt-err-icon{font-size:42px;line-height:1;margin-bottom:6px}
.gt-err h2{margin:0 0 6px;font-size:20px;color:#f4d35e}
.gt-err-sub{margin:0 0 12px;color:#cfcfcf;font-size:13.5px;line-height:1.8}
.gt-err-top{list-style:none;margin:0 0 12px;padding:0;display:grid;gap:6px}
.gt-err-top li{display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:11px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);font-size:13.5px}
.gt-err-top b{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:rgba(216,170,25,.18);color:#f4d35e;font-size:12.5px}
.gt-err-top span{flex:1;text-align:right}
.gt-err-top em{font-style:normal;color:#aaa;font-size:12.5px}
.gt-err-tip{margin:0 0 14px;color:#a8a29e;font-size:12.5px;line-height:1.7}
.gt-err-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px}
.gt-err-go{display:block;padding:11px 8px;border-radius:12px;border:1px solid rgba(216,170,25,.6);background:linear-gradient(180deg,#e3b72a,#b8901a);color:#1a1404;font-weight:700;font-size:13.5px;text-decoration:none;cursor:pointer;font-family:inherit}
.gt-err-go.alt{background:rgba(255,255,255,.05);color:#f3f0e6;border-color:rgba(255,255,255,.18)}
.gt-err-done{width:100%;padding:10px;border-radius:12px;border:1px solid rgba(34,197,94,.45);background:rgba(34,197,94,.1);color:#86efac;font-weight:700;font-size:13.5px;cursor:pointer;font-family:inherit}
      `}</style>
    </div>,
    document.body,
  );
}
