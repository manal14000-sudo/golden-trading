// أسماء الشركات بالإنجليزي كما تظهر في شاشة العقد عند الوسيط، لصورة العقد التلقائية.
// اسم تكتبه المشرفة في النموذج يتقدم على هذه القائمة.

const NAMES: Record<string, string> = {
  AAPL: "APPLE INC",
  AMD: "ADVANCED MICRO DEVICES",
  AMZN: "AMAZON.COM INC",
  AVGO: "BROADCOM INC",
  BA: "BOEING CO",
  COIN: "COINBASE GLOBAL INC -CL A",
  COST: "COSTCO WHOLESALE CORP",
  CRM: "SALESFORCE INC",
  GOOG: "ALPHABET INC-CL C",
  GOOGL: "ALPHABET INC-CL A",
  IWM: "ISHARES RUSSELL 2000 ETF",
  JPM: "JPMORGAN CHASE & CO",
  META: "META PLATFORMS INC",
  MRVL: "MARVELL TECHNOLOGY INC",
  MSFT: "MICROSOFT CORP",
  MSTR: "STRATEGY INC",
  MU: "MICRON TECHNOLOGY INC",
  NFLX: "NETFLIX INC",
  NVDA: "NVIDIA CORP",
  ORCL: "ORACLE CORP",
  PLTR: "PALANTIR TECHNOLOGIES INC-A",
  QQQ: "INVESCO QQQ TRUST SERIES 1",
  SMCI: "SUPER MICRO COMPUTER INC",
  SPY: "SPDR S&P 500 ETF TRUST",
  TSLA: "TESLA INC",
  TSM: "TAIWAN SEMICONDUCTOR-SP ADR",
  UBER: "UBER TECHNOLOGIES INC",
};

export function englishCompanyName(symbol: string) {
  return NAMES[String(symbol || "").trim().toUpperCase()] || "";
}
