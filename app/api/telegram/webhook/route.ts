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

async function revokeTelegramInviteLink(
  inviteLink: string
) {
  const botToken =
    process.env.TELEGRAM_BOT_TOKEN;

  const chatId =
    process.env.TELEGRAM_CHAT_ID;

  if (
    !botToken ||
    !chatId ||
    !inviteLink
  ) {
    console.error(
      "TELEGRAM INVITE REVOKE ERROR: Missing Telegram configuration."
    );

    return false;
  }

  try {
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
        "TELEGRAM INVITE REVOKE ERROR:",
        result
      );

      return false;
    }

    return true;
  } catch (error) {
    console.error(
      "TELEGRAM INVITE REVOKE UNEXPECTED ERROR:",
      error
    );

    return false;
  }
}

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
          error: "Invalid JSON body.",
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
      wasOutsideStatus(oldStatus) &&
      isJoinedStatus(newStatus);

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
        telegram_joined_at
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
     * بعد نجاح الانضمام وبدء العداد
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
