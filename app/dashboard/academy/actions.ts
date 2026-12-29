"use server";

import { revalidatePath } from "next/cache";
import { notifyMember } from "@/lib/notifications/member";
import { redirect } from "next/navigation";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { notifyAdmin } from "@/lib/admin-notify";
import { uploadReceipt } from "@/lib/payments/receipts";

// طلب التسجيل في دورة من الأكاديمية: يُحفظ الطلب، ويصل للمدربة تنبيه،
// وتُفتح الدورة بعد تأكيد السداد من صفحة التنبيهات.

const PACKAGE_LABELS: Record<string, string> = {
  basic: "الباقة الأساسية",
  gold: "الباقة الذهبية",
  free: "مجانية",
};

function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createAdminClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function currentTrainee() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone, role, membership_status")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "trainee") redirect("/login");

  return { supabase, user, profile };
}

export async function requestCourseRegistration(formData: FormData) {
  const { supabase, user, profile } = await currentTrainee();
  const courseId = String(formData.get("course_id") || "");
  const requestedPackage = String(formData.get("package") || "");

  const db = adminDb();
  if (!db || !courseId) throw new Error("تعذر إرسال طلب التسجيل حاليًا.");

  // الدورة تُقرأ بصلاحية العضو نفسه (الدورات المنشورة فقط)
  const { data: course, error: courseError } = await supabase
    .from("academy_courses")
    .select("id, title, status, is_free, price_basic, price_gold")
    .eq("id", courseId)
    .maybeSingle();

  if (courseError || !course || course.status !== "published") {
    throw new Error("الدورة غير متاحة للتسجيل.");
  }

  const pkg = course.is_free
    ? "free"
    : requestedPackage === "gold" && course.price_gold != null
      ? "gold"
      : requestedPackage === "basic" && course.price_basic != null
        ? "basic"
        : course.price_basic != null
          ? "basic"
          : course.price_gold != null
            ? "gold"
            : null;

  const { data: existing } = await db
    .from("academy_course_requests")
    .select("id")
    .eq("user_id", user.id)
    .eq("course_id", courseId)
    .eq("status", "pending")
    .maybeSingle();

  if (!existing) {
    const { data: created, error } = await db
      .from("academy_course_requests")
      .insert({ user_id: user.id, course_id: courseId, package: pkg })
      .select("id")
      .single();

    if (error || !created) {
      throw new Error("تعذر حفظ طلب التسجيل: " + (error?.message || ""));
    }

    await notifyAdmin({
      kind: "course_request",
      title: "🎓 طلب تسجيل في دورة",
      body: [
        `${profile.full_name || user.email || "عضو"} — ${course.title}`,
        pkg ? PACKAGE_LABELS[pkg] : null,
        profile.phone ? `الجوال: ${profile.phone}` : null,
      ]
        .filter(Boolean)
        .join("\n"),
      link: "/admin/notifications",
      userId: user.id,
      courseRequestId: created.id,
    });
  }

  revalidatePath("/dashboard/academy");
  revalidatePath("/admin/notifications");
  redirect(`/dashboard/academy?requested=${courseId}#course-${courseId}`);
}

export async function cancelCourseRequest(formData: FormData) {
  const { user } = await currentTrainee();
  const requestId = String(formData.get("request_id") || "");
  const db = adminDb();
  if (!db || !requestId) throw new Error("تعذر إلغاء الطلب حاليًا.");

  const { error } = await db
    .from("academy_course_requests")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", requestId)
    .eq("user_id", user.id)
    .eq("status", "pending");

  if (error) throw new Error("تعذر إلغاء الطلب: " + error.message);

  revalidatePath("/dashboard/academy");
  revalidatePath("/admin/notifications");
  revalidatePath("/dashboard");
  redirect("/dashboard/academy");
}

// «تم السداد» لدورة: رفع الإيصال وإبلاغ المدربة بتنبيه سداد مميز
export async function reportCoursePayment(formData: FormData) {
  const { user, profile } = await currentTrainee();
  const requestId = String(formData.get("request_id") || "");
  const db = adminDb();
  if (!db || !requestId) throw new Error("تعذر إرسال الإيصال حاليًا.");

  const { data: request } = await db
    .from("academy_course_requests")
    .select("id, course_id, package, status, academy_courses(title)")
    .eq("id", requestId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!request || request.status !== "pending") throw new Error("طلب التسجيل غير موجود.");

  const receiptPath = await uploadReceipt(formData.get("receipt"), "course", user.id);

  const { error } = await db
    .from("academy_course_requests")
    .update({ payment_reported_at: new Date().toISOString(), receipt_path: receiptPath })
    .eq("id", requestId)
    .eq("user_id", user.id);

  if (error) throw new Error("تعذر حفظ الإيصال: " + error.message);

  const course = request.academy_courses as unknown as { title?: string } | null;

  await notifyAdmin({
    kind: "course_paid",
    title: "💰 سداد رسوم دورة — بانتظار التأكيد",
    body: [
      `${profile.full_name || user.email || "عضو"} — ${course?.title || "دورة"}`,
      request.package ? PACKAGE_LABELS[request.package] : null,
      profile.phone ? `الجوال: ${profile.phone}` : null,
      "📎 الإيصال مرفق في صفحة التنبيهات",
    ]
      .filter(Boolean)
      .join("\n"),
    link: "/admin/notifications",
    userId: user.id,
    courseRequestId: requestId,
  });

  await notifyMember(user.id, "payment_received", "💰 وصل إيصال سداد الدورة", "تم استلام الإيصال، وتُفتح الدورة بعد التأكد من التحويل.", `/dashboard/academy#course-${request.course_id}`);

  revalidatePath("/dashboard/academy");
  revalidatePath("/admin/notifications");
  redirect(`/dashboard/academy?paid=${request.course_id}#course-${request.course_id}`);
}
