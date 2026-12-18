"use client";

import { useEffect, useState } from "react";

// تصغير بطاقات الصفقات: عند كثرة الصفقات (أكثر من 3) تظهر البطاقات مختصرة تلقائيًا،
// ويمكن التبديل بين «عرض مختصر» و«عرض كامل»، ويُحفظ الاختيار على نفس الجهاز.

const STORAGE_KEY = "gt-trade-cards-view";

function readPreference(): "compact" | "full" | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "compact" || value === "full" ? value : null;
  } catch {
    return null;
  }
}

function applyToGrid(compact: boolean) {
  document
    .querySelectorAll<HTMLElement>(".trades-grid")
    .forEach((grid) => {
      grid.dataset.compact = compact ? "1" : "0";
    });
}

export function CompactViewToggle({ count }: { count: number }) {
  const autoCompact = count > 3;
  const [compact, setCompact] = useState(autoCompact);

  useEffect(() => {
    const preference = readPreference();
    const next =
      preference === null ? autoCompact : preference === "compact";
    setCompact(next);
    applyToGrid(next);
  }, [autoCompact]);

  if (count < 2) return null;

  const choose = (next: boolean) => {
    setCompact(next);
    applyToGrid(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? "compact" : "full");
    } catch {
      // التخزين غير متاح: يبقى الاختيار لهذه الزيارة فقط
    }
  };

  const base: React.CSSProperties = {
    padding: "7px 14px",
    borderRadius: 999,
    fontSize: 13,
    fontWeight: 900,
    cursor: "pointer",
    fontFamily: "inherit",
    border: "1px solid rgba(244,211,94,.30)",
  };

  return (
    <div
      className="compact-view-toggle"
      style={{
        display: "flex",
        justifyContent: "flex-start",
        gap: 8,
        margin: "0 0 14px",
      }}
    >
      <button
        type="button"
        onClick={() => choose(true)}
        aria-pressed={compact}
        style={{
          ...base,
          background: compact ? "linear-gradient(180deg,#f3d27a,#d4a72c)" : "transparent",
          color: compact ? "#1a1404" : "#f4d35e",
        }}
      >
        ▤ عرض مختصر
      </button>
      <button
        type="button"
        onClick={() => choose(false)}
        aria-pressed={!compact}
        style={{
          ...base,
          background: !compact ? "linear-gradient(180deg,#f3d27a,#d4a72c)" : "transparent",
          color: !compact ? "#1a1404" : "#f4d35e",
        }}
      >
        ▦ عرض كامل
      </button>
    </div>
  );
}

// زر داخل البطاقة المختصرة لفتح تفاصيلها أو إخفائها
export function CardDetailsToggle() {
  const [expanded, setExpanded] = useState(false);

  return (
    <button
      type="button"
      className="card-details-toggle"
      onClick={(event) => {
        const card = (event.currentTarget as HTMLElement).closest(".trade-card");
        const next = !expanded;
        card?.classList.toggle("expanded", next);
        setExpanded(next);
      }}
    >
      {expanded ? "إخفاء التفاصيل ▴" : "عرض التفاصيل ▾"}
    </button>
  );
}
