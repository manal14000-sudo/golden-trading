"use client";

import { useFormStatus } from "react-dom";

export function SubmitTradeButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      className="btn"
      disabled={pending}
      style={{
        marginTop: 14,
        maxWidth: 260,
        opacity: pending ? 0.6 : 1,
        cursor: pending ? "not-allowed" : "pointer",
      }}
    >
      {pending ? "⏳ جارٍ الحفظ..." : "🚀 حفظ الصفقة"}
    </button>
  );
}
