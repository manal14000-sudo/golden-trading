"use server";

import { revalidatePath } from "next/cache";
import { notifyMember } from "@/lib/notifications/member";
import { redirect } from "next/navigation";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isPlanKey, planLabel } from "@/lib/membership/plans";
import { notifyAdmin } from "@/lib/admin-notify";
import { uploadReceipt } from "@/lib/payments/receipts";

// طلب العضوية: يُحفظ في ملف المتدربة، والتفعيل يتم من «إدارة الاشتراكات» بعد السداد.
function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createAdminClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function currentUserId() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return user.id;
}

export async function requestMembership(formData: FormData) {
  const userId = await currentUserId();
  const plan = String(formData.get("plan") || "");

  if (!isPlanKey(plan)) {
    throw new Error("العضوية المختارة غير صالحة.");
  }

  const db = adminDb();
  if (!db) throw new Error("تعذر حفظ الطلب حاليًا.");

  const { error } = await db
    .from("profiles")
    .update({
      requested_membership: plan,
      membership_requested_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .eq("role", "trainee");

  if (error) throw new Error("تعذر حفظ طلب العضوية: " + error.message);

  const { data: member } = await db
    .from("profiles")
    .select("full_name, phone")
    .eq("id", userId)
    .maybeSingle();

  await notifyAdmin({
    kind: "membership_request",
    title: "🪪 طلب عضوية جديد",
    body: [
      `${member?.full_name || "عضو"} — ${planLabel(plan)}`,
      member?.phone ? `الجوال: ${member.phone}` : null,
    ]
      .filter(Boolean)
      .join("\n"),
    link: "/admin/subscriptions",
    userId,
  });

  revalidatePath("/dashboard/membership");
  revalidatePath("/admin/subscriptions");
  redirect("/dashboard/membership?requested=1");
}

export async function cancelMembershipRequest() {
  const userId = await currentUserId();
  const db = adminDb();
  if (!db) throw new Error("تعذر إلغاء الطلب حاليًا.");

  const { error } = await db
    .from("profiles")
    .update({
      requested_membership: null,
      membership_requested_at: null,
      payment_reported_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .eq("role", "trainee");

  if (error) throw new Error("تعذر إلغاء الطلب: " + error.message);

  revalidatePath("/dashboard/membership");
  revalidatePath("/admin/subscriptions");
  revalidatePath("/dashboard");
  redirect("/dashboard/membership");
}

// «تم السداد»: يُبلغ المشترك الإدارة بأنه حوّل المبلغ، فيصل للمدربة تنبيه
// ويظهر في «إدارة الاشتراكات» لتفعيله بعد التأكد من التحويل.
export async function reportPayment(formData: FormData) {
  const userId = await currentUserId();
  const db = adminDb();
  if (!db) throw new Error("تعذر إرسال البلاغ حاليًا.");

  const { data: member } = await db
    .from("profiles")
    .select("full_name, phone, requested_membership")
    .eq("id", userId)
    .maybeSingle();

  if (!member?.requested_membership) {
    throw new Error("يرجى اختيار العضوية أولًا.");
  }

  const receiptPath = await uploadReceipt(formData.get("receipt"), "membership", userId);

  const { error } = await db
    .from("profiles")
    .update({
      payment_reported_at: new Date().toISOString(),
      payment_receipt_path: receiptPath,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .eq("role", "trainee");

  if (error) throw new Error("تعذر إرسال البلاغ: " + error.message);

  await notifyAdmin({
    kind: "membership_paid",
    title: "💰 تم السداد — بانتظار التفعيل",
    body: [
      `${member.full_name || "عضو"} — ${planLabel(member.requested_membership)}`,
      member.phone ? `الجوال: ${member.phone}` : null,
      "📎 الإيصال مرفق في إدارة الاشتراكات",
    ]
      .filter(Boolean)
      .join("\n"),
    link: "/admin/subscriptions",
    userId,
  });

  await notifyMember(userId, "payment_received", "💰 وصل إيصال السداد", "تم استلام الإيصال، وتُفعَّل العضوية بعد التأكد من التحويل.", "/dashboard/membership");

  revalidatePath("/dashboard/membership");
  revalidatePath("/admin/subscriptions");
  redirect("/dashboard/membership?paid=1");
}
