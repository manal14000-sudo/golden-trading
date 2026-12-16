// رسم بطاقة ربح العقد اللحظي في الخادم (للإغلاق التلقائي عند تحقق جميع الأهداف).
// نفس تصميم البطاقة في المتصفح، مع إزالة الرموز التعبيرية لأن الخادم لا يملك خطها.

import { createCanvas, GlobalFonts, loadImage, type Image } from "@napi-rs/canvas";
import { CLOSE_CARD_HEIGHT, drawCloseCard, type CloseCardData } from "@/components/quick-close-card";
import { CARD_W } from "@/lib/ui/card-canvas";
import { SERVER_CARD_FONTS, TIGER_LOGO_PNG_BASE64 } from "@/lib/ui/server-card-assets";

let fontsReady = false;

function ensureFonts() {
  if (fontsReady) return;
  for (const font of SERVER_CARD_FONTS) {
    GlobalFonts.register(Buffer.from(font.data, "base64"), font.family);
  }
  fontsReady = true;
}

const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]+ ?/gu;

function stripEmoji(value: string) {
  return value.replace(EMOJI, "");
}

async function imageFrom(source: string | Buffer | null): Promise<Image | null> {
  if (!source) return null;
  try {
    if (typeof source === "string" && source.startsWith("data:")) {
      const base64 = source.slice(source.indexOf(",") + 1);
      return await loadImage(Buffer.from(base64, "base64"));
    }
    return await loadImage(source);
  } catch (error) {
    console.error("CLOSE CARD IMAGE ERROR:", error);
    return null;
  }
}

export async function renderCloseCardJpeg(
  data: CloseCardData,
  logoDataUrl: string | null
): Promise<Buffer | null> {
  try {
    ensureFonts();

    const canvas = createCanvas(CARD_W, CLOSE_CARD_HEIGHT);
    const ctx = canvas.getContext("2d");

    // إزالة الرموز التعبيرية من كل نص قبل رسمه وقياسه
    const fillText = ctx.fillText.bind(ctx);
    const measureText = ctx.measureText.bind(ctx);
    ctx.fillText = ((text: string, x: number, y: number, maxWidth?: number) =>
      maxWidth === undefined
        ? fillText(stripEmoji(text), x, y)
        : fillText(stripEmoji(text), x, y, maxWidth)) as typeof ctx.fillText;
    ctx.measureText = ((text: string) => measureText(stripEmoji(text))) as typeof ctx.measureText;

    const target = {
      width: CARD_W,
      height: CLOSE_CARD_HEIGHT,
      getContext: () => ctx,
    };

    const [logo, tiger] = await Promise.all([
      imageFrom(logoDataUrl),
      imageFrom(Buffer.from(TIGER_LOGO_PNG_BASE64, "base64")),
    ]);

    drawCloseCard(
      target as unknown as HTMLCanvasElement,
      data,
      logo as unknown as HTMLImageElement | null,
      tiger as unknown as HTMLImageElement | null
    );

    return canvas.toBuffer("image/jpeg", 90);
  } catch (error) {
    console.error("CLOSE CARD RENDER ERROR:", error);
    return null;
  }
}
