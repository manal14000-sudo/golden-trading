import { contractTitle } from "@/lib/ui/contract-card";

// مستطيلات العقد في بطاقة الأوبشن، بطريقتي الكتابة اللي تشوفها المتدربات:
// الرياض جلوبال: DEC 24 '26 702.5 Put
// سهام: META 241226 P 702.5
export function sahmContractCode(symbol: string, expiry: string, strike: number, isPut: boolean) {
  const [year, month, day] = expiry.split("-");
  return `${symbol.toUpperCase()} ${day}${month}${year.slice(2)} ${isPut ? "P" : "C"} ${Number(strike.toFixed(2))}`;
}

function badgeStyle(isPut: boolean) {
  return {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "5px 11px",
    borderRadius: 8,
    border: `1px solid ${isPut ? "rgba(255,110,110,.45)" : "rgba(105,229,140,.45)"}`,
    background: isPut ? "rgba(180,40,40,.10)" : "rgba(40,150,80,.10)",
    color: "#ffffff",
    fontSize: 13,
    fontWeight: 900,
    letterSpacing: ".3px",
    whiteSpace: "nowrap" as const,
    userSelect: "all" as const,
  };
}

const labelStyle = {
  color: "#f4d35e",
  fontSize: 10,
  fontWeight: 900,
  letterSpacing: 0,
  userSelect: "none" as const,
};

export function ContractCodeBadge({
  symbol,
  strike,
  expiry,
  optionType,
}: {
  symbol: string | null | undefined;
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
  const riyad = contractTitle({
    strike: strikeNumber,
    expiry: expiryDate,
    optionType: isPut ? "put" : "call",
  });
  const sahm = symbol ? sahmContractCode(String(symbol), expiryDate, strikeNumber, isPut) : "";

  return (
    <>
      <span className="contract-code-badge" title="العقد كما يظهر في الرياض جلوبال" style={badgeStyle(isPut)}>
        <span style={labelStyle}>الرياض جلوبال</span>
        <span dir="ltr">{riyad}</span>
      </span>
      {sahm ? (
        <span className="contract-code-badge" title="العقد كما يظهر في سهام" style={badgeStyle(isPut)}>
          <span style={labelStyle}>سهام</span>
          <span dir="ltr">{sahm}</span>
        </span>
      ) : null}
    </>
  );
}
