// شعار الشركة بالرمز، مقصوص الحواف الفارغة ليظهر واضحًا وكبيرًا داخل المربعات الصغيرة.
// المصدر: صور الشعارات العامة بالرمز، ويُخزَّن الناتج مؤقتًا في الشبكة أسبوعًا.
import { createCanvas, loadImage } from "@napi-rs/canvas";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await params;
  const sym = String(symbol || "").toUpperCase().replace(/\.PNG$/, "");
  if (!/^[A-Z][A-Z.\-]{0,6}$/.test(sym)) return new Response("bad symbol", { status: 400 });

  try {
    const res = await fetch(`https://financialmodelingprep.com/image-stock/${sym.replace(".", "-")}.png`, { cache: "force-cache" });
    if (!res.ok) return new Response("not found", { status: 404 });
    const img = await loadImage(Buffer.from(await res.arrayBuffer()));
    const w = img.width;
    const h = img.height;
    if (!w || !h) return new Response("not found", { status: 404 });

    const src = createCanvas(w, h);
    const ctx = src.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;

    // خلفية الصورة: شفافة أو بيضاء معتمة (نعرفها من الزوايا الأربع)
    const corner = (x: number, y: number) => {
      const i = (y * w + x) * 4;
      return { a: data[i + 3], white: data[i] > 240 && data[i + 1] > 240 && data[i + 2] > 240 };
    };
    const corners = [corner(0, 0), corner(w - 1, 0), corner(0, h - 1), corner(w - 1, h - 1)];
    const whiteBg = corners.every((c) => c.a > 250 && c.white);
    const transparentBg = corners.every((c) => c.a <= 24);
    const isBg = (i: number) =>
      data[i + 3] <= 24 || (whiteBg && data[i] > 240 && data[i + 1] > 240 && data[i + 2] > 240);

    // حدود الشعار بعد استبعاد الخلفية
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!isBg((y * w + x) * 4)) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return new Response("empty", { status: 404 });

    const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.04);
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(w - 1, maxX + pad);
    maxY = Math.min(h - 1, maxY + pad);
    const cw = maxX - minX + 1;
    const ch = maxY - minY + 1;

    // الشعارات البيضاء لا تظهر على الخلفية الفاتحة: نلوّنها بلون داكن مع الإبقاء على شكلها
    let lumSum = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 24) {
        lumSum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        count++;
      }
    }
    if (transparentBg && count && lumSum / count > 215) {
      const img2 = ctx.getImageData(0, 0, w, h);
      const d = img2.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 0) {
          d[i] = 30;
          d[i + 1] = 41;
          d[i + 2] = 59;
        }
      }
      ctx.putImageData(img2, 0, 0);
    }

    const out = createCanvas(cw, ch);
    out.getContext("2d").drawImage(src, minX, minY, cw, ch, 0, 0, cw, ch);
    const png = await out.encode("png");

    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400",
      },
    });
  } catch {
    return new Response("error", { status: 502 });
  }
}
