// شعارات ثابتة لشركات ما رُفع لها شعار في قائمة النخبة.
// المصدر: ويكيميديا كومنز (Wikimedia Commons). الشعار المرفوع في النخبة يتقدّم عليها دائمًا.
export type StaticCompanyLogo = {
  src: string;
  wide: boolean;
};

export const STATIC_COMPANY_LOGOS: Record<string, StaticCompanyLogo> = {
  SPCX: { src: "/company-logos/SPCX.png", wide: true },
  ANT: { src: "/company-logos/ANT.png", wide: true },
  "BRK.B": { src: "/company-logos/BRK.B.png", wide: true },
  WMT: { src: "/company-logos/WMT.png", wide: false },
  V: { src: "/company-logos/V.png", wide: true },
  JPM: { src: "/company-logos/JPM.png", wide: true },
  XOM: { src: "/company-logos/XOM.png", wide: true },
  JNJ: { src: "/company-logos/JNJ.png", wide: true },
  MA: { src: "/company-logos/MA.svg", wide: false },
};

export function getStaticCompanyLogo(symbol: string | null | undefined) {
  return STATIC_COMPANY_LOGOS[String(symbol || "").trim().toUpperCase()] || null;
}
