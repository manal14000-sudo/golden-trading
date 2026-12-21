// رسم بطاقة صورة العقد في الخادم بنفس خطوط بطاقات التليجرام، ورفعها مع الصفقة.

import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import {
  CONTRACT_CARD_H,
  CONTRACT_CARD_W,
  drawContractCard,
  marketClock,
  type ContractCardData,
} from "@/lib/ui/contract-card";
import { SERVER_CARD_FONTS } from "@/lib/ui/server-card-assets";
import { CONTRACT_CARD_FONTS } from "@/lib/ui/contract-card-fonts";

let fontsReady = false;

function ensureFonts() {
  if (fontsReady) return;
  for (const font of [...SERVER_CARD_FONTS, ...CONTRACT_CARD_FONTS]) {
    GlobalFonts.register(Buffer.from(font.data, "base64"), font.family);
  }
  fontsReady = true;
}

// وقت الجوال وحالة السوق تؤخذ من لحظة الرسم، حتى تطابق وقت نشر الصفقة
export function withCurrentClock(data: ContractCardData): ContractCardData {
  const clock = marketClock();
  return { ...data, clock: clock.clock, marketOpen: clock.open, countdown: clock.countdown };
}

export function renderContractCardPng(data: ContractCardData): Buffer | null {
  try {
    ensureFonts();
    const canvas = createCanvas(CONTRACT_CARD_W, CONTRACT_CARD_H);
    const target = {
      width: CONTRACT_CARD_W,
      height: CONTRACT_CARD_H,
      getContext: () => canvas.getContext("2d"),
    };
    drawContractCard(target as unknown as HTMLCanvasElement, data);
    return canvas.toBuffer("image/png");
  } catch (error) {
    console.error("CONTRACT CARD RENDER ERROR:", error);
    return null;
  }
}
