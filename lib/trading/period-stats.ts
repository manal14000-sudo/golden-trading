// أرقام صفحة التقارير لفترة محددة (بتوقيت الرياض)، مقسّمة أسهم / أوبشن.
// كل رقم يُحسب بتاريخ حدوثه، مو بتاريخ فتح الصفقة:
// - فُتحت في الفترة: تاريخ إنشاء الصفقة داخل الفترة
// - حققت أهدافًا: تحقق فيها هدف (شارت أو عقد) داخل الفترة، حتى لو انفتحت قبلها
// - وقف خسارة / مغلقة: تاريخ الإغلاق داخل الفترة
// - قائمة / متابعة: كانت مفتوحة في نهاية الفترة

export type PeriodTrade = {
  asset_type?: string | null;
  status?: string | null;
  close_reason?: string | null;
  closed_at?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
};

export type PeriodCounts = {
  opened: number;
  hitTarget: number;
  stopped: number;
  active: number;
  closed: number;
  resolved: number;
  targetRate: number;
};

export type PeriodStats = PeriodCounts & { stock: PeriodCounts; option: PeriodCounts };

const HIT_COLUMNS = Array.from({ length: 6 }, (_, i) => [
  `chart_target_${i + 1}_hit_at`,
  `contract_target_${i + 1}_hit_at`,
]).flat();

export const PERIOD_STATS_COLUMNS = [
  "asset_type",
  "status",
  "close_reason",
  "closed_at",
  "created_at",
  ...HIT_COLUMNS,
].join(",");

function time(value: unknown) {
  if (!value) return null;
  const t = new Date(String(value)).getTime();
  return Number.isFinite(t) ? t : null;
}

function within(t: number | null, start: number | null, end: number | null) {
  if (t === null) return false;
  return (start === null || t >= start) && (end === null || t < end);
}

function countPeriod(trades: PeriodTrade[], start: number | null, end: number | null): PeriodCounts {
  let opened = 0;
  let hitTarget = 0;
  let stopped = 0;
  let active = 0;
  let closed = 0;

  for (const trade of trades) {
    const status = String(trade.status ?? "");
    const created = time(trade.created_at);
    const closedAt = time(trade.closed_at);
    // صفقات قديمة بلا تاريخ إغلاق: نعتمد تاريخ إنشائها
    const closedWhen = closedAt ?? created;
    const isClosed = status === "closed" || status === "stopped";

    if (within(created, start, end)) opened++;

    const hitTimes = HIT_COLUMNS.map((column) => time(trade[column])).filter((t): t is number => t !== null);
    if (hitTimes.some((t) => within(t, start, end))) hitTarget++;
    else if (hitTimes.length === 0 && ["target1", "target2", "target3"].includes(status) && within(created, start, end)) {
      // صفقات قديمة سُجّل فيها الهدف بالحالة فقط بدون وقت
      hitTarget++;
    }

    const isStop = status === "stopped" || String(trade.close_reason ?? "") === "stop_loss";
    if (isClosed && isStop && within(closedWhen, start, end)) stopped++;
    else if (status === "closed" && within(closedWhen, start, end)) closed++;

    // مفتوحة في نهاية الفترة
    const openedBeforeEnd = created !== null && (end === null || created < end);
    const stillOpenAtEnd = closedAt !== null ? end !== null && closedAt >= end : !isClosed;
    if (openedBeforeEnd && stillOpenAtEnd) active++;
  }

  const resolved = hitTarget + stopped;
  return {
    opened,
    hitTarget,
    stopped,
    active,
    closed,
    resolved,
    targetRate: resolved > 0 ? Math.round((hitTarget / resolved) * 100) : 0,
  };
}

export function computePeriodStats(trades: PeriodTrade[], start: number | null, end: number | null): PeriodStats {
  const option = trades.filter((t) => String(t.asset_type ?? "option") === "option");
  const stock = trades.filter((t) => String(t.asset_type ?? "option") !== "option");
  return {
    ...countPeriod(trades, start, end),
    stock: countPeriod(stock, start, end),
    option: countPeriod(option, start, end),
  };
}
