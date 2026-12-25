"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useFormStatus } from "react-dom";

// إغلاق سريع للصفقة من صفحة الأوبشن/الأسهم:
// سبب الإغلاق + سعر الخروج + ملاحظة، ويرسل لنفس إجراء الإغلاق
// (closeTradeWithResult) الذي يرسل رسالة التليجرام وبطاقة الربح وتنبيه المنصة.

type Props = {
  tradeId: string | number;
  symbol: string;
  isOption: boolean;
  isQuickContract: boolean;
  entryPrice: number | null;
  quantity: number | null;
  returnTo: string;
  action: (formData: FormData) => void | Promise<void>;
};

const REASONS = [
  { key: "plan_end", label: "🏁 انتهاء الخطة" },
  { key: "all_targets", label: "🏆 تحقيق جميع الأهداف" },
  { key: "resistance", label: "🧱 الشركة عند مقاومة" },
  { key: "support", label: "🛟 الشركة عند دعم" },
  // للإغلاق بخسارة: تنحفظ الصفقة «وقف خسارة» وتنرسل رسالة وقف الخسارة
  { key: "stop_loss", label: "🛑 إيقاف الخسارة" },
];

// لوحة الأرقام العربية في الجوال تكتب ٣٫٢٠ بدل 3.20، وكان الرقم ينرفض.
// نحوّل الأرقام العربية والفارسية والفاصلة العشرية إلى أرقام إنجليزية أثناء الكتابة.
function normalizeNumberInput(value: string) {
  return value
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\u066B/g, ".")
    // فاصلة بعدها رقم أو رقمين (مثل 0,6) هي فاصلة عشرية، وغيرها فاصلة آلاف (مثل 1,200)
    .replace(/^(\d*)[\u060C,](\d{0,2})$/, "$1.$2")
    .replace(/[\u060C,]/g, "")
    .replace(/[^0-9.]/g, "");
}

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      style={{
        flex: 1,
        height: 48,
        borderRadius: 14,
        border: "none",
        background:
          disabled || pending
            ? "#2c2e33"
            : "linear-gradient(180deg,#f3d27a,#d4a72c)",
        color: disabled || pending ? "#8a8c92" : "#1a1404",
        fontWeight: 900,
        fontSize: 16,
        cursor: disabled || pending ? "not-allowed" : "pointer",
        opacity: disabled || pending ? 0.55 : 1,
      }}
    >
      {pending ? "جاري الإغلاق..." : "🔒 تأكيد الإغلاق"}
    </button>
  );
}

export function QuickCloseDialog({
  tradeId,
  symbol,
  isOption,
  isQuickContract,
  entryPrice,
  quantity,
  returnTo,
  action,
}: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [exit, setExit] = useState("");
  const [entry, setEntry] = useState(
    entryPrice && entryPrice > 0 ? String(entryPrice) : ""
  );
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const exitNum = Number(exit);
  const entryNum = Number(entry);
  const validExit = Number.isFinite(exitNum) && exitNum > 0;
  const validEntry = Number.isFinite(entryNum) && entryNum > 0;
  const contracts = Math.max(1, Math.floor(Number(quantity) || 1));
  const multiplier = isOption && !isQuickContract ? 100 : 1;

  const pct =
    validExit && validEntry
      ? Math.round(((exitNum - entryNum) / entryNum) * 1000) / 10
      : null;

  const profit =
    validExit && validEntry
      ? Math.round((exitNum - entryNum) * multiplier * contracts * 100) / 100
      : null;

  const priceLabel = !isOption
    ? "سعر السهم عند الإغلاق"
    : isQuickContract
      ? "قيمة العقد عند الإغلاق (مثل 300)"
      : "سعر العقد عند الإغلاق (مثل 3.20)";

  const entryLabel = !isOption
    ? "سعر الدخول"
    : isQuickContract
      ? "قيمة العقد عند الدخول"
      : "سعر شراء العقد";

  const canSubmit = Boolean(reason) && validExit && validEntry;

  const field: React.CSSProperties = {
    width: "100%",
    height: 46,
    borderRadius: 12,
    border: "1px solid rgba(244,211,94,.35)",
    background: "#0b0d11",
    color: "#fff",
    fontSize: 17,
    fontWeight: 800,
    padding: "0 14px",
    direction: "ltr",
    textAlign: "right",
    fontFamily: "inherit",
    boxSizing: "border-box",
  };

  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          // الزر داخل سطر التعديل: لا نفتح/نغلق نموذج التعديل عند الضغط عليه
          event.preventDefault();
          event.stopPropagation();
          setOpen(true);
        }}
        className="quick-close-open"
        style={{
          padding: "7px 12px",
          borderRadius: 9,
          border: "1px solid rgba(255,122,126,.45)",
          background: "rgba(224,70,75,.10)",
          color: "#ff9a9d",
          fontSize: 12,
          fontWeight: 1000,
          cursor: "pointer",
          fontFamily: "inherit",
          whiteSpace: "nowrap",
        }}
      >
        🔒 إغلاق الصفقة
      </button>

      {open && typeof document !== "undefined" ? createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`إغلاق صفقة ${symbol}`}
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(0,0,0,.72)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            direction: "rtl",
          }}
        >
          <form
            action={action}
            style={{
              width: "100%",
              maxWidth: 460,
              maxHeight: "92vh",
              overflowY: "auto",
              borderRadius: 22,
              border: "1px solid rgba(244,211,94,.35)",
              background: "linear-gradient(180deg,#17191e,#0e1014)",
              padding: 20,
              display: "grid",
              gap: 14,
              color: "#f5f5f3",
              boxShadow: "0 30px 80px rgba(0,0,0,.6)",
            }}
          >
            <input type="hidden" name="trade_id" value={String(tradeId)} />
            <input
              type="hidden"
              name="status"
              value={reason === "stop_loss" ? "stopped" : "closed"}
            />
            <input type="hidden" name="quick_reason" value={reason} />
            <input type="hidden" name="return_to" value={returnTo} />
            {quantity ? (
              <input type="hidden" name="quantity" value={String(contracts)} />
            ) : null}
            {isOption ? (
              <input type="hidden" name="option_entry_price" value={entry} />
            ) : null}

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <strong style={{ fontSize: 20, color: "#f4d35e" }}>
                🔒 إغلاق صفقة {symbol}
              </strong>
              <button
                type="button"
                aria-label="إغلاق النافذة"
                onClick={() => setOpen(false)}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,.15)",
                  background: "transparent",
                  color: "#fff",
                  fontSize: 18,
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ display: "grid", gap: 8 }}>
              <span style={{ fontWeight: 900 }}>سبب الإغلاق</span>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {REASONS.map((item) => {
                  const active = reason === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setReason(item.key)}
                      aria-pressed={active}
                      style={{
                        minHeight: 46,
                        borderRadius: 12,
                        border: active
                          ? "1.5px solid #f4d35e"
                          : "1px solid rgba(255,255,255,.14)",
                        background: active ? "rgba(216,170,25,.18)" : "rgba(255,255,255,.03)",
                        color: active ? "#f4d35e" : "#e8e8e6",
                        fontWeight: 900,
                        fontSize: 14,
                        cursor: "pointer",
                        fontFamily: "inherit",
                        padding: "6px 8px",
                        gridColumn:
                          item.key === "stop_loss" ? "1 / -1" : undefined,
                      }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {isOption && !(entryPrice && entryPrice > 0) ? (
              <label style={{ display: "grid", gap: 6, fontWeight: 900 }}>
                {entryLabel}
                <input
                  inputMode="decimal"
                  value={entry}
                  onChange={(event) => setEntry(normalizeNumberInput(event.target.value))}
                  style={field}
                />
              </label>
            ) : null}

            <label style={{ display: "grid", gap: 6, fontWeight: 900 }}>
              {priceLabel}
              <input
                name="actual_exit_price"
                inputMode="decimal"
                value={exit}
                onChange={(event) => setExit(normalizeNumberInput(event.target.value))}
                autoFocus
                style={field}
              />
            </label>

            {pct !== null && profit !== null ? (
              <div
                style={{
                  borderRadius: 14,
                  padding: "12px 14px",
                  border: `1px solid ${profit >= 0 ? "rgba(62,224,143,.4)" : "rgba(255,122,126,.4)"}`,
                  background: profit >= 0 ? "rgba(62,224,143,.08)" : "rgba(224,70,75,.08)",
                  display: "grid",
                  gap: 4,
                  fontWeight: 900,
                }}
              >
                <span style={{ color: profit >= 0 ? "#7ef0b0" : "#ff9a9d", fontSize: 18 }}>
                  {profit >= 0 ? "ربح " : "خسارة "}
                  <bdi dir="ltr">{pct > 0 ? "+" : ""}{pct}%</bdi>
                  {" • "}
                  <bdi dir="ltr">{profit >= 0 ? "+" : "-"}${Math.abs(profit).toLocaleString("en-US")}</bdi>
                  {" ≈ "}
                  {Math.round(Math.abs(profit) * 3.75).toLocaleString("en-US")} ريال
                </span>
                <span style={{ fontSize: 12, opacity: 0.75, fontWeight: 700 }}>
                  الدخول {entryNum} ← الإغلاق {exitNum}
                  {isOption ? ` • ${contracts} ${contracts === 1 ? "عقد" : "عقود"}` : ""}
                  {profit > 0 && isOption
                    ? " • تُرسل بطاقة الربح مع الرسالة"
                    : " • بدون بطاقة"}
                </span>
              </div>
            ) : null}

            <label style={{ display: "grid", gap: 6, fontWeight: 900 }}>
              ملاحظة (اختياري)
              <textarea
                name="close_note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={300}
                rows={2}
                placeholder="مثال: الشركة وصلت مقاومة قوية عند 300 ونكتفي بالربح"
                style={{
                  ...field,
                  height: "auto",
                  minHeight: 64,
                  padding: "10px 14px",
                  fontSize: 14,
                  fontWeight: 600,
                  direction: "rtl",
                  textAlign: "right",
                  resize: "vertical",
                }}
              />
            </label>

            {!canSubmit ? (
              <div
                style={{
                  borderRadius: 12,
                  padding: "9px 12px",
                  border: "1px solid rgba(244,211,94,.35)",
                  background: "rgba(216,170,25,.08)",
                  color: "#f4d35e",
                  fontWeight: 900,
                  fontSize: 14,
                }}
              >
                {!reason
                  ? "👆 اختيار سبب الإغلاق أولًا عشان يشتغل زر التأكيد"
                  : !validExit
                    ? "كتابة سعر الإغلاق مطلوبة عشان يشتغل زر التأكيد"
                    : "كتابة سعر الدخول مطلوبة عشان يشتغل زر التأكيد"}
              </div>
            ) : null}

            <div style={{ display: "flex", gap: 10 }}>
              <SubmitButton disabled={!canSubmit} />
              <button
                type="button"
                onClick={() => setOpen(false)}
                style={{
                  height: 48,
                  padding: "0 18px",
                  borderRadius: 14,
                  border: "1px solid rgba(255,255,255,.18)",
                  background: "transparent",
                  color: "#ddd",
                  fontWeight: 800,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                إلغاء
              </button>
            </div>

            <small style={{ opacity: 0.65, lineHeight: 1.6 }}>
              بعد التأكيد تُغلق الصفقة وتصل رسالة الإغلاق للمتدربين في المنصة والتليجرام مع السبب ونسبة الربح.
            </small>
          </form>
        </div>,
        document.body
      ) : null}
    </>
  );
}
