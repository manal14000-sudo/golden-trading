// «أهم المواعيد»: الأخبار الاقتصادية ونتائج الشركات وإغلاقات السوق الأمريكي مجمّعة حسب اليوم.
// تستخدمها النافذة التلقائية وبطاقة الصفحة الرئيسية ونافذة «عرض الكل».
import { OFFICIAL_EVENTS, DEFAULT_EARNINGS, US_CLOSED, US_EARLY, earlyClose, tickerOf, type MarketEvent } from "@/lib/market-calendar";

export const OPEN_STATUSES = ["entered", "open", "target1", "target2", "target3", "average_adjustment"];

export type AgendaNews = { title: string; detail: string | null; time: string | null; stars: number };
export type AgendaCompany = { sym: string; name: string; when: "bmo" | "amc" | ""; open: boolean; expected: boolean };
export type AgendaClosure = { type: "closed" | "early"; reason: string; note: string };
export type AgendaDay = { date: string; closure: AgendaClosure | null; news: AgendaNews[]; companies: AgendaCompany[] };

export type CalendarRow = {
  event_date: string;
  kind: MarketEvent["kind"];
  title: string;
  detail: string | null;
  time_note: string | null;
  stars: number | null;
  expected?: boolean | null;
};

export type Agenda = { day: (date: string) => AgendaDay };

export const baseSym = (s: string) => {
  const t = (s || "").trim().toUpperCase().split(/[\s:]/)[0].replace(/^\$/, "");
  return t === "GOOG" ? "GOOGL" : t;
};

export function buildAgenda(rows: CalendarRow[], openSyms: Set<string>): Agenda {
  const dbEvents: MarketEvent[] = rows.map((r) => ({
    date: r.event_date,
    kind: r.kind,
    title: r.title,
    detail: r.detail,
    time: r.time_note,
    stars: r.stars,
    expected: !!r.expected,
  }));
  const dbEarn = dbEvents.filter((e) => e.kind === "earnings");
  // مثل التقويم: إذا كانت مواعيد النتائج في الجدول فهي المعتمدة، وإلا القائمة المتوقعة
  const earnings = dbEarn.length ? dbEarn : DEFAULT_EARNINGS;
  const news = [...OFFICIAL_EVENTS, ...dbEvents].filter((e) => e.kind !== "earnings" && (e.stars || 0) >= 2);

  const newsBy = new Map<string, AgendaNews[]>();
  for (const e of news) {
    const list = newsBy.get(e.date) || [];
    list.push({ title: e.title, detail: e.detail || null, time: e.time || null, stars: Math.min(3, e.stars || 0) });
    newsBy.set(e.date, list);
  }
  newsBy.forEach((list) => list.sort((a, b) => b.stars - a.stars));

  const earnBy = new Map<string, AgendaCompany[]>();
  for (const e of earnings) {
    const sym = tickerOf(e.title);
    if (!sym) continue;
    const name = e.title.replace(/^نتائج\s*/, "").replace(new RegExp(`\\s*${sym.replace(".", "\\.")}\\s*$`), "").trim();
    const when = /قبل/.test(e.time || "") ? "bmo" : /بعد/.test(e.time || "") ? "amc" : "";
    const list = earnBy.get(e.date) || [];
    list.push({ sym, name, when, open: openSyms.has(sym), expected: e.expected !== false });
    earnBy.set(e.date, list);
  }
  earnBy.forEach((list) =>
    list.sort((a, b) => Number(b.open) - Number(a.open) || (a.when === b.when ? 0 : a.when === "bmo" ? -1 : 1) || a.sym.localeCompare(b.sym))
  );

  return {
    day: (date) => ({
      date,
      closure: US_CLOSED[date]
        ? { type: "closed", reason: US_CLOSED[date], note: "السوق الأمريكي مغلق طوال اليوم" }
        : US_EARLY[date]
          ? { type: "early", reason: US_EARLY[date], note: earlyClose(date) }
          : null,
      news: newsBy.get(date) || [],
      companies: earnBy.get(date) || [],
    }),
  };
}

export function riyadhNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value || "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
}

export function addDays(date: string, n: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const weekday = (date: string) => new Date(date + "T12:00:00Z").getUTCDay();
export const isWeekend = (date: string) => weekday(date) === 0 || weekday(date) === 6;

/** أيام التداول (الاثنين إلى الجمعة) بين تاريخين شاملًا */
export function tradingDays(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (!isWeekend(d)) out.push(d);
  return out;
}

/** اثنين الأسبوع الذي يقع فيه التاريخ (السبت والأحد يتبعان الأسبوع القادم) */
export function mondayOf(date: string) {
  const wd = weekday(date);
  return addDays(date, wd === 0 ? 1 : wd === 6 ? 2 : 1 - wd);
}

export const hasContent = (d: AgendaDay, minStars = 2) =>
  !!d.closure || d.companies.length > 0 || d.news.some((n) => n.stars >= minStars);
