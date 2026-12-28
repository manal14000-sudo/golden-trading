import { after } from "next/server";
import webpush from "web-push";
import { createClient as createAdminClient } from "@supabase/supabase-js";

// تنبيهات المدربة: تُحفظ في صندوق التنبيهات (الجرس)، وتصل إشعارًا على أجهزتها
// التي فعّلت فيها تنبيهات المنصة. أي خطأ هنا لا يوقف طلب العضو.

export type AdminNotificationKind =
  | "course_request"
  | "membership_request"
  | "membership_paid"
  | "course_paid"
  | "new_signup";

export type AdminNotificationInput = {
  kind: AdminNotificationKind;
  title: string;
  body?: string | null;
  link?: string | null;
  userId?: string | null;
  courseRequestId?: string | null;
};

function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createAdminClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

type AdminDb = NonNullable<ReturnType<typeof adminDb>>;

async function pushToAdmins(db: AdminDb, input: AdminNotificationInput) {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return;

  const { data: admins, error: adminsError } = await db
    .from("profiles")
    .select("id")
    .eq("role", "admin");

  if (adminsError || !admins?.length) {
    if (adminsError) console.error("ADMIN NOTIFY ADMINS READ ERROR:", adminsError.message);
    return;
  }

  const { data: subscriptions, error: subsError } = await db
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .in(
      "user_id",
      admins.map((row) => row.id)
    );

  if (subsError || !subscriptions?.length) {
    if (subsError) console.error("ADMIN NOTIFY SUBSCRIPTIONS READ ERROR:", subsError.message);
    return;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);

  const urgent = input.kind === "membership_paid" || input.kind === "course_paid";
  const payload = JSON.stringify({
    title: input.title,
    body: input.body || "",
    url: input.link || "/admin/notifications",
    urgent,
  });

  const expired: number[] = [];

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          payload
        );
      } catch (error: unknown) {
        const status = (error as { statusCode?: number })?.statusCode;
        if (status === 404 || status === 410) {
          expired.push(subscription.id);
        } else {
          console.error("ADMIN NOTIFY PUSH ERROR:", subscription.id, error);
        }
      }
    })
  );

  if (expired.length) {
    await db.from("push_subscriptions").delete().in("id", expired);
  }
}

export async function notifyAdmin(input: AdminNotificationInput) {
  try {
    const db = adminDb();
    if (!db) return;

    const { error } = await db.from("admin_notifications").insert({
      kind: input.kind,
      title: input.title,
      body: input.body || null,
      link: input.link || null,
      user_id: input.userId || null,
      course_request_id: input.courseRequestId || null,
    });

    if (error) {
      console.error("ADMIN NOTIFY SAVE ERROR:", error.message);
    }

    // الإشعار على الجوال بعد الرد على العضو، حتى لا يتأخر طلبه
    after(async () => {
      try {
        await pushToAdmins(db, input);
      } catch (pushError) {
        console.error("ADMIN NOTIFY PUSH FAILED:", pushError);
      }
    });
  } catch (error) {
    console.error("ADMIN NOTIFY FAILED:", error);
  }
}
