export const ARABIC_COMPANY_NAMES: Record<string, string> = {
  NVDA: "إنفيديا",
  TSLA: "تسلا",
  AAPL: "أبل",
  AMZN: "أمازون",
  MSFT: "مايكروسوفت",
  META: "ميتا",
  GOOGL: "ألفابت (جوجل)",
  GOOG: "ألفابت (جوجل)",
  AVGO: "برودكوم",
  AMD: "إيه إم دي",
  NFLX: "نتفليكس",
  PLTR: "بالانتير",
  PANW: "بالو ألتو نتوركس",
  MU: "ميكرون تكنولوجي",
  COIN: "كوين بيس",
  MSTR: "ستراتيجي",
  JPM: "جي بي مورغان",
  BAC: "بنك أوف أمريكا",
  GS: "غولدمان ساكس",
  V: "فيزا",
  LLY: "إيلي ليلي",
  UNH: "يونايتد هيلث",
  WMT: "وول مارت",
  COST: "كوستكو",
  XOM: "إكسون موبيل",
  CVX: "شيفرون",
  CAT: "كاتربيلر",
  GLD: "صندوق الذهب SPDR",
  CAR: "أفيس بدجت جروب",
  SMCI: "سوبر مايكرو كمبيوتر",
  ARM: "آرم هولدينغز",
  LULU: "لولوليمون",
  FSLR: "فيرست سولار",
  CRM: "سيلزفورس",
  SNOW: "سنوفليك",
  ADBE: "أدوبي",
  INTC: "إنتل",
  DELL: "دِل تكنولوجيز",
};

export function getArabicCompanyNameBySymbol(
  symbol: string,
  fallback?: string | null
) {
  const normalizedSymbol = String(symbol || "")
    .trim()
    .toUpperCase();

  const cleanFallback = String(fallback || "").trim();

  return (
    ARABIC_COMPANY_NAMES[normalizedSymbol] ||
    cleanFallback ||
    normalizedSymbol
  );
}
