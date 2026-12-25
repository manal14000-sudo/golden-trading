"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { startDateLabel } from "@/lib/academy/course-offer";

// شريط «دوراتنا القادمة» أعلى الرئيسية: أقرب دورة منشورة لها تاريخ بداية.
// إذا أُغلق بـ ✕ يرجع بعد 3 أيام، ويختفي بعد يوم بداية الدورة.
// وقبل الدورة بيومين أو أقل يظهر مرة واحدة كنافذة أمام العضو.

type UpcomingCourse = {
  id: string;
  title: string;
  start: string; // YYYY-MM-DD
  schedule: string;
};

const RETURN_AFTER_MS = 3 * 24 * 60 * 60 * 1000;
const POPUP_DAYS_BEFORE = 2;

function riyadhToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
  }).format(new Date());
}

function daysUntil(start: string, today: string) {
  return Math.round(
    (new Date(`${start}T12:00:00Z`).getTime() -
      new Date(`${today}T12:00:00Z`).getTime()) /
      864e5
  );
}

function whenLabel(days: number) {
  if (days <= 0) return "تبدأ اليوم";
  if (days === 1) return "تبدأ غدًا";
  if (days === 2) return "تبدأ بعد يومين";
  if (days <= 10) return `تبدأ بعد ${days} أيام`;
  return `تبدأ بعد ${days} يومًا`;
}

function readStore(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStore(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

export function UpcomingCourseBanner({
  academyHref,
}: {
  academyHref: string;
}) {
  const [course, setCourse] = useState<UpcomingCourse | null>(null);
  const [days, setDays] = useState(0);
  const [showBar, setShowBar] = useState(false);
  const [showPopup, setShowPopup] = useState(false);

  useEffect(() => {
    let cancelled = false;

    createClient()
      .from("academy_courses")
      .select("id,title,course_details,status")
      .eq("status", "published")
      .then(({ data }) => {
        if (cancelled) return;
        const today = riyadhToday();

        const next = (data || [])
          .map(
            (c: {
              id: string;
              title: string;
              course_details: {
                start_date?: string | null;
                schedule?: string | null;
              } | null;
            }) => ({
              id: c.id,
              title: c.title,
              start: c.course_details?.start_date || "",
              schedule: c.course_details?.schedule || "",
            })
          )
          .filter(
            (c) =>
              /^\d{4}-\d{2}-\d{2}$/.test(c.start) &&
              c.start >= today
          )
          .sort((a, b) => a.start.localeCompare(b.start))[0];

        if (!next) return;

        const left = daysUntil(next.start, today);
        const closedAt = Number(
          readStore(`gt-upcoming-closed-${next.id}`) || 0
        );
        const popupSeen = readStore(`gt-upcoming-popup-${next.id}`);

        setCourse(next);
        setDays(left);
        setShowBar(!closedAt || Date.now() - closedAt >= RETURN_AFTER_MS);
        setShowPopup(left <= POPUP_DAYS_BEFORE && !popupSeen);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!course) return null;

  const dateLabel = startDateLabel(course.start);

  function closeBar() {
    if (!course) return;
    writeStore(`gt-upcoming-closed-${course.id}`, String(Date.now()));
    setShowBar(false);
  }

  function closePopup() {
    if (!course) return;
    writeStore(`gt-upcoming-popup-${course.id}`, "1");
    setShowPopup(false);
  }

  return (
    <>
      {showBar ? (
        <div className="gt-upc" role="region" aria-label="دوراتنا القادمة">
          <span className="gt-upc-icon" aria-hidden>🎓</span>
          <div className="gt-upc-text">
            <small>دوراتنا القادمة · {whenLabel(days)}</small>
            <strong>{course.title}</strong>
            {dateLabel ? <span>📅 {dateLabel}</span> : null}
          </div>
          <Link href={`${academyHref}?upcoming=1`} className="gt-upc-btn">
            التسجيل
          </Link>
          <button
            type="button"
            className="gt-upc-x"
            onClick={closeBar}
            aria-label="إغلاق الإعلان"
            title="إغلاق"
          >
            ✕
          </button>
        </div>
      ) : null}

      {showPopup ? (
        <div className="gt-upc-pop" role="dialog" aria-modal="true" aria-label="دورة قادمة">
          <div className="gt-upc-card">
            <button
              type="button"
              className="gt-upc-x"
              onClick={closePopup}
              aria-label="إغلاق"
            >
              ✕
            </button>
            <span className="gt-upc-big" aria-hidden>🎓</span>
            <small>{whenLabel(days)}</small>
            <h3>{course.title}</h3>
            {dateLabel ? <p className="gt-upc-date">📅 {dateLabel}</p> : null}
            {course.schedule ? <p className="gt-upc-sch">{course.schedule}</p> : null}
            <p className="gt-upc-note">التسجيل ما زال متاحًا، ويسعدنا انضمامكم.</p>
            <div className="gt-upc-actions">
              <Link href={`${academyHref}?upcoming=1`} className="gt-upc-btn" onClick={closePopup}>
                التسجيل في الدورة
              </Link>
              <button type="button" className="gt-upc-later" onClick={closePopup}>
                لاحقًا
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <style>{`
        .gt-upc{display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:14px;
          background:linear-gradient(90deg,rgba(216,170,25,.16),rgba(216,170,25,.05));
          border:1px solid rgba(244,211,94,.45);box-shadow:0 6px 18px rgba(0,0,0,.18);
          position:relative;overflow:hidden}
        .gt-upc::after{content:"";position:absolute;top:0;bottom:0;width:40%;left:-50%;pointer-events:none;
          background:linear-gradient(105deg,transparent 0%,rgba(255,236,160,0) 30%,rgba(255,236,160,.6) 50%,rgba(255,236,160,0) 70%,transparent 100%);
          animation:gtUpcShine 1.2s ease-in-out .6s 2 both}
        @keyframes gtUpcShine{0%{left:-50%}100%{left:115%}}
        @media (prefers-reduced-motion: reduce){.gt-upc::after{display:none}}
        .gt-upc-icon{font-size:24px;flex-shrink:0}
        .gt-upc-text{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
        .gt-upc-text small{color:#e7d188;font-size:12px;font-weight:800}
        .gt-upc-text strong{color:#f4d35e;font-size:16px;font-weight:1000;line-height:1.5}
        .gt-upc-text span{color:#d6d8dc;font-size:13px;font-weight:700}
        .gt-upc-btn{flex-shrink:0;padding:9px 18px;border-radius:12px;background:#d8aa19;color:#111;
          font-weight:1000;text-decoration:none;white-space:nowrap}
        .gt-upc-btn:hover{background:#f4d35e}
        .gt-upc-x{flex-shrink:0;width:30px;height:30px;border-radius:50%;border:1px solid rgba(255,255,255,.18);
          background:transparent;color:#c9ccd2;cursor:pointer;font-size:14px;line-height:1}
        .gt-upc-x:hover{background:rgba(255,255,255,.08);color:#fff}
        @media (max-width:640px){
          .gt-upc{flex-wrap:wrap;position:relative;padding-left:44px}
          .gt-upc .gt-upc-x{position:absolute;left:8px;top:8px}
          .gt-upc-btn{width:100%;text-align:center}
        }
        .gt-upc-pop{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;
          padding:18px;background:rgba(0,0,0,.6)}
        .gt-upc-card{position:relative;width:min(420px,100%);padding:26px 22px 20px;border-radius:20px;text-align:center;
          background:#17150f;border:1px solid rgba(244,211,94,.5);box-shadow:0 20px 50px rgba(0,0,0,.5);
          display:flex;flex-direction:column;align-items:center;gap:6px}
        .gt-upc-card .gt-upc-x{position:absolute;left:12px;top:12px}
        .gt-upc-big{font-size:42px}
        .gt-upc-card small{color:#e7d188;font-weight:900;font-size:13px}
        .gt-upc-card h3{margin:0;color:#f4d35e;font-size:21px;font-weight:1000;line-height:1.5}
        .gt-upc-date{margin:0;color:#f1f1f1;font-weight:800;font-size:14px}
        .gt-upc-sch{margin:0;color:#c3c6cc;font-size:13px;line-height:1.7}
        .gt-upc-note{margin:4px 0 0;color:#aeb1b9;font-size:13px}
        .gt-upc-actions{display:flex;gap:10px;margin-top:10px;flex-wrap:wrap;justify-content:center}
        .gt-upc-later{padding:9px 16px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:transparent;
          color:#d6d8dc;font-weight:800;cursor:pointer}
        .gt-shell.gt-theme-light .gt-upc{background:linear-gradient(90deg,#fbf0cc,#fffaf0);border-color:#e2c766}
        .gt-shell.gt-theme-light .gt-upc-text strong{color:#7a5a00}
        .gt-shell.gt-theme-light .gt-upc-text small{color:#8a6a10}
        .gt-shell.gt-theme-light .gt-upc-text span{color:#4a4436}
        .gt-shell.gt-theme-light .gt-upc-x{color:#5b5444;border-color:#d9cfb4}
        .gt-shell.gt-theme-light .gt-upc-card{background:#fffdf6;border-color:#e2c766}
        .gt-shell.gt-theme-light .gt-upc-card h3{color:#7a5a00}
        .gt-shell.gt-theme-light .gt-upc-date{color:#2a2416}
        .gt-shell.gt-theme-light .gt-upc-sch,.gt-shell.gt-theme-light .gt-upc-note{color:#5b5444}
        .gt-shell.gt-theme-light .gt-upc-later{color:#4a4436;border-color:#d9cfb4}
      `}</style>
    </>
  );
}
