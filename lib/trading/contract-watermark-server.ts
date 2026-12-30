import "server-only";

// شعار التداول الذهبي في منتصف صورة عقد الأوبشن (علامة مائية).
// تُطبَّق مرة واحدة عند حفظ الصفقة، فتظهر الصورة نفسها في المنصة وفي التليجرام.
import { createCanvas, loadImage, type Image } from "@napi-rs/canvas";
import { TIGER_LOGO_PNG_BASE64 } from "@/lib/ui/server-card-assets";

/** لاحقة اسم الملف التي تعني أن الصورة عليها الشعار مسبقًا */
export const WATERMARK_SUFFIX = "-wm.png";

let tigerPromise: Promise<Image> | null = null;
function tiger() {
  tigerPromise ||= loadImage(Buffer.from(TIGER_LOGO_PNG_BASE64, "base64"));
  return tigerPromise;
}

/** يرجع صورة PNG عليها الشعار في المنتصف، أو null عند الفشل */
export async function watermarkContractImage(source: Buffer): Promise<Buffer | null> {
  try {
    const [img, logo] = await Promise.all([loadImage(source), tiger()]);
    const w = img.width;
    const h = img.height;
    if (!w || !h) return null;

    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, w, h);

    // دائرة الشعار: ربع أصغر بعد تقريبًا، بشفافية تُبقي بيانات العقد مقروءة
    const size = Math.round(Math.max(90, Math.min(w, h) * 0.34));
    const cx = w / 2;
    const cy = h / 2;
    const r = size / 2;

    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(logo, cx - r, cy - r, size, size);
    ctx.restore();

    // حلقة ذهبية رفيعة حول الشعار
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = "#d8aa19";
    ctx.lineWidth = Math.max(2, size * 0.02);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    return canvas.toBuffer("image/png");
  } catch (error) {
    console.error("CONTRACT WATERMARK ERROR:", error);
    return null;
  }
}

type StorageClient = {
  storage: {
    from: (bucket: string) => {
      download: (path: string) => Promise<{ data: Blob | null; error: unknown }>;
      upload: (
        path: string,
        body: Buffer,
        options: { contentType: string; cacheControl: string; upsert: boolean }
      ) => Promise<{ error: unknown }>;
      remove: (paths: string[]) => Promise<{ error: unknown }>;
    };
  };
};

/**
 * يضع الشعار على صورة عقد مرفوعة في trade-charts ويرجع مسار النسخة الجديدة.
 * إذا كانت عليها الشعار مسبقًا أو فشل شيء، يرجع المسار نفسه بدون تغيير.
 */
export async function ensureWatermarkedContract(
  supabase: unknown,
  path: string | null
): Promise<string | null> {
  if (!path || path.endsWith(WATERMARK_SUFFIX)) return path;
  try {
    const bucket = (supabase as StorageClient).storage.from("trade-charts");
    const { data, error } = await bucket.download(path);
    if (error || !data) return path;
    const marked = await watermarkContractImage(Buffer.from(await data.arrayBuffer()));
    if (!marked) return path;
    const newPath = path.replace(/\.[a-z0-9]+$/i, "") + WATERMARK_SUFFIX;
    const { error: upErr } = await bucket.upload(newPath, marked, {
      contentType: "image/png",
      cacheControl: "3600",
      upsert: true,
    });
    if (upErr) {
      console.error("CONTRACT WATERMARK UPLOAD ERROR:", upErr);
      return path;
    }
    await bucket.remove([path]);
    return newPath;
  } catch (error) {
    console.error("CONTRACT WATERMARK ERROR:", error);
    return path;
  }
}
