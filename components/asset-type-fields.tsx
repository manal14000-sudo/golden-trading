"use client";

import { useEffect, useRef } from "react";

// نموذج الصفقة: عند اختيار «سهم» تختفي حقول عقد الأوبشن
// (نوع العقد، الاسترايك، تاريخ الانتهاء، سعر العقد، أهداف العقد، صورة العقد)
// حتى لا تختلط بيانات السهم ببيانات العقد. عند «أوبشن» تظهر كما هي.

const OPTION_FIELD_NAMES = [
  "option_type",
  "strike_price",
  "expiration_date",
  "option_entry_price",
];

export function AssetTypeFields({ assetType }: { assetType?: string | null }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;

    const select = form.querySelector<HTMLSelectElement>('select[name="asset_type"]');

    const optionBlocks = () => {
      const blocks = new Set<HTMLElement>();

      for (const name of OPTION_FIELD_NAMES) {
        form.querySelectorAll<HTMLElement>(`[name="${name}"]`).forEach((field) => {
          const label = field.closest("label");
          if (label) blocks.add(label as HTMLElement);
        });
      }

      // صندوق أهداف العقد (الأساسية والعليا)
      form
        .querySelectorAll<HTMLElement>('[name^="contract_target_"], [name^="contract_upper_target_"]')
        .forEach((field) => {
          const box = field.closest(".new-targets-box") || field.closest("label");
          if (box) blocks.add(box as HTMLElement);
        });

      // رفع صورة عقد الأوبشن
      form.querySelectorAll<HTMLElement>('input[name="contract_image_path"]').forEach((field) => {
        if (field.parentElement) blocks.add(field.parentElement);
      });

      return blocks;
    };

    const apply = () => {
      const current = select ? select.value : assetType || "option";
      const isStock = current === "stock";

      optionBlocks().forEach((block) => {
        block.style.display = isStock ? "none" : "";
        block.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select").forEach((el) => {
          if (el.type === "hidden") return;
          el.disabled = isStock;
        });
      });

      // تسمية الكمية حسب نوع الأداة
      form.querySelectorAll<HTMLInputElement>('input[name="quantity"]').forEach((input) => {
        input.placeholder = isStock ? "عدد الأسهم" : "عدد العقود";
      });
    };

    apply();
    select?.addEventListener("change", apply);
    return () => select?.removeEventListener("change", apply);
  }, [assetType]);

  return <span ref={ref} hidden />;
}
