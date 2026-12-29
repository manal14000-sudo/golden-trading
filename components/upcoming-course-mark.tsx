"use client";

import { useEffect } from "react";

// شارة «الدورة القادمة» وإطار ذهبي بأربع لمعات للدورات اللي لها تاريخ بداية قادم.
export function UpcomingCourseBadge() {
  return <span className="gt-upcoming-badge">⭐ الدورة القادمة · التسجيل متاح</span>;
}

// ينزل بالصفحة بهدوء إلى أول دورة قادمة: عند القدوم من شريط «دوراتنا القادمة»،
// ومرة واحدة في كل جلسة عند فتح الأكاديمية.
export function useScrollToUpcoming(enabled: boolean, onceKey?: string) {
  useEffect(() => {
    if (!enabled) return;
    const fromBanner =
      new URLSearchParams(window.location.search).get("upcoming") === "1";
    let seen = false;
    if (onceKey) {
      try {
        seen = sessionStorage.getItem(onceKey) === "1";
        sessionStorage.setItem(onceKey, "1");
      } catch {}
    }
    if (!fromBanner && (seen || !onceKey)) return;

    const timer = window.setTimeout(() => {
      const card = document.querySelector(".gt-upcoming-card");
      card?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [enabled, onceKey]);
}

export function UpcomingCourseStyles() {
  return (
    <style>{`
      /* الدورة القادمة: إطار أخضر، وإذا بقي على بدئها 3 أيام أو أقل يصير أحمر */
      .gt-upcoming-card{position:relative;overflow:hidden;
        border:2px solid #34d399 !important;
        box-shadow:0 0 0 3px rgba(52,211,153,.18),0 0 26px rgba(52,211,153,.35) !important;
        background:linear-gradient(180deg,rgba(52,211,153,.10),rgba(52,211,153,.02)) !important}
      .gt-upcoming-card.gt-upcoming-soon{
        border-color:#ff5c6c !important;
        box-shadow:0 0 0 3px rgba(255,92,108,.2),0 0 26px rgba(255,92,108,.4) !important;
        background:linear-gradient(180deg,rgba(255,92,108,.10),rgba(255,92,108,.02)) !important}
      .gt-upcoming-card::after{content:"";position:absolute;top:0;bottom:0;width:45%;left:-60%;
        pointer-events:none;z-index:3;
        background:linear-gradient(105deg,transparent 0%,rgba(200,255,230,0) 30%,rgba(200,255,230,.45) 50%,rgba(200,255,230,0) 70%,transparent 100%);
        animation:gtUpcomingShine 1.1s ease-in-out .5s 4 both}
      .gt-upcoming-soon::after{background:linear-gradient(105deg,transparent 0%,rgba(255,210,215,0) 30%,rgba(255,210,215,.45) 50%,rgba(255,210,215,0) 70%,transparent 100%)}
      @keyframes gtUpcomingShine{0%{left:-60%}100%{left:120%}}
      .gt-upcoming-badge{display:inline-flex;align-items:center;gap:6px;align-self:flex-start;
        margin:0 0 8px;padding:6px 12px;border-radius:999px;
        background:linear-gradient(90deg,#10b981,#34d399);color:#062b1c;font-weight:1000;font-size:13px;
        box-shadow:0 4px 14px rgba(16,185,129,.35)}
      .gt-upcoming-soon .gt-upcoming-badge{background:linear-gradient(90deg,#e11d48,#ff5c6c);color:#fff;box-shadow:0 4px 14px rgba(225,29,72,.35)}
      @media (prefers-reduced-motion: reduce){.gt-upcoming-card::after{animation:none;display:none}}
      .gt-shell.gt-theme-light .gt-upcoming-card{background:linear-gradient(180deg,#eafbf3,#fbfffd) !important;border-color:#10b981 !important}
      .gt-shell.gt-theme-light .gt-upcoming-card.gt-upcoming-soon{background:linear-gradient(180deg,#fff0f2,#fffbfb) !important;border-color:#e11d48 !important}
    `}</style>
  );
}
