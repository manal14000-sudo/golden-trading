import { createClient as createAdminClient } from "@supabase/supabase-js";

// القبول التلقائي للعضويات خلال فترة تحددها المدربة (مثل أيام التسجيل التجريبي).
// يُحفظ تاريخ النهاية في app_settings تحت هذا المفتاح. القيمة الفارغة = متوقف.
export const AUTO_APPROVE_SETTING_KEY = "auto_approve_until";

export function isAutoApproveActive(
  until: string | null | undefined,
  now: Date = new Date()
) {
  if (!until) return false;
  const end = new Date(until).getTime();
  return Number.isFinite(end) && end > now.getTime();
}

// نهاية اليوم المختار بتوقيت الرياض
export function endOfRiyadhDay(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T23:59:59+03:00` : null;
}

export function riyadhToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
  }).format(new Date());
}

export function formatAutoApproveUntil(until: string) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
    timeZone: "Asia/Riyadh",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(until));
}

function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createAdminClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * يُستدعى بعد إنشاء حساب جديد. إذا كان القبول التلقائي مفعّلًا،
 * تُقبل عضوية الحساب الجديد فورًا. أي خطأ لا يوقف التسجيل.
 */
export async function autoApproveNewMember(userId: string): Promise<boolean> {
  try {
    const db = adminDb();
    if (!db || !userId) return false;

    const { data: setting } = await db
      .from("app_settings")
      .select("setting_value")
      .eq("setting_key", AUTO_APPROVE_SETTING_KEY)
      .maybeSingle();

    const until = setting?.setting_value ? String(setting.setting_value) : null;

    if (!isAutoApproveActive(until)) return false;

    // الملف الشخصي يُنشأ تلقائيًا عند التسجيل؛ نعطيه لحظات إن تأخر
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error } = await db
        .from("profiles")
        .update({
          membership_status: "approved",
          subscription_status: "active",
          subscription_start_date: riyadhToday(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", userId)
        .eq("role", "trainee")
        .eq("membership_status", "pending")
        .select("id");

      if (error) {
        console.error("AUTO APPROVE ERROR:", error.message);
        return false;
      }

      if (data && data.length > 0) return true;

      await new Promise((resolve) => setTimeout(resolve, 400));
    }

    return false;
  } catch (error) {
    console.error("AUTO APPROVE ERROR:", error);
    return false;
  }
}
