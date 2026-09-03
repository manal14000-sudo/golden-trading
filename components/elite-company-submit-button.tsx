"use client";

import { useFormStatus } from "react-dom";

export function EliteCompanySubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      className="elite-save"
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? "⏳ جاري الحفظ..." : "💾 حفظ التعديل"}
    </button>
  );
}
