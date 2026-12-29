// مربعان صغيران داخل بطاقة الإحصاء: أسهم / أوبشن
export function StatSplit({
  stock,
  option,
  suffix = "",
  color = "#f4d35e",
  labels = ["📈 أسهم", "📜 أوبشن"],
  colors,
}: {
  stock: number;
  option: number;
  suffix?: string;
  color?: string;
  labels?: [string, string];
  colors?: [string, string];
}) {
  const box = {
    flex: 1,
    minWidth: 0,
    padding: "6px 4px",
    borderRadius: 10,
    border: "1px solid rgba(216,170,25,.25)",
    background: "rgba(216,170,25,.06)",
    textAlign: "center" as const,
  };

  const label = {
    display: "block",
    margin: 0,
    color: "#c5c9d0",
    fontSize: 11,
    fontWeight: 900,
    fontStyle: "normal" as const,
  };

  const value = {
    display: "block",
    marginTop: 2,
    color,
    fontSize: 22,
    lineHeight: 1.1,
    fontWeight: 1000,
  };

  return (
    <div style={{ display: "flex", gap: 6, width: "100%" }}>
      <div style={box}>
        <em className="stat-split-label" style={label}>{labels[0]}</em>
        <b className="stat-split-value" style={{ ...value, color: colors?.[0] ?? color }}>
          {stock}
          {suffix}
        </b>
      </div>
      <div style={box}>
        <em className="stat-split-label" style={label}>{labels[1]}</em>
        <b className="stat-split-value" style={{ ...value, color: colors?.[1] ?? color }}>
          {option}
          {suffix}
        </b>
      </div>
    </div>
  );
}
