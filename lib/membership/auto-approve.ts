import { createClient as createAdminClient } from "@supabase/supabase-js";

// القبول التلقائي للعضويات خلال فترة تحددها المدربة (مثل أيام التسجيل التجريبي).
// يُحفظ تاريخ النهاية في app_settings تحت هذا المفتاح. القيمة الفارغة = متوقف.
export const AUTO_APPROVE_SETTING_KEY = "auto_approve_until";

// مدة قناة التنبيهات للمقبولات تلقائيًا (تبدأ من دخولها القناة فعليًا)
export const AUTO_TELEGRAM_TRIAL_DAYS = 14;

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

type AdminDb = NonNullable<ReturnType<typeof adminDb>>;

/**
 * فتح قناة التنبيهات للمقبولة تلقائيًا: رابط دعوة خاص بها (لشخص واحد)
 * يظهر لها في الصفحة الرئيسية للمنصة. نفس عمل زر «🔓 فتح» في صفحة الأعضاء.
 * أي خطأ هنا لا يلغي قبول العضوية.
 */
async function openTelegramForNewMember(db: AdminDb, userId: string) {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    if (!botToken || !chatId) return;

    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/createChatInviteLink`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          name: `GT-${userId.replace(/-/g, "").slice(0, 20)}`,
          member_limit: 1,
        }),
        cache: "no-store",
      }
    );

    const result = await response.json().catch(() => null);
    const inviteLink = String(result?.result?.invite_link || "").trim();

    if (!response.ok || !result?.ok || !inviteLink) {
      console.error("AUTO TELEGRAM INVITE ERROR:", result);
      return;
    }

    const { error } = await db
      .from("profiles")
      .update({
        telegram_access_enabled: true,
        telegram_trial_days: AUTO_TELEGRAM_TRIAL_DAYS,
        telegram_access_status: "waiting",
        telegram_invite_link: inviteLink,
        telegram_user_id: null,
        telegram_joined_at: null,
        telegram_expires_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId)
      .eq("role", "trainee");

    if (error) {
      console.error("AUTO TELEGRAM SAVE ERROR:", error.message);
      // لا نترك رابطًا صالحًا غير محفوظ
      await fetch(
        `https://api.telegram.org/bot${botToken}/revokeChatInviteLink`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: chatId, invite_link: inviteLink }),
          cache: "no-store",
        }
      ).catch(() => null);
    }
  } catch (error) {
    console.error("AUTO TELEGRAM ERROR:", error);
  }
}

function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createAdminClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    // قراءة حيّة دائمًا: بدون أي تخزين مؤقت من Next.js
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
}

/** قراءة إعداد القبول التلقائي بنفس اتصال الخادم المستخدم عند التسجيل. */
export async function readAutoApproveSetting(): Promise<{
  until: string | null;
  active: boolean;
  error: string | null;
}> {
  const db = adminDb();

  if (!db) {
    return {
      until: null,
      active: false,
      error: "SUPABASE_SERVICE_ROLE_KEY أو NEXT_PUBLIC_SUPABASE_URL غير متاح للخادم",
    };
  }

  try {
    const { data, error } = await db
      .from("app_settings")
      .select("setting_value")
      .eq("setting_key", AUTO_APPROVE_SETTING_KEY)
      .maybeSingle();

    const until = data?.setting_value ? String(data.setting_value) : null;

    return {
      until,
      active: isAutoApproveActive(until),
      error: error ? `${error.code || ""} ${error.message}`.trim() : null,
    };
  } catch (error) {
    return {
      until: null,
      active: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * يُستدعى بعد إنشاء حساب جديد. إذا كان القبول التلقائي مفعّلًا،
 * تُقبل عضوية الحساب الجديد فورًا. أي خطأ لا يوقف التسجيل.
 */
export async function autoApproveNewMember(userId: string): Promise<boolean> {
  try {
    const db = adminDb();
    const setting = await readAutoApproveSetting();

    console.log("AUTO APPROVE CHECK:", JSON.stringify({
      userId,
      hasDb: Boolean(db),
      until: setting.until,
      active: setting.active,
      error: setting.error,
    }));

    if (!db || !userId || !setting.active) return false;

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

      console.log("AUTO APPROVE UPDATE:", JSON.stringify({
        userId,
        attempt,
        rows: data?.length ?? null,
        error: error ? error.message : null,
      }));

      if (error) {
        console.error("AUTO APPROVE ERROR:", error.message);
        return false;
      }

      if (data && data.length > 0) {
        await openTelegramForNewMember(db, userId);
        return true;
      }

      await new Promise((resolve) => setTimeout(resolve, 400));
    }

    return false;
  } catch (error) {
    console.error("AUTO APPROVE ERROR:", error);
    return false;
  }
}
