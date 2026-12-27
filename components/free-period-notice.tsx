"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// نافذة «انتهت الفترة المجانية» لغير المشتركين.
// تظهر مرة في كل جلسة فتح للمنصة، وتُغلق بزر ✕ أو بالضغط خارجها.
const SESSION_KEY = "gt-free-period-notice";

export function FreePeriodNotice() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (pathname?.startsWith("/dashboard/membership")) return;
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(SESSION_KEY) === "1";
    } catch {
      seen = false;
    }
    if (!seen) setOpen(true);
  }, [pathname]);

  function close() {
    try {
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // التخزين غير متاح: تُغلق النافذة لهذه الصفحة فقط
    }
    setOpen(false);
  }

  if (!open) return null;

  return (
    <div className="gt-fp-overlay" role="dialog" aria-modal="true" aria-labelledby="gt-fp-title" onClick={close}>
      <div className="gt-fp-card" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="gt-fp-x" onClick={close} aria-label="إغلاق">
          ✕
        </button>

        <div className="gt-fp-icon" aria-hidden="true">💎</div>

        <h2 id="gt-fp-title">انتهت الفترة المجانية</h2>

        <p>
          انتهت الفترة المجانية في منصة التداول الذهبي، ويلزم تجديد العضوية.
          <br />
          اختيار العضوية المناسبة للتمتع بمزايا منصة التداول الذهبي.
        </p>

        <ul className="gt-fp-plans">
          <li>🥈 <b>الفضية</b> — الأسهم</li>
          <li>🥇 <b>الذهبية</b> — الأوبشن</li>
          <li>💎 <b>الماسية</b> — الأسهم والأوبشن</li>
        </ul>

        <Link href="/dashboard/membership" className="gt-fp-go" onClick={close}>
          💎 اختيار العضوية والسداد
        </Link>

        <button type="button" className="gt-fp-later" onClick={close}>
          متابعة التصفح
        </button>
      </div>

      <style>{`
        .gt-fp-overlay {
          position: fixed; inset: 0; z-index: 10000;
          display: flex; align-items: center; justify-content: center;
          padding: 18px; background: rgba(0,0,0,.72);
          animation: gtFpFade .25s ease-out;
        }
        .gt-fp-card {
          position: relative; width: min(480px, 100%);
          direction: rtl; text-align: center;
          padding: 30px 24px 20px; border-radius: 22px;
          background: radial-gradient(120% 90% at 50% 0%, rgba(244,211,94,.16), transparent 60%), #111113;
          border: 1px solid rgba(244,211,94,.55);
          box-shadow: 0 24px 70px rgba(0,0,0,.6), 0 0 0 1px rgba(244,211,94,.08) inset;
          color: #f3f0e6;
          animation: gtFpPop .35s cubic-bezier(.2,.8,.3,1.2);
        }
        .gt-fp-x {
          position: absolute; top: 12px; left: 12px;
          width: 36px; height: 36px; border-radius: 50%;
          border: 1px solid rgba(255,255,255,.18); background: rgba(255,255,255,.06);
          color: #f3f0e6; font-size: 16px; cursor: pointer;
        }
        .gt-fp-x:hover { background: rgba(255,255,255,.14); }
        .gt-fp-icon { font-size: 46px; line-height: 1; margin-bottom: 8px; }
        .gt-fp-card h2 { margin: 0 0 10px; font-size: 24px; font-weight: 1000; color: #f4d35e; }
        .gt-fp-card p { margin: 0 0 14px; font-size: 15px; line-height: 1.9; color: #e6e1d3; }
        .gt-fp-plans {
          list-style: none; margin: 0 0 18px; padding: 10px 12px;
          display: grid; gap: 6px; border-radius: 14px;
          background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08);
          font-size: 14px;
        }
        .gt-fp-plans b { color: #f4d35e; }
        .gt-fp-go {
          display: block; padding: 13px 16px; border-radius: 14px;
          background: linear-gradient(135deg, #f4d35e, #d8aa19);
          color: #111; font-size: 16px; font-weight: 1000; text-decoration: none;
        }
        .gt-fp-go:hover { filter: brightness(1.06); }
        .gt-fp-later {
          margin-top: 10px; background: none; border: 0;
          color: #a9adb3; font-family: inherit; font-size: 13.5px; cursor: pointer;
        }
        @keyframes gtFpFade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes gtFpPop { from { transform: scale(.92); opacity: 0 } to { transform: none; opacity: 1 } }
        @media (prefers-reduced-motion: reduce) { .gt-fp-overlay, .gt-fp-card { animation: none; } }
      `}</style>
    </div>
  );
}
