"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { shouldRemind } from "@/lib/membership/billing";

// تذكير تجديد العضوية: قبل النهاية بـ5 أيام، وقبلها بيوم، وفي آخر يوم،
// ويوم 27 و28 من كل شهر لمن تنتهي عضويته خلال أسبوعين.
// يظهر مرة واحدة في اليوم، ويُغلق بزر ✕.
const DAY_KEY = "gt-renewal-reminder-day";

function todayKey() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(new Date());
}

function endText(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
    timeZone: "Asia/Riyadh",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

export function RenewalReminder({ endDate }: { endDate: string | null }) {
  const pathname = usePathname();
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!endDate || pathname?.startsWith("/dashboard/membership")) return;
    const value = shouldRemind(endDate);
    if (!value) return;
    let seenToday = false;
    try {
      seenToday = window.localStorage.getItem(DAY_KEY) === todayKey();
    } catch {
      seenToday = false;
    }
    if (!seenToday) setLeft(value);
  }, [endDate, pathname]);

  function close() {
    try {
      window.localStorage.setItem(DAY_KEY, todayKey());
    } catch {
      // التخزين غير متاح: يُغلق التذكير لهذه الصفحة فقط
    }
    setLeft(null);
  }

  if (!left || !endDate) return null;

  const leftText = left === 1 ? "اليوم آخر يوم في عضويتك" : left === 2 ? "باقي يومان على انتهاء عضويتك" : `باقي ${left} أيام على انتهاء عضويتك`;

  return (
    <div className="gt-rr-overlay" role="dialog" aria-modal="true" aria-labelledby="gt-rr-title" onClick={close}>
      <div className="gt-rr-card" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="gt-rr-x" onClick={close} aria-label="إغلاق">
          ✕
        </button>
        <div className="gt-rr-icon" aria-hidden="true">⏰</div>
        <h2 id="gt-rr-title">{leftText}</h2>
        <p>
          تنتهي العضوية {endText(endDate)}. للاستمرار في الاستفادة من مزايا منصة التداول الذهبي، يُرجى تجديد العضوية
          والسداد قبل انتهائها.
        </p>
        <Link href="/dashboard/membership" className="gt-rr-go" onClick={close}>
          💎 تجديد العضوية
        </Link>
        <button type="button" className="gt-rr-later" onClick={close}>
          لاحقًا
        </button>
      </div>
      <style>{`
        .gt-rr-overlay { position: fixed; inset: 0; z-index: 10000; display: flex; align-items: center; justify-content: center; padding: 18px; background: rgba(0,0,0,.7); }
        .gt-rr-card { position: relative; width: min(440px, 100%); direction: rtl; text-align: center; padding: 28px 22px 18px; border-radius: 20px;
          background: radial-gradient(120% 90% at 50% 0%, rgba(244,211,94,.14), transparent 60%), #111113; border: 1px solid rgba(244,211,94,.55); color: #f3f0e6;
          box-shadow: 0 24px 70px rgba(0,0,0,.6); }
        .gt-rr-x { position: absolute; top: 12px; left: 12px; width: 34px; height: 34px; border-radius: 50%; border: 1px solid rgba(255,255,255,.18); background: rgba(255,255,255,.06); color: inherit; cursor: pointer; }
        .gt-rr-icon { font-size: 42px; line-height: 1; margin-bottom: 6px; }
        .gt-rr-card h2 { margin: 0 0 8px; font-size: 21px; font-weight: 1000; color: #f4d35e; }
        .gt-rr-card p { margin: 0 0 16px; font-size: 14.5px; line-height: 1.9; color: #e6e1d3; }
        .gt-rr-go { display: block; padding: 12px 16px; border-radius: 14px; background: linear-gradient(135deg, #f4d35e, #d8aa19); color: #111; font-weight: 1000; text-decoration: none; }
        .gt-rr-later { margin-top: 10px; background: none; border: 0; color: #a9adb3; font-family: inherit; font-size: 13.5px; cursor: pointer; }
      `}</style>
    </div>
  );
}
