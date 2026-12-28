"use client";

import { useEffect, useRef, useState } from "react";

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

// زر داخل البطاقة المختصرة لفتح تفاصيلها أو إخفائها.
// في عقود الأوبشن المفتوحة يظهر على يسار الزر ⏳ وعدد أيام التداول المتبقية على العقد.
export function CardDetailsToggle({
  daysLeft = null,
}: {
  daysLeft?: number | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // حالة الزر تتبع البطاقة نفسها، لأن فتح بطاقة يفتح معها بقية بطاقات نفس الصف.
  useEffect(() => {
    const card = buttonRef.current?.closest(".trade-card");
    if (!card) return;
    const sync = () => setExpanded(card.classList.contains("expanded"));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(card, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  const showDays = typeof daysLeft === "number" && daysLeft >= 0;
  // الألوان: 10 أيام فأكثر أخضر، من 6 إلى 9 برتقالي، 5 فأقل أحمر، ويومان فأقل أحمر غامق مع نبض.
  const level = !showDays
    ? ""
    : (daysLeft as number) <= 2
      ? "critical"
      : (daysLeft as number) <= 5
        ? "danger"
        : (daysLeft as number) <= 9
          ? "warn"
          : "safe";
  const daysTitle = !showDays
    ? undefined
    : daysLeft === 0
      ? "ينتهي العقد اليوم"
      : daysLeft === 1
        ? "متبقي يوم تداول واحد على العقد"
        : daysLeft === 2
          ? "متبقي يومان تداول على العقد"
          : `متبقي ${daysLeft} أيام تداول على العقد`;

  return (
    <button
      type="button"
      className={`card-details-toggle ${showDays ? "has-days" : ""}`}
      ref={buttonRef}
      onClick={(event) => {
        const card = (event.currentTarget as HTMLElement).closest<HTMLElement>(".trade-card");
        if (!card) return;
        const next = !card.classList.contains("expanded");
        // بطاقات نفس الصف (نفس الارتفاع العلوي في الشبكة) تنفتح وتنقفل معًا.
        const grid = card.closest(".trades-grid") ?? card.parentElement;
        const top = card.getBoundingClientRect().top;
        const rowCards = grid
          ? Array.from(grid.querySelectorAll<HTMLElement>(".trade-card")).filter(
              (other) =>
                other.querySelector(".card-details-toggle") &&
                Math.abs(other.getBoundingClientRect().top - top) < 6
            )
          : [card];
        (rowCards.length ? rowCards : [card]).forEach((other) =>
          other.classList.toggle("expanded", next)
        );
        setExpanded(next);
      }}
    >
      <span className="card-details-label">
        {expanded ? "إخفاء التفاصيل ▴" : "عرض التفاصيل ▾"}
      </span>
      {showDays ? (
        <span
          className={`card-days-left ${level}`}
          title={daysTitle}
          aria-label={daysTitle}
        >
          <span className="card-days-icon" aria-hidden="true">⏳</span>
          <b>{daysLeft === 0 ? "اليوم" : daysLeft}</b>
        </span>
      ) : null}
    </button>
  );
}
