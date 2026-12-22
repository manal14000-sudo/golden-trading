import { contractTitle } from "@/lib/ui/contract-card";

// مستطيل العقد في بطاقة الأوبشن: التاريخ والاسترايك والنوع كما تظهر في شاشة العقد
// مثل: DEC 24 '26 702.5 Put
export function ContractCodeBadge({
  strike,
  expiry,
  optionType,
}: {
  strike: number | string | null | undefined;
  expiry: string | null | undefined;
  optionType: string | null | undefined;
}) {
  const strikeNumber = Number(strike);
  const expiryDate = String(expiry || "").slice(0, 10);

  if (!(strikeNumber > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
    return null;
  }

  const isPut = String(optionType || "").toLowerCase().includes("put");
  const label = contractTitle({
    strike: strikeNumber,
    expiry: expiryDate,
    optionType: isPut ? "put" : "call",
  });

  return (
    <span
      className="contract-code-badge"
      title="العقد: التاريخ والاسترايك والنوع"
      dir="ltr"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 10px",
        borderRadius: 8,
        border: `1px solid ${isPut ? "rgba(255,110,110,.45)" : "rgba(105,229,140,.45)"}`,
        background: isPut ? "rgba(180,40,40,.10)" : "rgba(40,150,80,.10)",
        color: "#ffffff",
        fontSize: 12,
        fontWeight: 900,
        letterSpacing: ".3px",
        whiteSpace: "nowrap",
        direction: "ltr",
        userSelect: "all",
      }}
    >
      🧾 {label}
    </span>
  );
}
