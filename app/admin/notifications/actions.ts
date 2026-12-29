"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { notifyMember } from "@/lib/notifications/member";

// إجراءات صفحة التنبيهات: فتح الدورة بعد السداد، أو رفض الطلب.

async function adminClient() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: me } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (!me || me.role !== "admin") redirect("/dashboard");

  return supabase;
}

export async function approveCourseRequest(formData: FormData) {
  const supabase = await adminClient();
  const requestId = String(formData.get("request_id") || "");

  const { data: request, error: readError } = await supabase
    .from("academy_course_requests")
    .select("id, user_id, course_id, status")
    .eq("id", requestId)
    .maybeSingle();

  if (readError || !request) throw new Error("لم يتم العثور على الطلب.");
  if (request.status !== "pending") {
    revalidatePath("/admin/notifications");
    return;
  }

  const now = new Date().toISOString();

  const { error: accessError } = await supabase
    .from("academy_course_access")
    .upsert(
      {
        user_id: request.user_id,
        course_id: request.course_id,
        is_active: true,
        granted_at: now,
        expires_at: null,
      },
      { onConflict: "user_id,course_id" }
    );

  if (accessError) throw new Error("تعذر فتح الدورة: " + accessError.message);

  const { error } = await supabase
    .from("academy_course_requests")
    .update({ status: "approved", decided_at: now, updated_at: now })
    .eq("id", request.id);

  if (error) throw new Error("تم فتح الدورة، وتعذر تحديث حالة الطلب: " + error.message);

  const { data: courseRow } = await supabase.from("academy_courses").select("title").eq("id", request.course_id).maybeSingle();
  await notifyMember(
    request.user_id,
    "course_opened",
    `🔓 تم فتح دورة «${courseRow?.title || "الدورة"}»`,
    "تم تأكيد السداد، والدورة متاحة الآن في الأكاديمية.",
    `/dashboard/academy#course-${request.course_id}`
  );

  revalidatePath("/admin/notifications");
  revalidatePath("/dashboard/academy");
}

export async function rejectCourseRequest(formData: FormData) {
  const supabase = await adminClient();
  const requestId = String(formData.get("request_id") || "");
  const now = new Date().toISOString();

  const { data: rejected, error } = await supabase
    .from("academy_course_requests")
    .update({ status: "rejected", decided_at: now, updated_at: now })
    .eq("id", requestId)
    .eq("status", "pending")
    .select("user_id, academy_courses(title)")
    .maybeSingle();

  if (error) throw new Error("تعذر رفض الطلب: " + error.message);

  if (rejected?.user_id) {
    const title = (rejected as unknown as { academy_courses: { title: string | null } | null }).academy_courses?.title || "الدورة";
    await notifyMember(rejected.user_id, "course_rejected", `تم إلغاء طلب التسجيل في «${title}»`, "للاستفسار يمكن التواصل مع الإدارة عبر واتساب.", "/dashboard/academy");
  }

  revalidatePath("/admin/notifications");
  revalidatePath("/dashboard/academy");
}

// أرشفة تنبيه أو حذفه أو إرجاعه من الأرشيف.
export async function archiveNotification(formData: FormData) {
  const supabase = await adminClient();
  const id = String(formData.get("id") || "");
  if (!id) return;
  await supabase.from("admin_notifications").update({ archived_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/admin/notifications");
}

export async function restoreNotification(formData: FormData) {
  const supabase = await adminClient();
  const id = String(formData.get("id") || "");
  if (!id) return;
  await supabase.from("admin_notifications").update({ archived_at: null }).eq("id", id);
  revalidatePath("/admin/notifications");
}

export async function deleteNotification(formData: FormData) {
  const supabase = await adminClient();
  const id = String(formData.get("id") || "");
  if (!id) return;
  await supabase.from("admin_notifications").delete().eq("id", id);
  revalidatePath("/admin/notifications");
}

export async function archiveAllNotifications() {
  const supabase = await adminClient();
  await supabase.from("admin_notifications").update({ archived_at: new Date().toISOString() }).is("archived_at", null);
  revalidatePath("/admin/notifications");
}
