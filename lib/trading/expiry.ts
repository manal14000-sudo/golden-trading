/*
 * انتهاء صلاحية عقود الأوبشن.
 * العقد يُعدّ منتهيًا بعد إغلاق السوق الأمريكي (4:00 مساءً بتوقيت نيويورك)
 * في يوم الانتهاء، مع مراعاة التوقيت الصيفي والشتوي تلقائيًا.
 */

function newYorkNow(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value || "";

  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

export function newYorkDateKey(now: Date) {
  return newYorkNow(now).date;
}

export function isContractExpired(
  expirationDate: string | null | undefined,
  now: Date
) {
  const value = String(expirationDate || "").slice(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const ny = newYorkNow(now);

  if (ny.date > value) {
    return true;
  }

  return ny.date === value && ny.minutes >= 16 * 60;
}

export const EXPIRY_CLOSE_REASON = "plan_end";

export function expiryCloseNote(expirationDate: string) {
  return `⏳ أُغلقت الصفقة تلقائيًا لانتهاء صلاحية العقد بتاريخ ${expirationDate}. لم يُسجَّل سعر خروج لأن قرار البيع يعود لكل متداول.`;
}
