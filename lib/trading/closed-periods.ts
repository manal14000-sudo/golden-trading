// تصفية الصفقات المغلقة حسب الفترة (أسبوع / أسبوعين / 30 يوم / شهر محدد)
// كل الحسابات بتوقيت الرياض (UTC+3 بدون توقيت صيفي).

const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type ClosedIndexRow = {
  id: string | number;
  closed_at: string | null;
  created_at: string | null;
};

export type ClosedPeriodOption = {
  key: string;
  label: string;
  count: number;
};

export const RELATIVE_PERIODS: {
  key: string;
  label: string;
  days: number;
}[] = [
  { key: "7d", label: "آخر أسبوع", days: 7 },
  { key: "14d", label: "آخر أسبوعين", days: 14 },
  { key: "30d", label: "آخر 30 يوم", days: 30 },
];

/** تاريخ الإغلاق الفعلي، وإن لم يُسجَّل نرجع لتاريخ إنشاء الصفقة. */
export function closureTime(row: ClosedIndexRow): number | null {
  const value = row.closed_at || row.created_at;
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
}

/** مفتاح الشهر بتوقيت الرياض، مثل m-2026-11 */
export function monthKeyOf(time: number): string {
  const local = new Date(time + RIYADH_OFFSET_MS);
  const month = String(local.getUTCMonth() + 1).padStart(2, "0");
  return `m-${local.getUTCFullYear()}-${month}`;
}

const monthFormatter = new Intl.DateTimeFormat(
  "ar-u-ca-gregory-nu-latn",
  { month: "long", year: "numeric", timeZone: "UTC" }
);

export function monthLabel(key: string): string {
  const match = /^m-(\d{4})-(\d{2})$/.exec(key);
  if (!match) return key;
  return monthFormatter.format(
    new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 15))
  );
}

/** حدود الفترة [من، إلى) بالميلي ثانية. null = بلا حد. */
export function periodRange(
  key: string,
  now: number
): { start: number | null; end: number | null } | null {
  if (key === "all") return { start: null, end: null };

  const relative = RELATIVE_PERIODS.find((p) => p.key === key);
  if (relative) {
    return { start: now - relative.days * DAY_MS, end: null };
  }

  const match = /^m-(\d{4})-(\d{2})$/.exec(key);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (month < 1 || month > 12) return null;
    return {
      start: Date.UTC(year, month - 1, 1) - RIYADH_OFFSET_MS,
      end: Date.UTC(year, month, 1) - RIYADH_OFFSET_MS,
    };
  }

  return null;
}

function inRange(
  time: number,
  range: { start: number | null; end: number | null }
): boolean {
  if (range.start !== null && time < range.start) return false;
  if (range.end !== null && time >= range.end) return false;
  return true;
}

/**
 * يبني خيارات الفترات، ويحدد الفترة المختارة،
 * ويرجع معرّفات الصفقات المغلقة داخلها مرتبة من الأحدث.
 */
export function resolveClosedPeriod(
  rows: ClosedIndexRow[],
  requested: string | undefined,
  now: number,
  maxIds = 300
) {
  const timed = rows
    .map((row) => ({ id: row.id, time: closureTime(row) }))
    .filter(
      (row): row is { id: string | number; time: number } =>
        row.time !== null
    )
    .sort((a, b) => b.time - a.time);

  const relativeOptions: ClosedPeriodOption[] = RELATIVE_PERIODS.map(
    (period) => {
      const range = periodRange(period.key, now)!;
      return {
        key: period.key,
        label: period.label,
        count: timed.filter((row) => inRange(row.time, range)).length,
      };
    }
  );

  const monthCounts = new Map<string, number>();
  for (const row of timed) {
    const key = monthKeyOf(row.time);
    monthCounts.set(key, (monthCounts.get(key) || 0) + 1);
  }

  const monthOptions: ClosedPeriodOption[] = Array.from(
    monthCounts.entries()
  )
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([key, count]) => ({ key, label: monthLabel(key), count }));

  const requestedKey = String(requested || "").trim();
  const isKnown =
    requestedKey === "all" ||
    RELATIVE_PERIODS.some((p) => p.key === requestedKey) ||
    periodRange(requestedKey, now) !== null;

  // الافتراضي: آخر شهر فيه صفقات مغلقة (وليس كل الصفقات)
  const selectedKey = isKnown
    ? requestedKey
    : monthOptions[0]?.key || "30d";

  const range = periodRange(selectedKey, now)!;
  const ids = timed
    .filter((row) => inRange(row.time, range))
    .map((row) => row.id);

  const selectedLabel =
    selectedKey === "all"
      ? "كل الفترات"
      : RELATIVE_PERIODS.find((p) => p.key === selectedKey)?.label ||
        monthLabel(selectedKey);

  return {
    selectedKey,
    selectedLabel,
    relativeOptions,
    monthOptions,
    totalInPeriod: ids.length,
    ids: ids.slice(0, maxIds),
    totalClosed: timed.length,
  };
}
