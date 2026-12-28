// حساب فترة الاشتراك من تاريخ السداد ووقته (بتوقيت السعودية):
// - السداد قبل الساعة 8 مساءً: يُحسب يوم السداد من الاشتراك.
// - السداد من الساعة 8 مساءً فما بعد: يبدأ الاشتراك من اليوم التالي.
// - المدة 30 يومًا كاملة، وتنتهي الساعة 11:59 مساءً في اليوم الثلاثين.
// - إذا جدّد المشترك قبل انتهاء عضويته، تبدأ الفترة الجديدة بعد نهاية الحالية.

export const LATE_PAYMENT_HOUR = 20;
export const PERIOD_DAYS = 30;
export const PERMANENT_YEAR = 2099;

function riyadhDate(value: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(value);
}

export function addDays(date: string, days: number) {
  const base = new Date(`${date}T12:00:00+03:00`);
  base.setUTCDate(base.getUTCDate() + days);
  return riyadhDate(base);
}

export function isPermanent(endDate: unknown) {
  if (!endDate) return false;
  const end = new Date(String(endDate));
  return !Number.isNaN(end.getTime()) && end.getUTCFullYear() >= PERMANENT_YEAR;
}

export function computePeriod(
  paidDate: string,
  paidTime: string,
  currentEnd?: string | null,
  days: number = PERIOD_DAYS
) {
  const hour = Number(String(paidTime || "00:00").split(":")[0]) || 0;
  let start = hour >= LATE_PAYMENT_HOUR ? addDays(paidDate, 1) : paidDate;

  if (currentEnd && !isPermanent(currentEnd)) {
    const currentEndDate = riyadhDate(new Date(currentEnd));
    if (currentEndDate >= start) start = addDays(currentEndDate, 1);
  }

  const end = addDays(start, days - 1);
  return {
    start,
    end,
    startIso: `${start}T00:00:00+03:00`,
    endIso: `${end}T23:59:59+03:00`,
  };
}

// الأيام المتبقية حتى نهاية الاشتراك (اليوم الأخير = 1)
export function daysLeft(endDate: unknown, now: Date = new Date()) {
  if (!endDate) return null;
  const end = new Date(String(endDate));
  if (Number.isNaN(end.getTime())) return null;
  const endDay = riyadhDate(end);
  const today = riyadhDate(now);
  const diff = Math.round(
    (Date.parse(`${endDay}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000
  );
  return diff + 1;
}

export function riyadhDayOfMonth(now: Date = new Date()) {
  return Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Riyadh", day: "numeric" }).format(now)
  );
}

// أيام التذكير: قبل النهاية بـ5 أيام، وقبلها بيوم، ويوم 27 و28 من كل شهر
// لمن تنتهي عضويته خلال أسبوعين.
export function shouldRemind(endDate: unknown, now: Date = new Date()) {
  if (!endDate || isPermanent(endDate)) return null;
  const left = daysLeft(endDate, now);
  if (left === null || left < 1) return null;
  const dom = riyadhDayOfMonth(now);
  if (left === 5 || left === 2 || left === 1) return left;
  if ((dom === 27 || dom === 28) && left <= 14) return left;
  return null;
}
