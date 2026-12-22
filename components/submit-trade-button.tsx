"use client";

import { useFormStatus } from "react-dom";

export function SubmitTradeButton() {
  const { pending } = useFormStatus();

  const commonStyle = {
    minWidth: 190,
    maxWidth: 260,
    padding: "12px 18px",
    borderRadius: 10,
    fontWeight: 900,
    cursor: pending
      ? "not-allowed"
      : "pointer",
    opacity: pending ? 0.65 : 1,
    transition:
      "transform 0.15s ease, opacity 0.2s ease, box-shadow 0.2s ease",
  };

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 10,
        marginTop: 16,
      }}
    >
      <button
        type="submit"
        name="save_draft"
        value="1"
        className="btn"
        disabled={pending}
        aria-disabled={pending}
        style={{
          ...commonStyle,
          background: "#23262d",
          color: "#ffffff",
          border:
            "1px solid rgba(255,255,255,.16)",
          boxShadow:
            "0 0 12px rgba(0,0,0,.25)",
        }}
      >
        {pending
          ? "⏳ جارٍ الحفظ..."
          : "💾 حفظ كمسودة"}
      </button>

      <button
        type="submit"
        name="send_to_site"
        value="on"
        className="btn"
        disabled={pending}
        aria-disabled={pending}
        style={{
          ...commonStyle,
          background: "#d8aa19",
          color: "#111111",
          border:
            "1px solid #f4d35e",
          boxShadow:
            "0 0 18px rgba(216,170,25,.35)",
        }}
      >
        {pending
          ? "⏳ جارٍ النشر..."
          : "📢 نشر الصفقة"}
      </button>
    </div>
  );
}
