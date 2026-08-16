"use client";

import { useFormStatus } from "react-dom";

export function SubmitTradeButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      className="btn"
      disabled={pending}
      aria-disabled={pending}
      style={{
        marginTop: 14,
        maxWidth: 260,
        cursor: pending ? "not-allowed" : "pointer",
        opacity: pending ? 0.7 : 1,
        transform: pending ? "scale(0.98)" : "scale(1)",
        transition:
          "transform 0.15s ease, opacity 0.2s ease, box-shadow 0.2s ease",
        boxShadow: pending
          ? "0 0 8px rgba(216, 170, 25, 0.25)"
          : "0 0 16px rgba(216, 170, 25, 0.45)",
      }}
      onMouseDown={(e) => {
        if (!pending) {
          e.currentTarget.style.transform = "scale(0.96)";
        }
      }}
      onMouseUp={(e) => {
        if (!pending) {
          e.currentTarget.style.transform = "scale(1)";
        }
      }}
      onMouseLeave={(e) => {
        if (!pending) {
          e.currentTarget.style.transform = "scale(1)";
        }
      }}
    >
      {pending ? "⏳ جارٍ حفظ الصفقة..." : "🚀 حفظ الصفقة"}
    </button>
  );
}
