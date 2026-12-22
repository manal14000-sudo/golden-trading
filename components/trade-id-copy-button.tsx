"use client";

import { useState } from "react";

export function TradeIdCopyButton({
  tradeId,
}: {
  tradeId: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copyTradeId() {
    try {
      await navigator.clipboard.writeText(tradeId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      className="trade-id-copy"
      title="نسخ Trade ID"
      onClick={(event) => {
        // الزر داخل سطر التعديل، فلا نخليه يفتح نموذج التعديل
        event.preventDefault();
        event.stopPropagation();
        void copyTradeId();
      }}
    >
      <span>🆔 {tradeId}</span>
      <span>{copied ? "✅ تم النسخ" : "📋 نسخ"}</span>
    </button>
  );
}
