"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function checkAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const { data: profile, error } =
    await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

  if (
    error ||
    !profile ||
    profile.role !== "admin"
  ) {
    throw new Error(
      "ليس لديك صلاحية إدارة العضويات."
    );
  }

  return supabase;
}

function revalidateMembershipPages() {
  revalidatePath("/admin/members");
  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settings");
}

/* =========================================================
   Telegram helpers
========================================================= */

async function createTelegramInviteLink(
  memberId: string
) {
  const botToken =
    process.env.TELEGRAM_BOT_TOKEN;

  const chatId =
    process.env.TELEGRAM_CHAT_ID;

  if (!botToken) {
    throw new Error(
      "TELEGRAM_BOT_TOKEN غير موجود في إعدادات Vercel."
    );
  }

  if (!chatId) {
    throw new Error(
      "TELEGRAM_CHAT_ID غير موجود في إعدادات Vercel."
    );
  }

  /*
   * Telegram يسمح باسم للرابط بحد أقصى 32 حرفًا.
   * نستخدم جزءًا من memberId ليسهل تمييز الرابط داخل Telegram.
   */
  const inviteName =
    `GT-${memberId.replace(/-/g, "").slice(0, 20)}`;

  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/createChatInviteLink`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",
      },

      body: JSON.stringify({
        chat_id: chatId,

        name: inviteName,

        /*
         * الرابط مخصص لمستخدم واحد فقط.
         */
        member_limit: 1,
      }),

      cache: "no-store",
    }
  );

  const result =
    await response
      .json()
      .catch(() => null);

  if (
    !response.ok ||
    !result?.ok ||
    !result?.result?.invite_link
  ) {
    console.error(
      "TELEGRAM CREATE INVITE ERROR:",
      result
    );

    const telegramDescription =
      String(
        result?.description || ""
      ).trim();

    throw new Error(
      telegramDescription
        ? `تعذر إنشاء رابط Telegram: ${telegramDescription}`
        : "تعذر إنشاء رابط Telegram."
    );
  }

  return String(
    result.result.invite_link
  ).trim();
}

/* =========================================================
   إدارة العضوية
========================================================= */

export async function updateMembership(
  formData: FormData
) {
  const supabase = await checkAdmin();

  const memberId = String(
    formData.get("member_id") || ""
  );

  const action = String(
    formData.get("membership_action") || ""
  );

  if (!memberId) {
    throw new Error(
      "معرّف العضو غير موجود."
    );
  }

  let membershipStatus = "pending";
  let subscriptionStatus = "inactive";

  if (
    action === "approve" ||
    action === "reactivate"
  ) {
    membershipStatus = "approved";
    subscriptionStatus = "active";
  } else if (action === "reject") {
    membershipStatus = "rejected";
    subscriptionStatus = "inactive";
  } else if (action === "suspend") {
    membershipStatus = "suspended";
    subscriptionStatus = "inactive";
  } else {
    throw new Error(
      "إجراء العضوية غير صالح."
    );
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      membership_status:
        membershipStatus,
      subscription_status:
        subscriptionStatus,
      updated_at:
        new Date().toISOString(),
    })
    .eq("id", memberId)
    .eq("role", "trainee");

  if (error) {
    throw new Error(
      "تعذر تحديث العضوية: " +
        error.message
    );
  }

  revalidateMembershipPages();
}

/* =========================================================
   الإجراءات الجماعية
========================================================= */

export async function updateAllMemberships(
  formData: FormData
) {
  const supabase = await checkAdmin();

  const action = String(
    formData.get("bulk_membership_action") || ""
  );

  if (
    action !== "suspend_all" &&
    action !== "reactivate_all"
  ) {
    throw new Error(
      "إجراء العضويات الجماعي غير صالح."
    );
  }

  const now = new Date().toISOString();

  if (action === "suspend_all") {
    const { error } = await supabase
      .from("profiles")
      .update({
        membership_status: "suspended",
        subscription_status: "inactive",
        updated_at: now,
      })
      .eq("role", "trainee")
      .neq("membership_status", "rejected");

    if (error) {
      throw new Error(
        "تعذر إيقاف عضويات الجميع: " +
          error.message
      );
    }
  }

  if (action === "reactivate_all") {
    const { error } = await supabase
      .from("profiles")
      .update({
        membership_status: "approved",
        subscription_status: "active",
        updated_at: now,
      })
      .eq("role", "trainee")
      .eq("membership_status", "suspended");

    if (error) {
      throw new Error(
        "تعذر إعادة تفعيل عضويات الجميع: " +
          error.message
      );
    }
  }

  revalidateMembershipPages();
}

/* =========================================================
   تعديل فترة العضوية
========================================================= */

export async function updateMemberExpiry(
  formData: FormData
) {
  const supabase = await checkAdmin();

  const memberId = String(
    formData.get("member_id") || ""
  );

  const startDate =
    String(
      formData.get(
        "subscription_start_date"
      ) || ""
    ).trim() || null;

  const expiryDate =
    String(
      formData.get(
        "subscription_end_date"
      ) || ""
    ).trim() || null;

  if (!memberId) {
    throw new Error(
      "معرّف العضو غير موجود."
    );
  }

  if (
    startDate &&
    expiryDate &&
    startDate > expiryDate
  ) {
    throw new Error(
      "تاريخ بداية العضوية لا يمكن أن يكون بعد تاريخ الانتهاء."
    );
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      subscription_start_date:
        startDate,
      subscription_end_date:
        expiryDate,
      updated_at:
        new Date().toISOString(),
    })
    .eq("id", memberId)
    .eq("role", "trainee");

  if (error) {
    throw new Error(
      "تعذر تحديث فترة العضوية: " +
        error.message
    );
  }

  revalidateMembershipPages();
}

/* =========================================================
   تعديل نوع العضوية
========================================================= */

export async function updateMembershipType(
  formData: FormData
) {
  const supabase = await checkAdmin();

  const memberId = String(
    formData.get("member_id") || ""
  );

  const rawType = String(
    formData.get("membership_type") || ""
  ).trim();

  if (!memberId) {
    throw new Error(
      "معرّف العضو غير موجود."
    );
  }

  const membershipType =
    rawType === ""
      ? null
      : rawType;

  if (
    membershipType !== null &&
    ![
      "silver",
      "gold",
      "diamond",
    ].includes(membershipType)
  ) {
    throw new Error(
      "نوع العضوية غير صالح."
    );
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      membership_type:
        membershipType,
      updated_at:
        new Date().toISOString(),
    })
    .eq("id", memberId)
    .eq("role", "trainee");

  if (error) {
    throw new Error(
      "تعذر تحديث نوع العضوية: " +
        error.message
    );
  }

  revalidateMembershipPages();
}

/* =========================================================
   Telegram
   فتح / قفل صلاحية قناة التنبيهات
========================================================= */

export async function updateTelegramAccess(
  formData: FormData
) {
  const supabase = await checkAdmin();

  const memberId = String(
    formData.get("member_id") || ""
  ).trim();

  const action = String(
    formData.get("telegram_action") || ""
  ).trim();

  const rawDays = Number(
    formData.get("telegram_trial_days") || 14
  );

  if (!memberId) {
    throw new Error(
      "معرّف العضو غير موجود."
    );
  }

  if (
    !Number.isInteger(rawDays) ||
    rawDays < 1 ||
    rawDays > 365
  ) {
    throw new Error(
      "مدة Telegram يجب أن تكون بين يوم واحد و365 يومًا."
    );
  }

  /*
   * فتح الصلاحية:
   * 1- ننشئ رابط Telegram تلقائيًا.
   * 2- الرابط يسمح بعضو واحد فقط.
   * 3- لا يبدأ العد الآن.
   * 4- العداد يبدأ لاحقًا عندما يؤكد Webhook
   *    أن المتدربة دخلت القناة فعليًا.
   */
  if (action === "enable") {
    const {
      data: member,
      error: memberError,
    } = await supabase
      .from("profiles")
      .select(`
        id,
        role,
        telegram_access_enabled,
        telegram_invite_link
      `)
      .eq("id", memberId)
      .eq("role", "trainee")
      .maybeSingle();

    if (memberError) {
      throw new Error(
        "تعذر قراءة بيانات العضو: " +
          memberError.message
      );
    }

    if (!member) {
      throw new Error(
        "لم يتم العثور على المتدربة."
      );
    }

    /*
     * إذا كانت الصلاحية مفتوحة أصلًا ومعها رابط،
     * لا ننشئ رابطًا جديدًا بالضغط المتكرر.
     */
    if (
      member.telegram_access_enabled &&
      member.telegram_invite_link
    ) {
      revalidateMembershipPages();
      return;
    }

    const inviteLink =
      await createTelegramInviteLink(
        memberId
      );

    const { error } = await supabase
      .from("profiles")
      .update({
        telegram_access_enabled: true,
        telegram_trial_days: rawDays,
        telegram_access_status: "waiting",

        /*
         * الرابط يُنشأ من البوت تلقائيًا.
         */
        telegram_invite_link:
          inviteLink,

        /*
         * تبدأ تجربة جديدة نظيفة،
         * لكن التاريخ لا يبدأ حتى الانضمام.
         */
        telegram_user_id: null,
        telegram_joined_at: null,
        telegram_expires_at: null,

        updated_at:
          new Date().toISOString(),
      })
      .eq("id", memberId)
      .eq("role", "trainee");

    if (error) {
      throw new Error(
        "تم إنشاء رابط Telegram، لكن تعذر حفظه في العضوية: " +
          error.message
      );
    }

    revalidateMembershipPages();
    return;
  }

  /*
   * قفل الصلاحية يدويًا
   */
  if (action === "disable") {
    const { error } = await supabase
      .from("profiles")
      .update({
        telegram_access_enabled: false,
        telegram_access_status: "locked",

        /*
         * نزيل الرابط من ملف المتدربة.
         * سنضيف لاحقًا إلغاء الرابط نفسه من Telegram
         * عند بناء نظام القفل/الانتهاء الكامل.
         */
        telegram_invite_link: null,

        updated_at:
          new Date().toISOString(),
      })
      .eq("id", memberId)
      .eq("role", "trainee");

    if (error) {
      throw new Error(
        "تعذر قفل قناة Telegram: " +
          error.message
      );
    }

    revalidateMembershipPages();
    return;
  }

  throw new Error(
    "إجراء Telegram غير صالح."
  );
}

/* =========================================================
   تعديل عدد أيام Telegram
========================================================= */

export async function updateTelegramTrialDays(
  formData: FormData
) {
  const supabase = await checkAdmin();

  const memberId = String(
    formData.get("member_id") || ""
  ).trim();

  const days = Number(
    formData.get("telegram_trial_days")
  );

  if (!memberId) {
    throw new Error(
      "معرّف العضو غير موجود."
    );
  }

  if (
    !Number.isInteger(days) ||
    days < 1 ||
    days > 365
  ) {
    throw new Error(
      "عدد الأيام يجب أن يكون بين 1 و365."
    );
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      telegram_trial_days: days,
      updated_at:
        new Date().toISOString(),
    })
    .eq("id", memberId)
    .eq("role", "trainee");

  if (error) {
    throw new Error(
      "تعذر تحديث مدة Telegram: " +
        error.message
    );
  }

  revalidateMembershipPages();
}
