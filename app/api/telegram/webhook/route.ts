import {
  NextRequest,
  NextResponse,
} from "next/server";

import { createClient } from "@supabase/supabase-js";

type TelegramChatMemberUpdate = {
  chat?: {
    id?: number | string;
    type?: string;
    title?: string;
  };

  from?: {
    id?: number | string;
  };

  date?: number;

  invite_link?: {
    invite_link?: string;
  };

  old_chat_member?: {
    user?: {
      id?: number | string;
      username?: string;
      first_name?: string;
      last_name?: string;
    };

    status?: string;
  };

  new_chat_member?: {
    user?: {
      id?: number | string;
      username?: string;
      first_name?: string;
      last_name?: string;
    };

    status?: string;
  };
};

type TelegramUpdate = {
  update_id?: number;

  chat_member?:
    TelegramChatMemberUpdate;

  my_chat_member?:
    TelegramChatMemberUpdate;
};

function normalizeInviteLink(
  value: unknown
) {
  return String(value || "").trim();
}

function isJoinedStatus(
  status: string
) {
  return [
    "member",
    "administrator",
    "creator",
    "restricted",
  ].includes(status);
}

function wasOutsideStatus(
  status: string
) {
  return [
    "left",
    "kicked",
  ].includes(status);
}

/* =========================================================
   Telegram API helper
========================================================= */

async function telegramRequest(
  method: string,
  body: Record<string, unknown>
) {
  const botToken =
    process.env.TELEGRAM_BOT_TOKEN;

  if (!botToken) {
    throw new Error(
      "TELEGRAM_BOT_TOKEN is missing."
    );
  }

  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/${method}`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",
      },

      body: JSON.stringify(body),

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
      `TELEGRAM ${method} ERROR:`,
      result
    );

    throw new Error(
      result?.description ||
        `Telegram ${method} failed.`
    );
  }

  return result;
}

/* =========================================================
   إلغاء رابط الدعوة
========================================================= */

async function revokeTelegramInviteLink(
  inviteLink: string
) {
  const chatId =
    process.env.TELEGRAM_CHAT_ID;

  if (
    !chatId ||
    !inviteLink
  ) {
    console.error(
      "TELEGRAM INVITE REVOKE ERROR: Missing Telegram configuration."
    );

    return false;
  }

  try {
    await telegramRequest(
      "revokeChatInviteLink",
      {
        chat_id: chatId,
        invite_link: inviteLink,
      }
    );

    return true;
  } catch (error) {
    console.error(
      "TELEGRAM INVITE REVOKE UNEXPECTED ERROR:",
      error
    );

    return false;
  }
}

/* =========================================================
   إخراج حساب غير مصرح له
========================================================= */

async function removeTelegramUser(
  telegramUserId: string
) {
  const chatId =
    process.env.TELEGRAM_CHAT_ID;

  if (
    !chatId ||
    !telegramUserId
  ) {
    throw new Error(
      "Telegram removal configuration is missing."
    );
  }

  /*
   * نحظره أولًا لإخراجه من القناة.
   */
  await telegramRequest(
    "banChatMember",
    {
      chat_id: chatId,
      user_id:
        Number(telegramUserId),
    }
  );

  /*
   * ثم نفك الحظر مباشرة.
   * يظل خارج القناة،
   * لكن يمكنه الانضمام مستقبلًا
   * إذا حصل على صلاحية صحيحة.
   */
  await telegramRequest(
    "unbanChatMember",
    {
      chat_id: chatId,
      user_id:
        Number(telegramUserId),

      only_if_banned: true,
    }
  );
}

/* =========================================================
   Telegram Webhook
========================================================= */

export async function POST(
  request: NextRequest
) {
  try {
    const webhookSecret =
      process.env
        .TELEGRAM_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.error(
        "TELEGRAM WEBHOOK ERROR: Missing TELEGRAM_WEBHOOK_SECRET"
      );

      return NextResponse.json(
        {
          ok: false,
          error:
            "Telegram webhook is not configured.",
        },
        {
          status: 500,
        }
      );
    }

    const receivedSecret =
      request.headers.get(
        "x-telegram-bot-api-secret-token"
      );

    if (
      !receivedSecret ||
      receivedSecret !== webhookSecret
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: "Unauthorized.",
        },
        {
          status: 401,
        }
      );
    }

    const body =
      (await request
        .json()
        .catch(() => null)) as
        | TelegramUpdate
        | null;

    if (!body) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Invalid JSON body.",
        },
        {
          status: 400,
        }
      );
    }

    const update =
      body.chat_member;

    if (!update) {
      return NextResponse.json(
        {
          ok: true,
          ignored: true,
          reason:
            "Not a chat_member update.",
        },
        {
          status: 200,
        }
      );
    }

    const oldStatus =
      String(
        update.old_chat_member
          ?.status || ""
      );

    const newStatus =
      String(
        update.new_chat_member
          ?.status || ""
      );

    const joinedNow =
      wasOutsideStatus(
        oldStatus
      ) &&
      isJoinedStatus(
        newStatus
      );

    if (!joinedNow) {
      return NextResponse.json(
        {
          ok: true,
          ignored: true,
          reason:
            "Member did not newly join.",
        },
        {
          status: 200,
        }
      );
    }

    const telegramUserId =
      String(
        update.new_chat_member
          ?.user?.id || ""
      ).trim();

    if (!telegramUserId) {
      return NextResponse.json(
        {
          ok: true,
          ignored: true,
          reason:
            "Telegram user id is missing.",
        },
        {
          status: 200,
        }
      );
    }

    const inviteLink =
      normalizeInviteLink(
        update.invite_link
          ?.invite_link
      );

    if (!inviteLink) {
      return NextResponse.json(
        {
          ok: true,
          ignored: true,
          reason:
            "Join did not use a tracked invite link.",
        },
        {
          status: 200,
        }
      );
    }

    const supabaseUrl =
      process.env
        .NEXT_PUBLIC_SUPABASE_URL;

    const serviceRoleKey =
      process.env
        .SUPABASE_SERVICE_ROLE_KEY;

    if (
      !supabaseUrl ||
      !serviceRoleKey
    ) {
      console.error(
        "TELEGRAM WEBHOOK ERROR: Missing Supabase environment variables"
      );

      return NextResponse.json(
        {
          ok: false,
          error:
            "Database is not configured.",
        },
        {
          status: 500,
        }
      );
    }

    const supabase =
      createClient(
        supabaseUrl,
        serviceRoleKey,
        {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
          },
        }
      );

    /*
     * نحدد المتدربة من رابط الدعوة.
     * ونقرأ أيضًا آخر حساب Telegram
     * سبق أن ارتبط بها.
     */
    const {
      data: member,
      error: memberError,
    } = await supabase
      .from("profiles")
      .select(`
        id,
        telegram_access_enabled,
        telegram_access_status,
        telegram_trial_days,
        telegram_joined_at,
        telegram_last_user_id
      `)
      .eq(
        "telegram_invite_link",
        inviteLink
      )
      .eq(
        "role",
        "trainee"
      )
      .maybeSingle();

    if (memberError) {
      console.error(
        "TELEGRAM MEMBER LOOKUP ERROR:",
        memberError
      );

      return NextResponse.json(
        {
          ok: false,
          error:
            "Could not find member.",
        },
        {
          status: 500,
        }
      );
    }

    if (!member) {
      return NextResponse.json(
        {
          ok: true,
          ignored: true,
          reason:
            "Invite link is not assigned to a member.",
        },
        {
          status: 200,
        }
      );
    }

    if (
      !member.telegram_access_enabled
    ) {
      return NextResponse.json(
        {
          ok: true,
          ignored: true,
          reason:
            "Telegram access is disabled for this member.",
        },
        {
          status: 200,
        }
      );
    }

    if (
      member.telegram_joined_at
    ) {
      return NextResponse.json(
        {
          ok: true,
          ignored: true,
          reason:
            "Telegram trial was already activated.",
        },
        {
          status: 200,
        }
      );
    }

    /* =====================================================
       حماية التجديد بنفس الحساب
    ===================================================== */

    const lastTelegramUserId =
      String(
        member.telegram_last_user_id ||
          ""
      ).trim();

    /*
     * إذا سبق ربط حساب Telegram
     * وكانت محاولة الانضمام الآن
     * من حساب مختلف:
     *
     * 1- نخرج الحساب الغريب.
     * 2- نلغي الرابط.
     * 3- نقفل صلاحية الرابط في النظام.
     */
    if (
      lastTelegramUserId &&
      lastTelegramUserId !==
        telegramUserId
    ) {
      console.warn(
        "TELEGRAM ACCOUNT MISMATCH:",
        {
          profileId:
            member.id,

          expectedTelegramUserId:
            lastTelegramUserId,

          receivedTelegramUserId:
            telegramUserId,
        }
      );

      try {
        await removeTelegramUser(
          telegramUserId
        );
      } catch (removeError) {
        console.error(
          "TELEGRAM UNAUTHORIZED USER REMOVE ERROR:",
          removeError
        );
      }

      const inviteRevoked =
        await revokeTelegramInviteLink(
          inviteLink
        );

      const {
        error: lockError,
      } = await supabase
        .from("profiles")
        .update({
          telegram_access_enabled:
            false,

          telegram_access_status:
            "locked",

          telegram_invite_link:
            null,

          telegram_joined_at:
            null,

          telegram_expires_at:
            null,

          updated_at:
            new Date()
              .toISOString(),
        })
        .eq(
          "id",
          member.id
        );

      if (lockError) {
        console.error(
          "TELEGRAM MISMATCH LOCK ERROR:",
          lockError
        );
      }

      return NextResponse.json(
        {
          ok: true,
          activated: false,
          rejected: true,
          reason:
            "Telegram account does not match the previously linked account.",
          inviteRevoked,
        },
        {
          status: 200,
        }
      );
    }

    /* =====================================================
       تفعيل التجربة / التجديد
    ===================================================== */

    const {
      error: activateError,
    } = await supabase.rpc(
      "activate_telegram_trial",
      {
        p_profile_id:
          member.id,

        p_telegram_user_id:
          telegramUserId,
      }
    );

    if (activateError) {
      console.error(
        "TELEGRAM TRIAL ACTIVATE ERROR:",
        activateError
      );

      /*
       * حماية إضافية:
       * قاعدة البيانات نفسها أيضًا
       * تتحقق من تطابق الحساب.
       */
      const mismatch =
        String(
          activateError.message ||
            ""
        ).includes(
          "Telegram account does not match"
        );

      if (mismatch) {
        try {
          await removeTelegramUser(
            telegramUserId
          );
        } catch (removeError) {
          console.error(
            "TELEGRAM RPC MISMATCH REMOVE ERROR:",
            removeError
          );
        }

        await revokeTelegramInviteLink(
          inviteLink
        );

        await supabase
          .from("profiles")
          .update({
            telegram_access_enabled:
              false,

            telegram_access_status:
              "locked",

            telegram_invite_link:
              null,

            telegram_joined_at:
              null,

            telegram_expires_at:
              null,

            updated_at:
              new Date()
                .toISOString(),
          })
          .eq(
            "id",
            member.id
          );

        return NextResponse.json(
          {
            ok: true,
            activated: false,
            rejected: true,
            reason:
              "Telegram account mismatch.",
          },
          {
            status: 200,
          }
        );
      }

      return NextResponse.json(
        {
          ok: false,
          error:
            "Could not activate Telegram trial.",
        },
        {
          status: 500,
        }
      );
    }

    /*
     * بعد نجاح الدخول وبدء العداد
     * نلغي رابط الدعوة فورًا.
     */
    const inviteRevoked =
      await revokeTelegramInviteLink(
        inviteLink
      );

    console.log(
      "TELEGRAM TRIAL ACTIVATED:",
      {
        profileId:
          member.id,

        telegramUserId,

        inviteLink,

        inviteRevoked,
      }
    );

    return NextResponse.json(
      {
        ok: true,
        activated: true,
        inviteRevoked,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    console.error(
      "TELEGRAM WEBHOOK UNEXPECTED ERROR:",
      error
    );

    return NextResponse.json(
      {
        ok: false,
        error:
          "Internal server error.",
      },
      {
        status: 500,
      }
    );
  }
}
