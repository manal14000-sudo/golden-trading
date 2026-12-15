"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";

// خروج سريع: سعر الخروج فقط، والربح يُحسب فوراً.
// يرسل لنفس إجراء الإغلاق الحالي (closeTradeWithResult) الذي يرسل
// رسالة التليجرام وتنبيه المنصة.

type QuickExitProps = {
  tradeId: string | number;
  symbol: string;
  entryPrice: number | null;
  isOption: boolean;
  action: (formData: FormData) => void | Promise<void>;
};

function ConfirmButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      style={{
        height: 46,
        padding: "0 22px",
        borderRadius: 12,
        border: "none",
        background: "linear-gradient(180deg,#3ee08f,#1fa868)",
        color: "#06140c",
        fontWeight: 900,
        fontSize: 16,
        cursor: disabled || pending ? "not-allowed" : "pointer",
        opacity: disabled || pending ? 0.6 : 1,
        whiteSpace: "nowrap",
      }}
    >
      {pending ? "جاري الإغلاق..." : "✅ تأكيد الخروج"}
    </button>
  );
}

export function QuickExit({
  tradeId,
  symbol,
  entryPrice,
  isOption,
  action,
}: QuickExitProps) {
  const [value, setValue] = useState("");

  const exitPrice = Number(value);
  const valid = Number.isFinite(exitPrice) && exitPrice > 0;

  const result = useMemo(() => {
    if (!valid || !entryPrice || entryPrice <= 0) return null;
    const pct = ((exitPrice - entryPrice) / entryPrice) * 100;
    const perContract = isOption
      ? (exitPrice - entryPrice) * 100
      : exitPrice - entryPrice;
    return {
      pct: Math.round(pct * 10) / 10,
      perContract: Math.round(perContract * 100) / 100,
    };
  }, [valid, exitPrice, entryPrice, isOption]);

  const positive = (result?.pct ?? 0) >= 0;

  return (
    <details className="close-result-panel">
      <summary
        className="admin-action-summary"
        style={{
          cursor: "pointer",
          background: "#0f2a1c",
          color: "#7ff0b5",
          border: "1px solid #2f7a52",
          borderRadius: 8,
          padding: "8px 15px",
          whiteSpace: "nowrap",
          fontWeight: 900,
        }}
      >
        💰 خروج سريع
      </summary>

      <form
        action={action}
        className="close-result-form"
        style={{ display: "grid", gap: 12 }}
      >
        <h4 style={{ margin: 0 }}>
          💰 خروج سريع — {symbol} #{tradeId}
        </h4>

        <input type="hidden" name="trade_id" value={String(tradeId)} />
        <input type="hidden" name="status" value="closed" />
        <input type="hidden" name="close_reason" value="manual_exit" />
        <input type="hidden" name="return_to" value="/admin/manage-trades" />

        <label style={{ display: "grid", gap: 6, fontWeight: 800 }}>
          سعر الخروج {isOption ? "(للسهم في العقد)" : ""}
          <input
            name="actual_exit_price"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            required
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={entryPrice ? `الدخول كان ${entryPrice}` : "مثال: 3.40"}
            dir="ltr"
            style={{ height: 46, borderRadius: 12, fontSize: 18, padding: "0 14px" }}
          />
        </label>

        {result ? (
          <div
            style={{
              borderRadius: 12,
              padding: "10px 14px",
              fontWeight: 900,
              fontSize: 18,
              background: positive ? "rgba(62,224,143,.12)" : "rgba(224,70,75,.14)",
              color: positive ? "#7ff0b5" : "#ff9a9e",
            }}
          >
            {positive ? "ربح" : "خسارة"}:{" "}
            <span dir="ltr">
              {positive ? "+" : ""}
              {result.pct}%
            </span>
            {isOption ? (
              <>
                {" "}•{" "}
                <span dir="ltr">
                  {positive ? "+" : "−"}${Math.abs(result.perContract)}
                </span>{" "}
                للعقد الواحد
              </>
            ) : null}
          </div>
        ) : null}

        <p style={{ margin: 0, fontSize: 14, opacity: 0.8 }}>
          تُغلق الصفقة وتصل رسالة الخروج للمتدربين في التليجرام والمنصة.
        </p>

        <ConfirmButton disabled={!valid} />
      </form>
    </details>
  );
}
