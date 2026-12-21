// بطاقة نتيجة العقد اللحظي الرابح (تُرسل للتليجرام عند الخروج بربح فقط)

import {
  CARD_FONT,
  CARD_W,
  box,
  contractDisplayName,
  drawBackground,
  drawFooter,
  drawLogoTile,
  formatSar,
  formatUsd,
  riyadhNow,
  text,
} from "@/lib/ui/card-canvas";

export type CloseCardData = {
  symbol: string;
  arabicName: string;
  optionType: "call" | "put";
  strike: string;
  expiration: string;
  entry: number;
  exit: number;
  contracts: number;
  // 1 = الأسعار بقيمة العقد كاملة (العقد اللحظي)، 100 = الأسعار بسعر السهم في العقد
  multiplier?: number;
  // "stock" = بطاقة صفقة سهم: سعر السهم وعدد الأسهم بدل بيانات العقد
  assetType?: "option" | "stock";
  // نوع الصفقة: scalp / weekly / swing / investment
  tradingStyle?: string | null;
};

const STYLE_LABELS: Record<string, string> = {
  scalp: "⚡ مضاربة لحظية",
  weekly: "📅 مضاربة أسبوعية",
  swing: "🗓️ مضاربة شهرية",
  investment: "💼 استثمار",
};

export const CLOSE_CARD_HEIGHT = 1250;

function expiryDisplay(value: string) {
  const m = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "—";
}

function strikeDisplay(value: string) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? String(Number(n.toFixed(2))) : "—";
}

export function closeCardProfit(data: CloseCardData) {
  const multiplier = data.multiplier && data.multiplier > 0 ? data.multiplier : 1;
  const perContract = (data.exit - data.entry) * multiplier;
  const total = perContract * data.contracts;
  const pct = data.entry > 0 ? Math.round(((data.exit - data.entry) / data.entry) * 1000) / 10 : 0;
  return { perContract, total, pct };
}

export function drawCloseCard(
  canvas: HTMLCanvasElement,
  data: CloseCardData,
  logo: HTMLImageElement | null,
  tiger: HTMLImageElement | null
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const H = CLOSE_CARD_HEIGHT;
  if (canvas.width !== CARD_W) canvas.width = CARD_W;
  if (canvas.height !== H) canvas.height = H;

  const symbol = data.symbol || "—";
  const isPut = data.optionType === "put";
  const { total, pct } = closeCardProfit(data);

  drawBackground(ctx, H);

  // الرأس
  drawLogoTile(ctx, 894, 68, 130, logo, symbol);
  text(ctx, symbol, 870, 150, symbol.length > 5 ? 64 : 84, "#ffffff", "right", "900", "ltr");
  if (data.arabicName) text(ctx, data.arabicName, 870, 192, 30, "#d8cfb4");

  box(ctx, 56, 56, 260, 100, 50, "rgba(62,224,143,.16)", "#3ee08f");
  text(ctx, "✅ تم الإغلاق", 186, 122, 38, "#7ff0b5", "center", "900");
  const styleLabel = STYLE_LABELS[String(data.tradingStyle || "scalp")] || STYLE_LABELS.scalp;
  text(ctx, styleLabel, 316, 196, 26, "#f4d35e", "right", "900");
  const styleWidth = ctx.measureText(styleLabel).width;
  const isStock = data.assetType === "stock";
  if (isStock) {
    text(ctx, "سهم", 316 - styleWidth - 16, 196, 26, "#93c5fd", "right", "900");
  } else {
    text(ctx, isPut ? "PUT" : "CALL", 316 - styleWidth - 16, 196, 26, isPut ? "#ff8a8e" : "#7ff0b5", "right", "900", "ltr");
  }

  // الاسترايك والانتهاء وعدد العقود (أو بيانات السهم)
  const infoY = 236;
  const infoW = (968 - 2 * 19) / 3;
  const cells: Array<[string, string]> = isStock
    ? [
        ["نوع الصفقة", "سهم"],
        ["عدد الأسهم", String(data.contracts)],
        ["العائد", `+${pct}%`],
      ]
    : [
        ["الاسترايك", strikeDisplay(data.strike)],
        ["انتهاء العقد", expiryDisplay(data.expiration)],
        ["عدد العقود", String(data.contracts)],
      ];
  cells.forEach(([label, value], i) => {
    const x = 1024 - infoW - i * (infoW + 19);
    box(ctx, x, infoY, infoW, 142, 22, "rgba(255,255,255,.03)", "rgba(244,211,94,.22)");
    text(ctx, label, x + infoW - 30, infoY + 46, 26, "#d8cfb4");
    text(ctx, value, x + infoW - 30, infoY + 106, 40, "#ffffff", "right", "900", /[A-Za-z0-9]/.test(value) ? "ltr" : "rtl");
  });

  // اسم العقد
  const contract = isStock ? "" : contractDisplayName(symbol, data.expiration, data.strike, data.optionType);
  box(ctx, 56, 400, 968, 142, 22, "rgba(124,196,255,.06)", "rgba(124,196,255,.45)");
  text(ctx, isStock ? "🔎 السهم" : "🔎 العقد", 994, 444, 26, "#bcdcff");
  text(ctx, contract || symbol, 994, 510, 48, "#ffffff", "right", "bold", "ltr");

  // الدخول والإغلاق
  const halfW = (968 - 19) / 2;
  const prices: Array<[string, number, string]> = [
    ["سعر الدخول", data.entry, "#ffffff"],
    ["سعر الإغلاق", data.exit, "#7ff0b5"],
  ];
  const perShare = (data.multiplier || 1) > 1;
  const stockPrices = isStock;
  prices.forEach(([label, value, color], i) => {
    const x = 1024 - halfW - i * (halfW + 19);
    const contractValue = value * (data.multiplier || 1);
    box(ctx, x, 566, halfW, 170, 22, "rgba(255,255,255,.03)", "rgba(244,211,94,.22)");
    text(ctx, label, x + halfW - 30, 616, 28, "#d8cfb4");
    text(
      ctx,
      perShare || stockPrices ? `$${value.toFixed(2)}` : formatUsd(value),
      x + halfW - 30,
      680,
      52,
      color,
      "right",
      "900",
      "ltr"
    );
    // للأسعار بسعر السهم: قيمة العقد (×100) وما يعادلها بالريال، تُرسم أجزاءً حتى لا يختلط الاتجاه
    if (perShare) {
      let cx = x + halfW - 30;
      text(ctx, "العقد ", cx, 718, 24, "#bfb69c", "right", "normal");
      cx -= ctx.measureText("العقد ").width;
      text(ctx, formatUsd(contractValue), cx, 718, 24, "#ece6d4", "right", "bold", "ltr");
      cx -= ctx.measureText(formatUsd(contractValue)).width;
      text(ctx, ` ≈ ${formatSar(contractValue)}`, cx, 718, 24, "#bfb69c", "right", "normal");
    } else if (stockPrices) {
      text(ctx, `≈ ${formatSar(value)} للسهم`, x + halfW - 30, 718, 24, "#bfb69c", "right", "normal");
    } else {
      text(ctx, `≈ ${formatSar(contractValue)} للعقد`, x + halfW - 30, 718, 24, "#bfb69c", "right", "normal");
    }
  });

  // الربح الإجمالي
  box(ctx, 56, 760, 968, 270, 26, "rgba(62,224,143,.08)", "rgba(62,224,143,.55)");
  text(
    ctx,
    isStock
      ? data.contracts > 1
        ? `💰 الربح الإجمالي لـ ${data.contracts} سهم`
        : "💰 الربح للسهم"
      : data.contracts > 1
        ? `💰 الربح الإجمالي لـ ${data.contracts} عقود`
        : "💰 الربح",
    994,
    816,
    32,
    "#e6f7ee",
    "right",
    "900"
  );
  const green = ctx.createLinearGradient(0, 840, 0, 940);
  green.addColorStop(0, "#b6ffd8");
  green.addColorStop(1, "#2fd07f");
  ctx.font = "900 110px Tahoma, Arial, sans-serif";
  ctx.fillStyle = green;
  ctx.textAlign = "center";
  ctx.direction = "ltr";
  ctx.fillText(`+${formatUsd(total)}`, CARD_W / 2, 935);
  text(ctx, `≈ ${formatSar(total)}`, CARD_W / 2, 995, 46, "#f4d35e", "center", "900");
  // نسبة العائد: أكبر وأوضح داخل شارة خضراء
  const pctText = `+${pct}%`;
  ctx.font = `900 58px ${CARD_FONT}`;
  ctx.direction = "ltr";
  const pctW = ctx.measureText(pctText).width;
  box(ctx, 80, 772, pctW + 48, 72, 36, "rgba(62,224,143,.18)", "#3ee08f");
  text(ctx, pctText, 104, 828, 58, "#7ff0b5", "left", "900", "ltr");

  const { date, time } = riyadhNow();
  text(ctx, `🗓️ ${date}    🕒 ${time}`, CARD_W / 2, 1074, 26, "#bfb69c", "center");

  drawFooter(ctx, H, tiger);
}
