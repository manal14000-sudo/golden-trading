// عضويات المنصة: الأسعار الأساسية والمزايا ومقارنة العضويات
// سعر العرض يُقرأ من «إعدادات العضويات» (جدول membership_plans) إن توفر، وإلا الافتراضي هنا.

export type PlanKey = "silver" | "gold" | "diamond";

export type PlanInfo = {
  key: PlanKey;
  icon: string;
  name: string;
  fullName: string;
  scope: string;
  basePrice: number;
  offerPrice: number;
  durationDays: number;
  badge?: string;
};

export const DEFAULT_PLANS: PlanInfo[] = [
  { key: "silver", icon: "🥈", name: "الفضية", fullName: "العضوية الفضية", scope: "الأسهم", basePrice: 500, offerPrice: 300, durationDays: 30 },
  { key: "gold", icon: "👑", name: "الذهبية", fullName: "العضوية الذهبية", scope: "الأوبشن", basePrice: 1000, offerPrice: 500, durationDays: 30 },
  {
    key: "diamond",
    icon: "💎",
    name: "الماسية",
    fullName: "العضوية الماسية",
    scope: "الأسهم والأوبشن",
    basePrice: 1500,
    offerPrice: 600,
    durationDays: 30,
    badge: "أفضل قيمة",
  },
];

export const PLAN_KEYS: PlanKey[] = ["silver", "gold", "diamond"];

export function isPlanKey(value: unknown): value is PlanKey {
  return value === "silver" || value === "gold" || value === "diamond";
}

type PlanRow = {
  plan_key: string | null;
  price: number | string | null;
  duration_days: number | null;
  is_active: boolean | null;
};

// دمج أسعار الإعدادات مع البيانات الافتراضية
export function mergePlans(rows: PlanRow[] | null | undefined): PlanInfo[] {
  return DEFAULT_PLANS.map((plan) => {
    const row = (rows || []).find((item) => item.plan_key === plan.key);
    const price = Number(row?.price);
    const days = Number(row?.duration_days);
    return {
      ...plan,
      offerPrice: Number.isFinite(price) && price > 0 ? price : plan.offerPrice,
      durationDays: Number.isInteger(days) && days > 0 ? days : plan.durationDays,
    };
  });
}

export function planDiscount(plan: PlanInfo) {
  if (!(plan.basePrice > 0) || plan.offerPrice >= plan.basePrice) return 0;
  return Math.round((1 - plan.offerPrice / plan.basePrice) * 100);
}

export const USD_RATE = 3.75;

export function riyalText(value: number) {
  return `${value.toLocaleString("en-US")} ريال`;
}

export function usdText(value: number) {
  const amount = value / USD_RATE;
  const text = Number.isInteger(amount)
    ? amount.toLocaleString("en-US")
    : amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `$${text}`;
}

export function planLabel(key: string | null | undefined) {
  const plan = DEFAULT_PLANS.find((item) => item.key === key);
  if (plan) return `${plan.icon} ${plan.name}`;
  if (key === "courses") return "📚 دورات فقط";
  return "— غير محددة";
}

// اسم العضوية كما يُعرض: الدائمة 🏆 (تنتهي 2099 فما بعد)، والتجريبية 🎁
export function memberLabel(
  key: string | null | undefined,
  endDate?: string | null,
  trial?: boolean | null
) {
  if (endDate && new Date(endDate).getUTCFullYear() >= 2099) return "🏆 عضوية دائمة";
  const base = planLabel(key);
  return trial ? `🎁 تجريبية — ${base}` : base;
}

export type FeatureCell = boolean | string;

export const PLAN_FEATURES: { label: string; values: [FeatureCell, FeatureCell, FeatureCell] }[] = [
  { label: "قسم الأسهم", values: [true, false, true] },
  { label: "قسم الأوبشن", values: [false, true, true] },
  { label: "تنبيهات صفقات الأسهم", values: [true, false, true] },
  { label: "تنبيهات صفقات الأوبشن", values: [false, true, true] },
  { label: "التحديثات والتحليلات الفنية", values: [true, true, true] },
  { label: "قائمة مراقبة الأسهم", values: [true, false, true] },
  { label: "قائمة مراقبة الأوبشن", values: [false, true, true] },
  { label: "مناطق الدعم والمقاومة", values: [true, true, true] },
  { label: "الإضاءات التعليمية والفنية", values: [true, true, true] },
  { label: "اللقاءات المباشرة العامة", values: [true, true, true] },
  { label: "المجلة الإلكترونية", values: [true, true, true] },
  { label: "قائمة النخبة", values: [true, true, true] },
  { label: "فلتر شرعية الأسهم", values: [true, true, true] },
  { label: "الأدوات والحاسبات المالية", values: [true, true, true] },
  { label: "المفضلة", values: ["الأسهم", "الأوبشن", "الكل"] },
  { label: "أرشيف الصفقات", values: ["الأسهم", "الأوبشن", "الكل"] },
  { label: "قناة التليجرام للأسهم", values: [true, false, true] },
  { label: "قناة التليجرام للأوبشن", values: [false, true, true] },
  { label: "الدورات التدريبية في الأكاديمية", values: ["شراء مستقل", "شراء مستقل", "شراء مستقل"] },
];

// مفاتيح إعدادات الاشتراك في app_settings
export const SUBSCRIPTION_SETTING_KEYS = {
  whatsapp: "subscription_whatsapp",
  bank: "subscription_bank_details",
  paymentQr: "subscription_payment_qr",
  enforce: "membership_access_enforced",
} as const;
