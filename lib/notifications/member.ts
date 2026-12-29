// تنبيهات المتدربين الخاصة بالعضوية والرسوم (جرس المتدرب).
// تُكتب بمفتاح الخدمة حتى تعمل من إجراءات الإدارة ومن إجراءات المتدرب نفسه.
import { receiptsDb } from "@/lib/payments/receipts";

export type MemberNotificationKind =
  | "membership_activated"
  | "membership_trial"
  | "membership_rejected"
  | "payment_received"
  | "course_opened"
  | "course_rejected";

export async function notifyMember(
  userId: string,
  kind: MemberNotificationKind,
  title: string,
  body?: string | null,
  link?: string | null
) {
  try {
    const db = receiptsDb();
    if (!db || !userId) return;
    await db.from("member_notifications").insert({ user_id: userId, kind, title, body: body || null, link: link || null });
  } catch {
    // فشل التنبيه لا يوقف الإجراء الأساسي
  }
}

const DATE_FMT = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { timeZone: "Asia/Riyadh", day: "numeric", month: "long", year: "numeric" });
export const fmtDate = (iso: string | null | undefined) => (iso ? DATE_FMT.format(new Date(iso)) : "");
