"use client";

// «عرض مختصر / عرض كامل» لبطاقات الدورات (مثل صفحة الأوبشن).
// المختصر: صورة صغيرة والعنوان والشارات فقط، وزر «عرض التفاصيل» يفتح بطاقات الصف كله.
// يُحفظ الاختيار على نفس الجهاز.
import { useEffect, useRef, useState } from "react";

const KEY = "gt-course-cards-compact";

export function CourseViewToggle({ gridSelector }: { gridSelector: string }) {
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    let v = false;
    try {
      v = window.localStorage.getItem(KEY) === "1";
    } catch {
      v = false;
    }
    setCompact(v);
  }, []);

  useEffect(() => {
    document.querySelectorAll<HTMLElement>(gridSelector).forEach((g) => {
      g.classList.toggle("gt-compact-courses", compact);
      if (!compact) g.querySelectorAll(".gt-course-expanded").forEach((c) => c.classList.remove("gt-course-expanded"));
    });
  }, [compact, gridSelector]);

  const choose = (v: boolean) => {
    setCompact(v);
    try {
      window.localStorage.setItem(KEY, v ? "1" : "0");
    } catch {
      // لا شيء
    }
  };

  const btn = (on: boolean): React.CSSProperties => ({
    border: "1px solid rgba(244,211,94,.6)",
    borderRadius: 12,
    padding: "8px 14px",
    fontWeight: 900,
    fontSize: 14,
    fontFamily: "inherit",
    cursor: "pointer",
    background: on ? "linear-gradient(180deg,#f3d27a,#d4a72c)" : "transparent",
    color: on ? "#1a1404" : "#f4d35e",
  });

  return (
    <div className="gt-course-view-toggle" style={{ display: "flex", gap: 8, margin: "10px 0 4px" }}>
      <button type="button" style={btn(compact)} aria-pressed={compact} onClick={() => choose(true)}>
        ▤ عرض مختصر
      </button>
      <button type="button" style={btn(!compact)} aria-pressed={!compact} onClick={() => choose(false)}>
        ▦ عرض كامل
      </button>
      <style>{COURSE_COMPACT_CSS}</style>
    </div>
  );
}

/** زر داخل البطاقة: يظهر في العرض المختصر فقط، ويفتح أو يخفي تفاصيل بطاقات الصف كله */
export function CourseCardToggle({ cardSelector }: { cardSelector: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const card = ref.current?.closest(cardSelector);
    if (!card) return;
    const sync = () => setExpanded(card.classList.contains("gt-course-expanded"));
    sync();
    const ob = new MutationObserver(sync);
    ob.observe(card, { attributes: true, attributeFilter: ["class"] });
    return () => ob.disconnect();
  }, [cardSelector]);

  return (
    <button
      ref={ref}
      type="button"
      className="gt-course-toggle"
      onClick={(e) => {
        const card = (e.currentTarget as HTMLElement).closest<HTMLElement>(cardSelector);
        if (!card) return;
        const next = !card.classList.contains("gt-course-expanded");
        const grid = card.parentElement;
        const top = card.getBoundingClientRect().top;
        const row = grid
          ? Array.from(grid.querySelectorAll<HTMLElement>(cardSelector)).filter((c) => Math.abs(c.getBoundingClientRect().top - top) < 6)
          : [card];
        (row.length ? row : [card]).forEach((c) => c.classList.toggle("gt-course-expanded", next));
      }}
    >
      {expanded ? "إخفاء التفاصيل ▴" : "عرض التفاصيل ▾"}
    </button>
  );
}

const COURSE_COMPACT_CSS = `
.gt-course-group{margin-top:16px}
.gt-course-group-title{margin:0 0 2px !important;font-size:17px !important;line-height:1.5 !important;color:#f4d35e;display:flex;align-items:center;gap:8px;padding-bottom:6px;border-bottom:1px solid rgba(244,211,94,.25)}
body:has(.gt-theme-light) .gt-course-group-title{color:#8a6d16}
/* المستوى أو نوع الدورة (المستوى الأول، دورة مستقلة...) بارز دائمًا */
.gt-level-chip{background:linear-gradient(135deg,#b88a12,#f4d35e) !important;color:#171208 !important;border-color:#f4d35e !important;font-weight:900 !important;font-size:12.5px !important}
.gt-compact-courses .gt-level-chip{font-size:13px !important;padding:3px 10px !important}
.gt-course-toggle{display:none;width:100%;margin-top:8px;min-height:34px;border-radius:10px;border:1px solid rgba(244,211,94,.45);background:rgba(216,170,25,.08);color:#f4d35e;font-weight:900;font-family:inherit;font-size:13px;cursor:pointer}
.gt-compact-courses .gt-course-toggle{display:block}
.gt-compact-courses{grid-template-columns:repeat(auto-fill,minmax(190px,1fr)) !important;align-items:start}
/* المتدرب */
.gt-compact-courses > .card:not(.gt-course-expanded) .cover,.gt-compact-courses > .card:not(.gt-course-expanded) .placeholder{height:96px !important}
.gt-compact-courses > .card:not(.gt-course-expanded) .body > p,
.gt-compact-courses > .card:not(.gt-course-expanded) .aco,
.gt-compact-courses > .card:not(.gt-course-expanded) .course-card-actions,
.gt-compact-courses > .card:not(.gt-course-expanded) .crb{display:none !important}
.gt-compact-courses > .card:not(.gt-course-expanded) h3{font-size:15px !important;line-height:1.5 !important;margin:4px 0 6px !important}
/* الإدارة */
.gt-compact-courses > .academy-topic-card:not(.gt-course-expanded) .academy-course-cover{height:96px !important}
.gt-compact-courses > .academy-topic-card:not(.gt-course-expanded) .academy-topic-top p,
.gt-compact-courses > .academy-topic-card:not(.gt-course-expanded) .academy-mini-actions,
.gt-compact-courses > .academy-topic-card:not(.gt-course-expanded) .academy-edit-panel{display:none !important}
.gt-compact-courses > .gt-course-expanded{grid-column:1/-1}
.gt-compact-courses > .card.gt-course-expanded{display:grid;grid-template-columns:minmax(220px,320px) 1fr;align-items:start;gap:0;max-width:1100px}
.gt-compact-courses > .card.gt-course-expanded > .cover,.gt-compact-courses > .card.gt-course-expanded > .placeholder{height:auto !important;aspect-ratio:16/10;width:calc(100% - 16px);object-fit:cover;border-radius:12px;margin:16px 16px 16px 0}
.gt-compact-courses > .card.gt-course-expanded > .body{padding:16px 20px !important}
.gt-compact-courses > .academy-topic-card.gt-course-expanded{max-width:none}
@media (max-width:640px){.gt-compact-courses > .card.gt-course-expanded{grid-template-columns:1fr}.gt-compact-courses > .card.gt-course-expanded > .cover,.gt-compact-courses > .card.gt-course-expanded > .placeholder{height:160px !important;min-height:0}}
body:has(.gt-theme-light) .gt-course-toggle{color:#8a6d16;background:#fff8dc}
`;
