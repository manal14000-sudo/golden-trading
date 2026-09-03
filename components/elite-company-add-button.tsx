"use client";

import { useFormStatus } from "react-dom";

export function EliteCompanyAddButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      className="elite-add"
      disabled={pending}
      aria-busy={pending}
    >
      {pending
        ? "⏳ جاري الحفظ..."
        : "➕ إضافة الشركة إلى قائمة النخبة"}
    </button>
  );
}
