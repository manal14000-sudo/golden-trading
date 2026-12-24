// بطاقة صورة عقد الأوبشن: رسم تقريبي بنفس شكل شاشة العقد في تطبيق الوسيط،
// من بيانات الصفقة (الرمز، الاسترايك، الانتهاء، سعر الدخول) بدل تصوير الشاشة كل مرة.
// نفس الدالة تُستخدم في الخادم (@napi-rs/canvas) لأن الخطوط مسجلة هناك باسم Tahoma وArial.
// بدون شعار الوسيط وبدون نطاق اليوم.
// التصميم (24 ديسمبر): خلفية أغمق، سعر عريض، اسم الشركة بنفسجي فاتح، تغيّر أخضر، وزر «خيار / الأساسي» تحت.

export const CONTRACT_CARD_W = 1569;
export const CONTRACT_CARD_H = 975;

const LATIN = "'GT Inter', Inter, Tahoma, 'Segoe UI', sans-serif";
const ARABIC = "'GT Arabic', 'Noto Sans Arabic', Arial, sans-serif";
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

const C = {
  bg: "#0B0D15",
  white: "#FFFFFF",
  soft: "#CFCCEC",
  softer: "#C5C1E8",
  lilac: "#B7A9F6",
  green: "#22E39B",
  red: "#FF4A5A",
  blue: "#1E9BFF",
  grey: "#2D3039",
};

export type ContractCardData = {
  symbol: string;
  companyName: string;
  optionType: "call" | "put";
  strike: number;
  expiry: string; // YYYY-MM-DD
  last: number;
  change: number;
  bid: number;
  ask: number;
  bidSize: number;
  askSize: number;
  lastSize: number;
  clock: string; // 8:59
  battery: number;
  marketOpen: boolean;
  countdown: string; // 3h 0m
};

type Ctx = CanvasRenderingContext2D;

function num(value: unknown) {
  const n = Number(String(value ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : NaN;
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

function arabicDigits(value: string) {
  return value.replace(/\d/g, (d) => AR_DIGITS[Number(d)]);
}

export function contractTitle(data: Pick<ContractCardData, "expiry" | "strike" | "optionType">) {
  const m = String(data.expiry || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  const date = m ? `${MONTHS[Number(m[2]) - 1]} ${m[3]} '${m[1].slice(2)}` : "";
  const strike = Number.isFinite(data.strike) ? String(Number(data.strike.toFixed(2))) : "";
  const type = data.optionType === "put" ? "Put" : "Call";
  return [date, strike, type].filter(Boolean).join(" ");
}

// عطل بورصة نيويورك (السوق مغلق طول اليوم)
const NYSE_HOLIDAYS = new Set([
  "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19",
  "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25",
  "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31", "2027-06-18",
  "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24",
  "2028-01-17", "2028-02-21", "2028-04-14", "2028-05-29", "2028-06-19", "2028-07-04",
  "2028-09-04", "2028-11-23", "2028-12-25",
]);

// أيام الإغلاق المبكر: السوق يقفل 1:00 الظهر بتوقيت نيويورك (9:00 مساءً بتوقيت الرياض)
const NYSE_EARLY_CLOSE = new Set(["2026-11-27", "2026-12-24", "2027-11-26", "2028-07-03", "2028-11-24"]);

function shiftDay(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return { date: t.toISOString().slice(0, 10), weekday: t.getUTCDay() };
}

function isTradingDay(date: string, weekday: number) {
  return weekday !== 0 && weekday !== 6 && !NYSE_HOLIDAYS.has(date);
}

// وقت السوق الأمريكي لحظة رسم البطاقة: مفتوح (9:30 حتى 4:00، أو 1:00 في أيام الإغلاق المبكر)
// وكم باقي حتى الإغلاق أو حتى افتتاح يوم التداول القادم (مع تخطي العطل والسبت والأحد)
export function marketClock(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "";
  const today = `${get("year")}-${get("month")}-${get("day")}`;
  const minutes = Number(get("hour")) * 60 + Number(get("minute"));
  const todayInfo = shiftDay(today, 0);
  const tradingToday = isTradingDay(today, todayInfo.weekday);
  const closeAt = NYSE_EARLY_CLOSE.has(today) ? 780 : 960;
  const open = tradingToday && minutes >= 570 && minutes < closeAt;

  let left: number;
  if (open) {
    left = closeAt - minutes;
  } else {
    let daysAhead = tradingToday && minutes < 570 ? 0 : 1;
    for (let guard = 0; guard < 14; guard++) {
      const next = shiftDay(today, daysAhead);
      if (isTradingDay(next.date, next.weekday)) break;
      daysAhead += 1;
    }
    left = daysAhead * 1440 + 570 - minutes;
  }

  const riyadh = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Riyadh",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(now)
    .replace(/\s?[AP]M$/i, "");
  return {
    open,
    countdown: `${Math.floor(left / 60)}h ${left % 60}m`,
    clock: riyadh,
  };
}

// قيم افتراضية من بيانات الصفقة؛ كل قيمة تقدر المشرفة تعدّلها قبل الحفظ
export function contractCardDefaults(input: {
  symbol?: string;
  companyName?: string;
  optionType?: string;
  strike?: unknown;
  expiry?: string;
  entry?: unknown;
  entryZone?: string;
}): ContractCardData {
  const zone = String(input.entryZone || "")
    .split(/[-–—]|إلى|الى|to/i)
    .map(num)
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);

  let last = num(input.entry);
  if (!(last > 0) && zone.length) last = zone.length > 1 ? (zone[0] + zone[1]) / 2 : zone[0];
  if (!(last > 0)) last = 1;
  last = round2(last);

  let bid = zone.length > 1 ? zone[0] : round2(last * 0.95);
  let ask = zone.length > 1 ? zone[zone.length - 1] : round2(last * 1.05);
  if (bid >= ask) {
    bid = round2(last * 0.95);
    ask = round2(last * 1.05);
  }
  if (ask - bid < 0.01) ask = round2(bid + 0.01);

  const clock = marketClock();

  return {
    symbol: String(input.symbol || "").trim().toUpperCase(),
    companyName: String(input.companyName || "").trim().toUpperCase(),
    optionType: String(input.optionType || "").toLowerCase().includes("put") ? "put" : "call",
    strike: num(input.strike),
    expiry: String(input.expiry || ""),
    last,
    change: round2(-last * 0.045),
    bid: round2(bid),
    ask: round2(ask),
    bidSize: 133,
    askSize: 2128,
    lastSize: 5,
    clock: clock.clock,
    battery: 80,
    marketOpen: clock.open,
    countdown: clock.countdown,
  };
}

// قراءة بيانات البطاقة من نموذج (JSON) مع حدود منطقية حتى لا يُرسم شيء غريب
export function parseContractCardData(raw: unknown): ContractCardData | null {
  let value: Record<string, unknown>;
  try {
    value = typeof raw === "string" ? JSON.parse(raw) : (raw as Record<string, unknown>);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;

  const text = (key: string, max: number) =>
    String(value[key] ?? "")
      .replace(/[\u0000-\u001f]/g, "")
      .trim()
      .slice(0, max);
  const n = (key: string, fallback: number) => {
    const v = num(value[key]);
    return Number.isFinite(v) && Math.abs(v) < 1e7 ? v : fallback;
  };

  const symbol = text("symbol", 12).toUpperCase();
  if (!symbol) return null;

  return {
    symbol,
    companyName: text("companyName", 40).toUpperCase(),
    optionType: text("optionType", 8).toLowerCase() === "put" ? "put" : "call",
    strike: n("strike", NaN),
    expiry: /^\d{4}-\d{2}-\d{2}$/.test(text("expiry", 10)) ? text("expiry", 10) : "",
    last: n("last", 0),
    change: n("change", 0),
    bid: n("bid", 0),
    ask: n("ask", 0),
    bidSize: Math.max(0, Math.round(n("bidSize", 0))),
    askSize: Math.max(0, Math.round(n("askSize", 0))),
    lastSize: Math.max(0, Math.round(n("lastSize", 0))),
    clock: text("clock", 5).replace(/[^\d:]/g, "") || "9:30",
    battery: Math.min(100, Math.max(1, Math.round(n("battery", 80)))),
    marketOpen: value.marketOpen !== false && value.marketOpen !== "false",
    countdown: text("countdown", 12).replace(/[^\dhm ]/g, ""),
  };
}

function price(value: number) {
  return Number.isFinite(value) ? value.toFixed(2) : "--";
}

function signed(value: number, suffix = "") {
  if (!Number.isFinite(value)) return "--";
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${Math.abs(value).toFixed(2)}${suffix}`;
}

function text(
  ctx: Ctx,
  value: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = "left",
  weight = 500,
  rtl = false,
  maxWidth?: number
) {
  ctx.font = `${weight} ${size}px ${rtl || /[\u0600-\u06FF]/.test(value) ? ARABIC : LATIN}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.direction = rtl ? "rtl" : "ltr";
  if (maxWidth) ctx.fillText(value, x, y, maxWidth);
  else ctx.fillText(value, x, y);
  return Math.min(ctx.measureText(value).width, maxWidth || Infinity);
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function statusBar(ctx: Ctx, data: ContractCardData) {
  // الساعة
  text(ctx, arabicDigits(data.clock), 1333, 126, 66, C.white, "right", 600);

  // البطارية (مقلوبة مثل واجهة الجوال العربية)
  const bx = 128;
  const by = 76;
  const bw = 94;
  const bh = 50;
  ctx.fillStyle = "#7E7E84";
  roundRect(ctx, bx, by, bw, bh, 17);
  ctx.fill();
  const level = Math.max(0.12, Math.min(1, data.battery / 100));
  ctx.save();
  roundRect(ctx, bx, by, bw, bh, 17);
  ctx.clip();
  ctx.fillStyle = "#F2F2F2";
  ctx.fillRect(bx + bw - bw * level, by, bw * level, bh);
  ctx.restore();
  ctx.fillStyle = "#7E7E84";
  roundRect(ctx, bx - 11, by + 17, 7, 16, 3);
  ctx.fill();
  text(ctx, arabicDigits(String(data.battery)), bx + bw / 2, by + 39, 38, "#111111", "center", 600);

  // الواي فاي
  ctx.save();
  ctx.strokeStyle = C.white;
  ctx.lineCap = "round";
  const wx = 284;
  const wy = 122;
  for (const [r, w] of [
    [44, 9],
    [28, 9],
  ] as const) {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(wx, wy, r, Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();
  }
  ctx.fillStyle = C.white;
  ctx.beginPath();
  ctx.moveTo(wx, wy + 2);
  ctx.lineTo(wx - 10, wy - 9);
  ctx.arc(wx, wy, 14, Math.PI * 1.25, Math.PI * 1.75);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // إشارة الشبكة
  const bars = [
    { x: 347, h: 46, on: false },
    { x: 368, h: 40, on: false },
    { x: 389, h: 28, on: true },
    { x: 410, h: 18, on: true },
  ];
  for (const bar of bars) {
    ctx.fillStyle = bar.on ? "#F2F2F2" : "#5A5C63";
    roundRect(ctx, bar.x, 124 - bar.h, 14, bar.h, 6);
    ctx.fill();
  }
}

function headerIcons(ctx: Ctx) {
  // زر النقاط
  ctx.fillStyle = C.white;
  ctx.beginPath();
  ctx.arc(111, 265, 41, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.bg;
  for (const dx of [-17, 0, 17]) {
    ctx.beginPath();
    ctx.arc(111 + dx, 265, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // الجرس
  ctx.fillStyle = C.white;
  ctx.beginPath();
  ctx.moveTo(207, 292);
  ctx.quadraticCurveTo(219, 280, 219, 258);
  ctx.quadraticCurveTo(219, 228, 244, 225);
  ctx.quadraticCurveTo(269, 228, 269, 258);
  ctx.quadraticCurveTo(269, 280, 282, 292);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(244, 222, 7, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, 205, 290, 78, 9, 4);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(244, 302, 10, 0, Math.PI);
  ctx.fill();

  // البحث
  ctx.strokeStyle = C.white;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(364, 257, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(386, 280);
  ctx.lineTo(405, 299);
  ctx.stroke();

  // سهم الرجوع
  ctx.lineWidth = 8;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(1484, 233);
  ctx.lineTo(1517, 265);
  ctx.lineTo(1484, 297);
  ctx.stroke();
}

function footer(ctx: Ctx, data: ContractCardData) {
  text(ctx, data.marketOpen ? "السوق مفتوح" : "السوق مغلق", 1503, 690, 56, C.white, "right", 600, true);
  if (data.countdown) {
    const w = text(ctx, data.marketOpen ? "حتى الإغلاق" : "حتى الافتتاح", 1503, 756, 50, C.lilac, "right", 500, true);
    text(ctx, data.countdown, 1503 - w - 14, 756, 50, C.lilac, "right");
  }

  const iy = 822;
  // علامة الاستفهام
  ctx.fillStyle = C.soft;
  ctx.beginPath();
  ctx.arc(1279, iy, 24, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, "?", 1279, iy + 12, 34, C.bg, "center", 600);

  ctx.fillStyle = "#8E8EA8";
  ctx.fillRect(1341, iy - 27, 4, 54);

  // الساعة
  ctx.fillStyle = "#C9D7F2";
  roundRect(ctx, 1384, iy - 25, 50, 50, 7);
  ctx.fill();
  ctx.fillStyle = "#1D4E9E";
  ctx.beginPath();
  ctx.arc(1409, iy, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#F2F2F2";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(1409, iy - 11);
  ctx.lineTo(1409, iy);
  ctx.lineTo(1418, iy + 6);
  ctx.stroke();
  ctx.strokeStyle = "#E3343C";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(1409, iy);
  ctx.lineTo(1400, iy + 8);
  ctx.stroke();

  // علم أمريكا
  const fx = 1452;
  const fy = iy - 25;
  const fw = 51;
  const fh = 50;
  ctx.save();
  roundRect(ctx, fx, fy, fw, fh, 5);
  ctx.clip();
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#D7232E" : "#FFFFFF";
    ctx.fillRect(fx, fy + (fh / 7) * i, fw, fh / 7 + 0.5);
  }
  ctx.fillStyle = "#2B3C8F";
  ctx.fillRect(fx, fy, fw * 0.46, fh * 0.55);
  ctx.fillStyle = "#FFFFFF";
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      ctx.beginPath();
      ctx.arc(fx + 5 + c * 7, fy + 5 + r * 8, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// زر «خيار / الأساسي» أسفل البطاقة، و«خيار» هو المحدد
function modeToggle(ctx: Ctx) {
  const x = 985;
  const y = 875;
  const w = 518;
  const h = 86;
  ctx.fillStyle = "#1A1C25";
  roundRect(ctx, x, y, w, h, 32);
  ctx.fill();
  ctx.strokeStyle = "#2A2D3A";
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 32);
  ctx.stroke();

  ctx.fillStyle = "#F1F0F8";
  roundRect(ctx, x + w / 2 + 2, y + 8, w / 2 - 10, h - 16, 26);
  ctx.fill();

  text(ctx, "خيار", x + w * 0.75, y + 58, 46, "#15161C", "center", 600, true);
  text(ctx, "الأساسي", x + w * 0.25, y + 58, 46, C.lilac, "center", 600, true);
}

export function drawContractCard(canvas: HTMLCanvasElement, data: ContractCardData) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, CONTRACT_CARD_W, CONTRACT_CARD_H);
  ctx.textBaseline = "alphabetic";

  statusBar(ctx, data);
  headerIcons(ctx);

  // العنوان: تاريخ الانتهاء والاسترايك والنوع ثم الرمز
  const symbolWidth = text(ctx, data.symbol, 1350, 256, 82, C.white, "right", 700);
  text(ctx, contractTitle(data), 1350 - symbolWidth - 18, 256, 48, C.white, "right", 500, false, 860 - symbolWidth);
  if (data.companyName) {
    text(ctx, data.companyName, 1350, 330, 54, C.lilac, "right", 500, false, 900);
  }

  // السعر الأخير والتغير
  const lastWidth = text(ctx, price(data.last), 1503, 505, 128, C.white, "right", 700);
  const usdRight = Math.min(1240, 1503 - lastWidth - 56);
  const usdWidth = text(ctx, `${data.lastSize} x USD`, usdRight, 505, 46, C.soft, "right");
  text(ctx, "A", usdRight - usdWidth * 0.62, 420, 34, C.soft, "center");

  const changeColor = data.change > 0 ? C.green : data.change < 0 ? C.red : C.soft;
  const prev = data.last - data.change;
  const pct = prev > 0 ? (data.change / prev) * 100 : 0;
  const changeWidth = text(ctx, signed(data.change), 1503, 590, 64, changeColor, "right", 600);
  text(ctx, signed(pct, "%"), 1503 - changeWidth - 38, 590, 64, changeColor, "right", 600);

  // العرض والطلب
  text(ctx, "ACIXNBQZWTMHEJPDUSGV", 70, 428, 34, C.soft);
  text(ctx, price(data.ask), 70, 506, 66, C.red, "left", 600);
  text(ctx, `x ${data.askSize.toLocaleString("en-US")}`, 300, 506, 56, C.red);
  text(ctx, "عرض", 700, 506, 62, C.red, "right", 600, true);

  text(ctx, price(data.bid), 70, 584, 66, C.blue, "left", 600);
  text(ctx, `x ${data.bidSize.toLocaleString("en-US")}`, 300, 584, 56, C.blue);
  text(ctx, "طلب", 700, 584, 62, C.blue, "right", 600, true);

  text(ctx, "ACIXNBQZTMEJPDUSG", 70, 634, 34, C.soft);

  const spread = data.ask - data.bid;
  const spreadPct = data.ask > 0 ? (spread / data.ask) * 100 : 0;
  const spreadLabelWidth = text(ctx, "فرق السعر", 700, 705, 50, C.soft, "right", 500, true);
  text(ctx, `${price(spread)} (${spreadPct.toFixed(3)}%)`, 70, 705, 48, C.softer, "left", 500, false, 700 - spreadLabelWidth - 28 - 70);

  footer(ctx, data);
  modeToggle(ctx);
}
