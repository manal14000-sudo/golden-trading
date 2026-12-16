"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { CLOSE_CARD_HEIGHT, drawCloseCard } from "@/components/quick-close-card";
import { CARD_W, canvasToJpeg, formatSar, formatUsd, loadImage } from "@/lib/ui/card-canvas";

// خروج سريع: سعر الخروج فقط، والربح يُحسب فوراً.
// يرسل لنفس إجراء الإغلاق الحالي (closeTradeWithResult) الذي يرسل
// رسالة التليجرام وتنبيه المنصة.

type QuickExitProps = {
  tradeId: string | number;
  symbol: string;
  entryPrice: number | null;
  isOption: boolean;
  action: (formData: FormData) => void | Promise<void>;
  // العقد اللحظي: السعر بقيمة العقد الكاملة، وتُرسل بطاقة ربح عند الإغلاق بربح
  isQuickContract?: boolean;
  optionType?: string | null;
  strikePrice?: number | string | null;
  expirationDate?: string | null;
  quantity?: number | null;
  lookupAction?: (symbol: string) => Promise<{ symbol: string; arabicName: string; logoDataUrl: string | null }>;
};

function ConfirmButton({ disabled, busy }: { disabled: boolean; busy?: boolean }) {
  const status = useFormStatus();
  const pending = status.pending || Boolean(busy);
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
  isQuickContract = false,
  optionType,
  strikePrice,
  expirationDate,
  quantity,
  lookupAction,
}: QuickExitProps) {
  const [value, setValue] = useState("");
  const [contracts, setContracts] = useState(String(quantity && quantity > 0 ? Math.floor(quantity) : 1));
  const contractsNum = Math.max(1, Math.min(1000, Math.floor(Number(contracts)) || 1));
  const [busy, startTransition] = useTransition();
  const [opened, setOpened] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [company, setCompany] = useState<{ arabicName: string; logo: HTMLImageElement | null }>({
    arabicName: "",
    logo: null,
  });
  const [tiger, setTiger] = useState<HTMLImageElement | null>(null);

  const exitPrice = Number(value);
  const valid = Number.isFinite(exitPrice) && exitPrice > 0;

  const result = useMemo(() => {
    if (!valid || !entryPrice || entryPrice <= 0) return null;
    const pct = ((exitPrice - entryPrice) / entryPrice) * 100;
    const perContract = isOption
      ? exitPrice - entryPrice
      : exitPrice - entryPrice;
    return {
      pct: Math.round(pct * 10) / 10,
      perContract: Math.round(perContract * 100) / 100,
    };
  }, [valid, exitPrice, entryPrice, isOption]);

  const showCard = isQuickContract && result !== null && result.perContract > 0;

  // الشعار والاسم العربي وشعار المنصة للبطاقة، تُحمَّل عند فتح الخروج السريع فقط
  useEffect(() => {
    if (!opened || !isQuickContract) return;
    let alive = true;
    loadImage("/tiger-logo.png", false).then((img) => alive && setTiger(img));
    if (lookupAction) {
      lookupAction(symbol)
        .then(async (info) => {
          const logo = info.logoDataUrl ? await loadImage(info.logoDataUrl, true) : null;
          if (alive) setCompany({ arabicName: info.arabicName, logo });
        })
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
  }, [opened, isQuickContract, lookupAction, symbol]);

  const cardData = {
    symbol: String(symbol || "").toUpperCase(),
    arabicName: company.arabicName,
    optionType: (String(optionType || "").toLowerCase() === "put" ? "put" : "call") as "call" | "put",
    strike: String(strikePrice ?? ""),
    expiration: String(expirationDate || ""),
    entry: Number(entryPrice) || 0,
    exit: valid ? exitPrice : 0,
    contracts: contractsNum,
  };

  useEffect(() => {
    if (showCard && canvasRef.current) drawCloseCard(canvasRef.current, cardData, company.logo, tiger);
  });

  async function submitQuick(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || busy) return;
    const formData = new FormData(event.currentTarget);
    if (showCard && canvasRef.current) {
      drawCloseCard(canvasRef.current, cardData, company.logo, tiger);
      const blob = await canvasToJpeg(canvasRef.current);
      if (blob) formData.append("result_card", blob, "quick-result.jpg");
    }
    startTransition(async () => {
      await action(formData);
    });
  }

  const positive = (result?.pct ?? 0) >= 0;

  return (
    <details className="close-result-panel" onToggle={(e) => setOpened((e.currentTarget as HTMLDetailsElement).open)}>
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
        action={isQuickContract ? undefined : action}
        onSubmit={isQuickContract ? submitQuick : undefined}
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
          سعر الخروج {isQuickContract ? "(قيمة العقد الواحد)" : isOption ? "(للسهم في العقد)" : ""}
          <input
            name="actual_exit_price"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            required
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={entryPrice ? `الدخول كان ${entryPrice}` : "مثال: 3.40"}
            dir="ltr"
            style={{ height: 46, borderRadius: 12, fontSize: 18, padding: "0 14px" }}
          />
        </label>

        {isQuickContract ? (
          <label style={{ display: "grid", gap: 6, fontWeight: 800 }}>
            عدد العقود
            <input
              name="quantity"
              inputMode="numeric"
              value={contracts}
              onChange={(e) => setContracts(e.target.value.replace(/[^0-9]/g, ""))}
              dir="ltr"
              style={{ height: 46, borderRadius: 12, fontSize: 18, padding: "0 14px" }}
            />
          </label>
        ) : null}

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
            <bdi dir="ltr">
              {positive ? "+" : ""}
              {result.pct}%
            </bdi>
            {isQuickContract ? (
              <>
                {" "}•{" "}
                <bdi dir="ltr">
                  {positive ? "+" : "−"}{formatUsd(result.perContract * contractsNum)}
                </bdi>{" "}
                ≈ {formatSar(result.perContract * contractsNum)}
                {contractsNum > 1 ? ` لـ ${contractsNum} عقود` : ""}
              </>
            ) : isOption ? (
              <>
                {" "}•{" "}
                <bdi dir="ltr">
                  {positive ? "+" : "−"}${Math.abs(result.perContract)}
                </bdi>{" "}
                للعقد الواحد
              </>
            ) : null}
          </div>
        ) : null}

        {showCard ? (
          <div style={{ display: "grid", gap: 6 }}>
            <span style={{ fontSize: 13, opacity: 0.8 }}>بطاقة الربح التي ستصل للتليجرام:</span>
            <canvas
              ref={canvasRef}
              width={CARD_W}
              height={CLOSE_CARD_HEIGHT}
              style={{ width: "100%", maxWidth: 420, borderRadius: 14, border: "1px solid rgba(62,224,143,.35)" }}
            />
          </div>
        ) : isQuickContract && result && result.perContract <= 0 ? (
          <span style={{ fontSize: 13, opacity: 0.8 }}>الخسارة تُرسل برسالة الإغلاق فقط بدون بطاقة.</span>
        ) : null}

        <p style={{ margin: 0, fontSize: 14, opacity: 0.8 }}>
          تُغلق الصفقة وتصل رسالة الخروج للمتدربين في التليجرام والمنصة.
        </p>

        <ConfirmButton disabled={!valid} busy={busy} />
      </form>
    </details>
  );
}
