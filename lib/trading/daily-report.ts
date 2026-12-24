// التقرير اليومي للمدربة: جدول متابعة الأوبشن والأسهم ليوم محدد (بتوقيت الرياض).
// الشركة تظهر في يوم معيّن إذا كانت صفقتها منشورة قبل نهاية اليوم،
// ولم تُغلق قبل بدايته. الأهداف المتحققة هي اللي تحققت قبل نهاية ذلك اليوم.

export type DailyReportTrade = {
  id: number;
  symbol: string;
  company_name?: string | null;
  asset_type?: string | null;
  option_type?: string | null;
  strike_price?: number | string | null;
  expiration_date?: string | null;
  entry_price?: number | string | null;
  option_entry_price?: number | string | null;
  status?: string | null;
  closed_at?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
};

export type ReportTarget = {
  value: string;
  // hit: تحقق قبل نهاية اليوم المختار، today: تحقق في نفس اليوم
  hit: boolean;
  today: boolean;
};

export type ReportLeg = {
  tradeId: number;
  entry: string;
  daysLeft: number | null;
  expiry: string | null;
  companyTargets: ReportTarget[];
  contractTargets: ReportTarget[];
  // waiting: بانتظار الدخول، closedToday: أُغلقت في نفس اليوم
  tag: "waiting" | "closedToday" | null;
};

export type ReportCompany = {
  symbol: string;
  companyName: string | null;
  optionType: "call" | "put" | null;
  contract: { strike: number; expiry: string; optionType: "call" | "put" } | null;
  option: ReportLeg | null;
  stock: ReportLeg | null;
};

const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000;

export function riyadhToday(now = new Date()) {
  return new Date(now.getTime() + RIYADH_OFFSET_MS).toISOString().slice(0, 10);
}

export function isDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function shiftDateKey(dateKey: string, days: number) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// بداية اليوم ونهايته بتوقيت الرياض (UTC+3، بدون توقيت صيفي)
export function riyadhDayBounds(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const start = Date.UTC(y, m - 1, d) - RIYADH_OFFSET_MS;
  return { start, end: start + 24 * 60 * 60 * 1000 };
}

function time(value: unknown) {
  if (!value) return null;
  const t = new Date(String(value)).getTime();
  return Number.isFinite(t) ? t : null;
}

function isClosedStatus(status: unknown) {
  const s = String(status ?? "");
  return s === "closed" || s === "stopped";
}

export function tradeActiveOnDay(trade: DailyReportTrade, dateKey: string) {
  const { start, end } = riyadhDayBounds(dateKey);
  const created = time(trade.created_at);
  if (created === null || created >= end) return false;

  const closed = time(trade.closed_at);
  if (closed !== null) return closed >= start;

  // مغلقة بدون تاريخ إغلاق: ما نقدر نعرف متى، فنعرضها فقط إذا انفتحت في نفس اليوم
  if (isClosedStatus(trade.status)) return created >= start;
  return true;
}

export function formatPrice(value: unknown) {
  if (value === null || value === undefined || value === "") return "";
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value).trim();
  return String(Number(n.toFixed(2)));
}

function targets(trade: DailyReportTrade, prefix: "chart" | "contract", dateKey: string) {
  const { start, end } = riyadhDayBounds(dateKey);
  return Array.from({ length: 6 }, (_, i) => {
    const value = formatPrice(trade[`${prefix}_target_${i + 1}`]);
    const hitAt = time(trade[`${prefix}_target_${i + 1}_hit_at`]);
    const hit = Boolean(value) && hitAt !== null && hitAt < end;
    return { value, hit, today: hit && hitAt !== null && hitAt >= start };
  });
}

function daysBetween(fromKey: string, toKey: string) {
  const a = Date.parse(`${fromKey}T00:00:00Z`);
  const b = Date.parse(`${toKey}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

function optionSide(value: unknown): "call" | "put" | null {
  const v = String(value ?? "").toLowerCase();
  if (v.includes("put")) return "put";
  if (v.includes("call")) return "call";
  return null;
}

function buildLeg(trade: DailyReportTrade, dateKey: string, isOption: boolean): ReportLeg {
  const { start } = riyadhDayBounds(dateKey);
  const closed = time(trade.closed_at);
  const expiry = String(trade.expiration_date || "").slice(0, 10);
  const hasExpiry = isOption && isDateKey(expiry);

  return {
    tradeId: trade.id,
    // سعر الشراء الفعلي للعقد، وإذا ما انكتب نرجع لسعر الدخول
    entry: isOption
      ? formatPrice(trade.option_entry_price) || formatPrice(trade.entry_price)
      : formatPrice(trade.entry_price),
    daysLeft: hasExpiry ? Math.max(0, daysBetween(dateKey, expiry)) : null,
    expiry: hasExpiry ? expiry : null,
    companyTargets: targets(trade, "chart", dateKey),
    contractTargets: isOption
      ? targets(trade, "contract", dateKey)
      : Array.from({ length: 6 }, () => ({ value: "", hit: false, today: false })),
    tag:
      closed !== null && closed >= start
        ? "closedToday"
        : String(trade.status ?? "") === "waiting"
          ? "waiting"
          : null,
  };
}

// يجمع صفقات اليوم حسب الشركة: صفقة الأوبشن في سطر «أوبشن» وصفقة السهم في سطر «أسهم»
export function buildDailyReport(trades: DailyReportTrade[], dateKey: string): ReportCompany[] {
  const active = trades
    .filter((trade) => trade && trade.symbol && tradeActiveOnDay(trade, dateKey))
    // الأقدم أولًا، عشان لو فيه أكثر من صفقة لنفس الشركة تكون الأحدث هي المعروضة
    .sort((a, b) => (time(a.created_at) ?? 0) - (time(b.created_at) ?? 0));

  const companies = new Map<string, ReportCompany>();
  const extra: ReportCompany[] = [];

  for (const trade of active) {
    const symbol = String(trade.symbol).trim().toUpperCase();
    const isOption = String(trade.asset_type ?? "option") === "option";
    const leg = buildLeg(trade, dateKey, isOption);

    const slot = isOption ? "option" : "stock";
    let company = companies.get(symbol);
    if (company && company[slot]) {
      // صفقة ثانية من نفس النوع لنفس الشركة: الأقدم تنتقل لسطر مستقل
      extra.push(company);
      company = undefined;
    }
    if (!company) {
      company = { symbol, companyName: null, optionType: null, contract: null, option: null, stock: null };
      companies.set(symbol, company);
    }

    company[slot] = leg;
    if (trade.company_name) company.companyName = String(trade.company_name);
    if (isOption) {
      const side = optionSide(trade.option_type);
      const strike = Number(trade.strike_price);
      company.optionType = side;
      company.contract =
        side && strike > 0 && leg.expiry ? { strike, expiry: leg.expiry, optionType: side } : null;
    }
  }

  return [...companies.values(), ...extra].sort((a, b) => a.symbol.localeCompare(b.symbol));
}
