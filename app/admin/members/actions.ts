"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  AUTO_APPROVE_SETTING_KEY,
  endOfRiyadhDay,
  riyadhToday,
} from "@/lib/membership/auto-approve";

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

async function revokeTelegramInviteLink(
  inviteLink: string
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

  if (!inviteLink) {
    return;
  }

  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/revokeChatInviteLink`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",
      },

      body: JSON.stringify({
        chat_id: chatId,
        invite_link: inviteLink,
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
    !result?.ok
  ) {
    console.error(
      "TELEGRAM REVOKE INVITE ERROR:",
      result
    );

    const telegramDescription =
      String(
        result?.description || ""
      ).trim();

    throw new Error(
      telegramDescription
        ? `تعذر إلغاء رابط Telegram: ${telegramDescription}`
        : "تعذر إلغاء رابط Telegram."
    );
  }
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
    formData.get(
      "bulk_membership_action"
    ) || ""
  );

  if (
    action !== "suspend_all" &&
    action !== "reactivate_all"
  ) {
    throw new Error(
      "إجراء العضويات الجماعي غير صالح."
    );
  }

  const now =
    new Date().toISOString();

  if (action === "suspend_all") {
    const { error } = await supabase
      .from("profiles")
      .update({
        membership_status:
          "suspended",

        subscription_status:
          "inactive",

        updated_at: now,
      })
      .eq("role", "trainee")
      .neq(
        "membership_status",
        "rejected"
      );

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
        membership_status:
          "approved",

        subscription_status:
          "active",

        updated_at: now,
      })
      .eq("role", "trainee")
      .eq(
        "membership_status",
        "suspended"
      );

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
      "courses",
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
    formData.get(
      "telegram_trial_days"
    ) || 14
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
   * ننشئ رابطًا خاصًا بالمتدربة.
   * العداد لا يبدأ إلا عند دخولها فعليًا.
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
     * منع إنشاء روابط متكررة
     * عند الضغط على فتح أكثر من مرة.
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
        telegram_access_enabled:
          true,

        telegram_trial_days:
          rawDays,

        telegram_access_status:
          "waiting",

        telegram_invite_link:
          inviteLink,

        telegram_user_id:
          null,

        telegram_joined_at:
          null,

        telegram_expires_at:
          null,

        updated_at:
          new Date().toISOString(),
      })
      .eq("id", memberId)
      .eq("role", "trainee");

    if (error) {
      /*
       * مهم:
       * إذا أنشأ Telegram الرابط لكن
       * فشل حفظه في Supabase،
       * نلغيه حتى لا يبقى رابطًا صالحًا
       * غير مرتبط بعضوية.
       */
      try {
        await revokeTelegramInviteLink(
          inviteLink
        );
      } catch (revokeError) {
        console.error(
          "TELEGRAM CLEANUP INVITE ERROR:",
          revokeError
        );
      }

      throw new Error(
        "تم إنشاء رابط Telegram، لكن تعذر حفظه في العضوية: " +
          error.message
      );
    }

    revalidateMembershipPages();
    return;
  }

  /*
   * قفل الصلاحية يدويًا:
   * نقرأ الرابط أولًا،
   * ثم نلغيه من Telegram،
   * ثم نقفل الصلاحية في قاعدة البيانات.
   */
  if (action === "disable") {
    const {
      data: member,
      error: memberError,
    } = await supabase
      .from("profiles")
      .select(`
        id,
        telegram_invite_link
      `)
      .eq("id", memberId)
      .eq("role", "trainee")
      .maybeSingle();

    if (memberError) {
      throw new Error(
        "تعذر قراءة بيانات Telegram للمتدربة: " +
          memberError.message
      );
    }

    if (!member) {
      throw new Error(
        "لم يتم العثور على المتدربة."
      );
    }

    /*
     * إذا كان هناك رابط دعوة،
     * نلغيه فعليًا من Telegram أولًا.
     */
    if (
      member.telegram_invite_link
    ) {
      await revokeTelegramInviteLink(
        member.telegram_invite_link
      );
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        telegram_access_enabled:
          false,

        telegram_access_status:
          "locked",

        telegram_invite_link:
          null,

        updated_at:
          new Date().toISOString(),
      })
      .eq("id", memberId)
      .eq("role", "trainee");

    if (error) {
      throw new Error(
        "تم إلغاء رابط Telegram، لكن تعذر تحديث حالة العضوية: " +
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
    formData.get(
      "telegram_trial_days"
    )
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
      telegram_trial_days:
        days,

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

/* =========================================================
   القبول التلقائي للعضويات (فترة التسجيل التجريبي)
========================================================= */

export async function updateAutoApprove(
  formData: FormData
) {
  const supabase = await checkAdmin();

  const mode = String(
    formData.get("auto_approve_mode") || ""
  );

  let value = "";

  if (mode === "on") {
    const date = String(
      formData.get("auto_approve_until") || ""
    ).trim();

    const until = endOfRiyadhDay(date);

    if (!until || date < riyadhToday()) {
      throw new Error(
        "يُرجى اختيار تاريخ انتهاء صحيح (اليوم أو بعده)."
      );
    }

    value = until;
  } else if (mode !== "off") {
    throw new Error(
      "إجراء القبول التلقائي غير صالح."
    );
  }

  const { error } = await supabase
    .from("app_settings")
    .upsert(
      {
        setting_key: AUTO_APPROVE_SETTING_KEY,
        setting_value: value,
      },
      { onConflict: "setting_key" }
    );

  if (error) {
    throw new Error(
      "تعذر حفظ القبول التلقائي: " +
        error.message
    );
  }

  revalidateMembershipPages();
}

/* =========================================================
   فتح Telegram لكل الأعضاء النشطين الذين لم يُفتح لهم بعد
========================================================= */

export async function openTelegramForAllActive(
  formData: FormData
) {
  const supabase = await checkAdmin();

  const days = Number(
    formData.get("telegram_trial_days") || 14
  );

  if (
    !Number.isInteger(days) ||
    days < 1 ||
    days > 365
  ) {
    throw new Error(
      "مدة Telegram يجب أن تكون بين يوم واحد و365 يومًا."
    );
  }

  const { data: members, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("role", "trainee")
    .eq("membership_status", "approved")
    .eq("subscription_status", "active")
    .eq("telegram_access_enabled", false)
    .is("telegram_invite_link", null)
    // عضوية الدورات فقط لا يُفتح لها التليجرام
    .or("membership_type.is.null,membership_type.neq.courses")
    .limit(200);

  if (error) {
    throw new Error(
      "تعذر قراءة الأعضاء: " + error.message
    );
  }

  let opened = 0;
  let failed = 0;

  for (const member of members || []) {
    try {
      const inviteLink =
        await createTelegramInviteLink(member.id);

      const { error: saveError } = await supabase
        .from("profiles")
        .update({
          telegram_access_enabled: true,
          telegram_trial_days: days,
          telegram_access_status: "waiting",
          telegram_invite_link: inviteLink,
          telegram_user_id: null,
          telegram_joined_at: null,
          telegram_expires_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", member.id)
        .eq("role", "trainee")
        .eq("telegram_access_enabled", false);

      if (saveError) {
        failed++;
        console.error(
          "BULK TELEGRAM SAVE ERROR:",
          saveError.message
        );
        await revokeTelegramInviteLink(inviteLink).catch(
          () => null
        );
      } else {
        opened++;
      }
    } catch (memberError) {
      failed++;
      console.error(
        "BULK TELEGRAM OPEN ERROR:",
        memberError
      );
    }

    // لا نضغط على Telegram بطلبات متتالية سريعة
    await new Promise((resolve) =>
      setTimeout(resolve, 150)
    );
  }

  console.log(
    "BULK TELEGRAM OPEN:",
    JSON.stringify({ opened, failed })
  );

  revalidateMembershipPages();
}
