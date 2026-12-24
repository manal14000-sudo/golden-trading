"use client";

import { useEffect, useState } from "react";

export function DailyReportPrintButton() {
  return (
    <button type="button" className="dr-btn dr-btn-print" onClick={() => window.print()}>
      🖨️ طباعة
    </button>
  );
}

// اتجاه الشركة: تختاره المدربة بيدها (إيجابية / سلبية)، ويُحفظ على جهازها لنفس اليوم
export function DailyReportDirection({ storageKey }: { storageKey: string }) {
  const [value, setValue] = useState<"" | "up" | "down">("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved === "up" || saved === "down") setValue(saved);
    } catch {}
  }, [storageKey]);

  function pick(next: "up" | "down") {
    const v = value === next ? "" : next;
    setValue(v);
    try {
      if (v) window.localStorage.setItem(storageKey, v);
      else window.localStorage.removeItem(storageKey);
    } catch {}
  }

  return (
    <div className="dr-dir">
      <button
        type="button"
        className={value === "up" ? "dr-dir-opt dr-up is-on" : "dr-dir-opt dr-up"}
        onClick={() => pick("up")}
        aria-pressed={value === "up"}
      >
        <span className="dr-box">{value === "up" ? "✓" : ""}</span>
        إيجابية
      </button>
      <button
        type="button"
        className={value === "down" ? "dr-dir-opt dr-down is-on" : "dr-dir-opt dr-down"}
        onClick={() => pick("down")}
        aria-pressed={value === "down"}
      >
        <span className="dr-box">{value === "down" ? "✓" : ""}</span>
        سلبية
      </button>
    </div>
  );
}
