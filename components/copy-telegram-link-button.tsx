"use client";

import { useState } from "react";

type CopyTelegramLinkButtonProps = {
  link: string;
};

export function CopyTelegramLinkButton({
  link,
}: CopyTelegramLinkButtonProps) {
  const [copied, setCopied] =
    useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(
        link
      );

      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch (error) {
      console.error(
        "تعذر نسخ رابط Telegram:",
        error
      );
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      title="نسخ رابط Telegram"
      style={{
        padding: "7px 10px",
        borderRadius: "8px",
        border:
          "1px solid rgba(100,200,245,.28)",
        background:
          "rgba(60,170,220,.08)",
        color: "#84d8ff",
        cursor: "pointer",
        fontWeight: 900,
        whiteSpace: "nowrap",
      }}
    >
      {copied
        ? "✅ تم النسخ"
        : "📋 نسخ الرابط"}
    </button>
  );
}
