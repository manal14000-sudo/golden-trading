// أدوات رسم مشتركة لبطاقات التداول الذهبي (العقد اللحظي، والدعم والمقاومة).

export const CARD_W = 1080;
export const CARD_FONT = "Tahoma, 'Segoe UI', Arial, sans-serif";
const FONT = CARD_FONT;
const W = CARD_W;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function contractDisplayName(
  symbol: string,
  expirationDate?: string | null,
  strikePrice?: number | string | null,
  optionType?: string | null
) {
  const parts = [symbol.toUpperCase()];
  const match = String(expirationDate || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    parts.push(`${MONTHS[Number(match[2]) - 1]} ${match[3]} '${match[1].slice(2)}`);
  }
  const strike = Number(strikePrice);
  if (Number.isFinite(strike) && strike > 0) {
    parts.push(String(Number(strike.toFixed(2))));
  }
  const type = String(optionType || "").toLowerCase();
  if (type.includes("put")) parts.push("Put");
  else if (type.includes("call")) parts.push("Call");
  return parts.length > 1 ? parts.join(" ") : "";
}

export function fmt(value: string) {
  const n = Number(String(value).replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n.toFixed(2) : "";
}

export function riyadhNow() {
  const now = new Date();
  const date = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
    timeZone: "Asia/Riyadh",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
  const time = new Intl.DateTimeFormat("ar-SA-u-nu-latn", {
    timeZone: "Asia/Riyadh",
    hour: "numeric",
    minute: "2-digit",
  }).format(now);
  return { date, time };
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string, stroke: string) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

export function text(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = "right",
  weight = "bold",
  dir: CanvasDirection = "rtl"
) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.direction = dir;
  ctx.fillText(value, x, y);
}

export function wrapLines(ctx: CanvasRenderingContext2D, value: string, maxWidth: number, size: number) {
  ctx.font = `${size}px ${FONT}`;
  ctx.direction = "rtl";
  const words = value.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

export function loadImage(src: string, cors: boolean) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    if (cors) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}


export function drawBackground(ctx: CanvasRenderingContext2D, height: number) {
  ctx.fillStyle = "#07080a";
  ctx.fillRect(0, 0, W, height);
  const glow = ctx.createRadialGradient(W * 0.6, 0, 0, W * 0.6, 0, 700);
  glow.addColorStop(0, "rgba(120,95,20,.35)");
  glow.addColorStop(1, "rgba(7,8,10,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, height);
}

export function drawFooter(ctx: CanvasRenderingContext2D, height: number, tiger: HTMLImageElement | null) {
  const fy = height - 130;
  ctx.strokeStyle = "rgba(244,211,94,.25)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(56, fy);
  ctx.lineTo(1024, fy);
  ctx.stroke();
  if (tiger) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(981, fy + 67, 43, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(tiger, 938, fy + 24, 86, 86);
    ctx.restore();
  }
  const gold = ctx.createLinearGradient(0, fy + 30, 0, fy + 80);
  gold.addColorStop(0, "#ffe9a3");
  gold.addColorStop(1, "#d8aa19");
  ctx.font = `900 36px ${FONT}`;
  ctx.fillStyle = gold;
  ctx.textAlign = "right";
  ctx.direction = "rtl";
  ctx.fillText("التداول الذهبي", 920, fy + 64);
  ctx.font = `800 18px ${FONT}`;
  ctx.fillStyle = "#d8aa19";
  ctx.direction = "ltr";
  ctx.fillText("G O L D E N   T R A D I N G", 920, fy + 96);
  text(ctx, "لأغراض تعليمية وتدريبية", 56, fy + 60, 24, "#cbbf9c", "left", "normal");
  text(ctx, "وليست توصية شراء أو بيع", 56, fy + 96, 24, "#cbbf9c", "left", "normal");
}

export function drawLogoTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  logo: HTMLImageElement | null,
  symbol: string
) {
  roundRect(ctx, x, y, size, size, 28);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  if (logo) {
    ctx.save();
    roundRect(ctx, x, y, size, size, 28);
    ctx.clip();
    const inner = size - 20;
    const s = Math.min(inner / logo.width, inner / logo.height);
    const lw = logo.width * s;
    const lh = logo.height * s;
    ctx.drawImage(logo, x + size / 2 - lw / 2, y + size / 2 - lh / 2, lw, lh);
    ctx.restore();
  } else {
    text(ctx, symbol, x + size / 2, y + size / 2 + 13, symbol.length > 4 ? 26 : 36, "#111", "center", "900", "ltr");
  }
}

export function canvasToJpeg(canvas: HTMLCanvasElement) {
  return new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.88);
    } catch {
      resolve(null);
    }
  });
}

// الريال السعودي مربوط بالدولار: 1 دولار = 3.75 ريال
export const SAR_PER_USD = 3.75;

export function formatUsd(value: number) {
  const rounded = Math.round(Math.abs(value) * 100) / 100;
  return `$${rounded.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function formatSar(usd: number) {
  const sar = Math.round(Math.abs(usd) * SAR_PER_USD);
  return `${sar.toLocaleString("en-US")} ريال`;
}
