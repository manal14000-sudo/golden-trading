"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { endOfRiyadhDay, riyadhToday } from "@/lib/membership/auto-approve";
import { DEFAULT_PLANS, SUBSCRIPTION_SETTING_KEYS, isPlanKey } from "@/lib/membership/plans";

async function checkAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (!profile || profile.role !== "admin") {
    throw new Error("ليس لديك صلاحية إدارة الاشتراكات.");
  }
  return supabase;
}

function addDays(date: string, days: number) {
  const base = new Date(`${date}T12:00:00+03:00`);
  base.setUTCDate(base.getUTCDate() + days);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(base);
}

function revalidateAll() {
  revalidatePath("/admin/subscriptions");
  revalidatePath("/admin/members");
  revalidatePath("/dashboard/membership");
  revalidatePath("/dashboard");
}

// تفعيل العضوية المطلوبة: تبدأ اليوم ولمدة الخطة (30 يومًا افتراضيًا)
export async function activateMembership(formData: FormData) {
  const supabase = await checkAdmin();
  const memberId = String(formData.get("member_id") || "");
  const plan = String(formData.get("plan") || "");

  if (!memberId || !isPlanKey(plan)) throw new Error("بيانات التفعيل غير مكتملة.");

  const { data: planRow } = await supabase
    .from("membership_plans")
    .select("duration_days")
    .eq("plan_key", plan)
    .maybeSingle();

  const days =
    Number(planRow?.duration_days) > 0
      ? Number(planRow?.duration_days)
      : DEFAULT_PLANS.find((item) => item.key === plan)?.durationDays || 30;

  const start = riyadhToday();
  const end = addDays(start, days);

  const { error } = await supabase
    .from("profiles")
    .update({
      membership_type: plan,
      membership_status: "approved",
      subscription_start_date: start,
      subscription_end_date: endOfRiyadhDay(end),
      requested_membership: null,
      membership_requested_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", memberId)
    .eq("role", "trainee");

  if (error) throw new Error("تعذر تفعيل العضوية: " + error.message);

  revalidateAll();
}

export async function rejectMembershipRequest(formData: FormData) {
  const supabase = await checkAdmin();
  const memberId = String(formData.get("member_id") || "");
  if (!memberId) throw new Error("معرّف العضو غير موجود.");

  const { error } = await supabase
    .from("profiles")
    .update({
      requested_membership: null,
      membership_requested_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", memberId)
    .eq("role", "trainee");

  if (error) throw new Error("تعذر رفض الطلب: " + error.message);

  revalidateAll();
}

// صورة باركود السداد: ترفعها المدربة من المتصفح إلى brand-assets/logos/
// وهنا نحفظ رابطها فقط (أو نمسحه عند الحذف).
export async function savePaymentQr(url: string) {
  const supabase = await checkAdmin();
  const value = String(url || "").trim();
  if (value) {
    let ok = false;
    try {
      const parsed = new URL(value);
      const supabaseHost = new URL(String(process.env.NEXT_PUBLIC_SUPABASE_URL || "")).host;
      ok =
        parsed.protocol === "https:" &&
        parsed.host === supabaseHost &&
        parsed.pathname.startsWith("/storage/v1/object/public/brand-assets/logos/payment-qr-");
    } catch {
      ok = false;
    }
    if (!ok) throw new Error("رابط صورة الباركود غير صالح.");
  }

  const { error } = await supabase.from("app_settings").upsert(
    {
      setting_key: SUBSCRIPTION_SETTING_KEYS.paymentQr,
      setting_value: value,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "setting_key" }
  );
  if (error) throw new Error("تعذر حفظ صورة الباركود: " + error.message);

  revalidateAll();
}

// إعدادات الاشتراك: رقم واتساب، بيانات التحويل، ومفتاح تطبيق الصلاحيات
export async function saveSubscriptionSettings(formData: FormData) {
  const supabase = await checkAdmin();
  const now = new Date().toISOString();

  const rows = [
    {
      setting_key: SUBSCRIPTION_SETTING_KEYS.whatsapp,
      setting_value: String(formData.get("whatsapp") || "").trim(),
      updated_at: now,
    },
    {
      setting_key: SUBSCRIPTION_SETTING_KEYS.bank,
      setting_value: String(formData.get("bank") || "").trim(),
      updated_at: now,
    },
    {
      setting_key: SUBSCRIPTION_SETTING_KEYS.enforce,
      setting_value: formData.get("enforce") === "on" ? "true" : "false",
      updated_at: now,
    },
  ];

  const { error } = await supabase.from("app_settings").upsert(rows, { onConflict: "setting_key" });
  if (error) throw new Error("تعذر حفظ إعدادات الاشتراك: " + error.message);

  revalidateAll();
  revalidatePath("/dashboard/trading");
  revalidatePath("/dashboard/stocks");
}
