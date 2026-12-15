"use client";

import { useEffect, useRef, useState } from "react";

// تعبئة أهداف العقد تلقائياً من سعر الدخول: +50% و+100% و+150% و+200%.
// لا تكتب فوق هدف عدّلته المدربة بنفسها.

export const DEFAULT_TARGET_PERCENTS = [50, 100, 150, 200];

export function targetFromPercent(entry: number, percent: number) {
  return (Math.round(entry * (1 + percent / 100) * 100) / 100).toFixed(2);
}

export function ContractTargetsAutofill() {
  const ref = useRef<HTMLSpanElement>(null);
  const [lastEntry, setLastEntry] = useState<string>("");

  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;

    const field = (name: string) =>
      form.querySelector<HTMLInputElement>(`[name="${name}"]`);

    const targets = DEFAULT_TARGET_PERCENTS.map((_, i) =>
      field(`contract_target_${i + 1}`)
    );

    // أي هدف تكتبه المدربة بيدها لا نغيّره بعدها
    const markManual = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (e.isTrusted) t.dataset.manual = "1";
    };
    targets.forEach((t) => t?.addEventListener("input", markManual));

    const fill = () => {
      const optionEntry = Number(field("option_entry_price")?.value);
      const entry = Number(field("entry_price")?.value);
      const base =
        Number.isFinite(optionEntry) && optionEntry > 0
          ? optionEntry
          : Number.isFinite(entry) && entry > 0
            ? entry
            : null;

      const assetType = field("asset_type")?.value;
      if (!base || (assetType && assetType !== "option")) return;

      DEFAULT_TARGET_PERCENTS.forEach((pct, i) => {
        const input = targets[i];
        if (!input || input.dataset.manual === "1") return;
        input.value = targetFromPercent(base, pct);
        input.dataset.auto = "1";
      });
      setLastEntry(String(base));
    };

    const sources = ["entry_price", "option_entry_price", "asset_type"]
      .map(field)
      .filter(Boolean) as HTMLInputElement[];
    sources.forEach((s) => {
      s.addEventListener("input", fill);
      s.addEventListener("change", fill);
    });

    return () => {
      sources.forEach((s) => {
        s.removeEventListener("input", fill);
        s.removeEventListener("change", fill);
      });
      targets.forEach((t) => t?.removeEventListener("input", markManual));
    };
  }, []);

  return (
    <span
      ref={ref}
      style={{ display: "block", fontSize: 14, color: "#7ff0b5", fontWeight: 800 }}
    >
      {lastEntry
        ? `✨ تمت تعبئة الأهداف تلقائياً من سعر الدخول ${lastEntry} بنسب ربح 50٪ و100٪ و150٪ و200٪ — عدّلي أي هدف إذا رغبتِ.`
        : "✨ تُعبّأ الأهداف تلقائياً بنسب ربح 50٪ و100٪ و150٪ و200٪ أول ما تكتبين سعر الدخول."}
    </span>
  );
}
