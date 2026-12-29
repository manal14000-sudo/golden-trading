"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { riyadhToday } from "@/lib/membership/auto-approve";
import { DEFAULT_PLANS, SUBSCRIPTION_SETTING_KEYS, isPlanKey } from "@/lib/membership/plans";
import { computePeriod } from "@/lib/membership/billing";
import { fmtDate, notifyMember } from "@/lib/notifications/member";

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

function revalidateAll() {
  revalidatePath("/admin/subscriptions");
  revalidatePath("/admin/members");
  revalidatePath("/dashboard/membership");
  revalidatePath("/dashboard");
}

// تفعيل العضوية بعد السداد: تُحسب الفترة من تاريخ السداد ووقته (قاعدة الساعة 8 مساءً)،
// وتُسجَّل الدفعة في سجل المدفوعات.
export async function activateMembership(formData: FormData) {
  const supabase = await checkAdmin();
  const memberId = String(formData.get("member_id") || "");
  const plan = String(formData.get("plan") || "");
  const paidDate = String(formData.get("paid_date") || "").trim() || riyadhToday();
  const paidTime = String(formData.get("paid_time") || "").trim() || "12:00";
  const amountRaw = String(formData.get("amount") || "").trim();
  const note = String(formData.get("note") || "").trim() || null;

  if (!memberId || !isPlanKey(plan)) throw new Error("بيانات التفعيل غير مكتملة.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paidDate)) throw new Error("تاريخ السداد غير صحيح.");

  const { data: member } = await supabase
    .from("profiles")
    .select("full_name, membership_type, subscription_end_date, payment_receipt_path")
    .eq("id", memberId)
    .eq("role", "trainee")
    .maybeSingle();
  if (!member) throw new Error("المتدرب غير موجود.");

  const { data: planRow } = await supabase
    .from("membership_plans")
    .select("price, duration_days")
    .eq("plan_key", plan)
    .maybeSingle();

  const days =
    Number(planRow?.duration_days) > 0
      ? Number(planRow?.duration_days)
      : DEFAULT_PLANS.find((item) => item.key === plan)?.durationDays || 30;

  // التجديد المبكر لنفس العضوية يبدأ بعد نهاية الحالية
  const currentEnd =
    member.membership_type === plan && member.subscription_end_date ? member.subscription_end_date : null;
  const period = computePeriod(paidDate, paidTime, currentEnd, days);

  const defaultAmount =
    Number(planRow?.price) > 0 ? Number(planRow?.price) : DEFAULT_PLANS.find((item) => item.key === plan)?.offerPrice || 0;
  const amount = amountRaw ? Number(amountRaw) : defaultAmount;
  if (!Number.isFinite(amount) || amount < 0) throw new Error("المبلغ غير صحيح.");

  const { error } = await supabase
    .from("profiles")
    .update({
      membership_type: plan,
      membership_status: "approved",
      subscription_start_date: period.startIso,
      subscription_end_date: period.endIso,
      requested_membership: null,
      membership_requested_at: null,
      payment_reported_at: null,
      payment_receipt_path: null,
      membership_trial: false,
      updated_at: new Date().toISOString(),
    })
    .eq("id", memberId)
    .eq("role", "trainee");

  if (error) throw new Error("تعذر تفعيل العضوية: " + error.message);

  const { error: payError } = await supabase.from("membership_payments").insert({
    user_id: memberId,
    full_name: member.full_name,
    plan,
    amount,
    paid_at: paidDate,
    period_start: period.start,
    period_end: period.end,
    note: note ? `${note} — وقت السداد ${paidTime}` : `وقت السداد ${paidTime}`,
    receipt_path: member.payment_receipt_path || null,
  });
  if (payError) throw new Error("فُعّلت العضوية، لكن تعذر تسجيل الدفعة: " + payError.message);

  const planName = DEFAULT_PLANS.find((item) => item.key === plan)?.fullName || "العضوية";
  await notifyMember(
    memberId,
    "membership_activated",
    currentEnd ? `تم تجديد ${planName}` : `تم تفعيل ${planName}`,
    `من ${fmtDate(period.startIso)} إلى ${fmtDate(period.endIso)} الساعة 11:59 مساءً.`,
    "/dashboard/membership"
  );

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
      payment_reported_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", memberId)
    .eq("role", "trainee");

  if (error) throw new Error("تعذر رفض الطلب: " + error.message);

  await notifyMember(memberId, "membership_rejected", "تم إلغاء طلب العضوية", "للاستفسار يمكن التواصل مع الإدارة عبر واتساب.", "/dashboard/membership");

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

// عضوية تجريبية 🎁: تفتح العضوية المختارة لعدد أيام، بدون دفعة، وتنتهي تلقائيًا
export async function grantTrialMembership(formData: FormData) {
  const supabase = await checkAdmin();
  const memberId = String(formData.get("member_id") || "");
  const plan = String(formData.get("plan") || "");
  const days = Math.round(Number(formData.get("days") || 0));

  if (!memberId || !isPlanKey(plan)) throw new Error("بيانات العضوية التجريبية غير مكتملة.");
  if (!Number.isFinite(days) || days < 1 || days > 90) throw new Error("عدد الأيام من 1 إلى 90.");

  const start = riyadhToday();
  const period = computePeriod(start, "00:00", null, days);

  const { error } = await supabase
    .from("profiles")
    .update({
      membership_type: plan,
      membership_status: "approved",
      membership_trial: true,
      subscription_start_date: period.startIso,
      subscription_end_date: period.endIso,
      requested_membership: null,
      membership_requested_at: null,
      payment_reported_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", memberId)
    .eq("role", "trainee");

  if (error) throw new Error("تعذر منح العضوية التجريبية: " + error.message);

  const planName = DEFAULT_PLANS.find((item) => item.key === plan)?.fullName || "العضوية";
  await notifyMember(
    memberId,
    "membership_trial",
    `🎁 تم منحك ${planName} التجريبية`,
    `لمدة ${days} يومًا، حتى ${fmtDate(period.endIso)} الساعة 11:59 مساءً.`,
    "/dashboard"
  );

  revalidateAll();
}
