import {
  NextRequest,
  NextResponse,
} from "next/server";

import { createClient } from "@supabase/supabase-js";
import { readEnforced } from "@/lib/membership/access";
import { isPaidActive } from "@/lib/membership/lock";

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
    throw new Error(
      result?.description ||
        `Telegram ${method} failed.`
    );
  }

  return result;
}

export async function GET(
  request: NextRequest
) {
  try {
    /*
     * حماية المسار:
     * عند إضافة Cron لاحقًا،
     * Vercel سيرسل CRON_SECRET.
     */
    const cronSecret =
      process.env.CRON_SECRET;

    const authorization =
      request.headers.get(
        "authorization"
      );

    if (
      cronSecret &&
      authorization !==
        `Bearer ${cronSecret}`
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

    const supabaseUrl =
      process.env
        .NEXT_PUBLIC_SUPABASE_URL;

    const serviceRoleKey =
      process.env
        .SUPABASE_SERVICE_ROLE_KEY;

    const chatId =
      process.env.TELEGRAM_CHAT_ID;

    if (
      !supabaseUrl ||
      !serviceRoleKey ||
      !chatId
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Server configuration is incomplete.",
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

    const now =
      new Date().toISOString();

    /*
     * نجلب فقط العضوات:
     * - المفعّل لهن Telegram
     * - حالتهن active
     * - لديهن Telegram User ID
     * - انتهى وقت التجربة
     */
    /*
     * ربط التليجرام بالعضوية:
     * - قبل بدء القفل: لا يُخرَج أحد.
     * - بعد بدء القفل: يُخرَج كل من ليس لديه عضوية مدفوعة سارية
     *   (العضويات الدائمة والسارية تبقى).
     */
    const lockActive = await readEnforced(supabase);

    const {
      data: activeMembers,
      error: loadError,
    } = await supabase
      .from("profiles")
      .select(`
        id,
        telegram_user_id,
        telegram_invite_link,
        telegram_expires_at,
        membership_type,
        subscription_end_date
      `)
      .eq("role", "trainee")
      .eq(
        "telegram_access_enabled",
        true
      )
      .eq(
        "telegram_access_status",
        "active"
      )
      .not(
        "telegram_user_id",
        "is",
        null
      )
      ;

    const expiredMembers = lockActive
      ? (activeMembers || []).filter(
          (member) =>
            !isPaidActive(
              member.membership_type,
              member.subscription_end_date
            )
        )
      : [];

    if (loadError) {
      throw new Error(
        "Could not load expired Telegram members: " +
          loadError.message
      );
    }

    const results: Array<{
      profileId: string;
      success: boolean;
      error?: string;
    }> = [];

    for (
      const member of
      expiredMembers || []
    ) {
      try {
        const telegramUserId =
          String(
            member.telegram_user_id
          ).trim();

        if (!telegramUserId) {
          continue;
        }

        /*
         * أولًا: إزالة العضوة من القناة.
         */
        await telegramRequest(
          "banChatMember",
          {
            chat_id: chatId,
            user_id:
              Number(
                telegramUserId
              ),
          }
        );

        /*
         * ثانيًا:
         * نلغي الحظر مباشرة.
         * ستظل خارج القناة،
         * لكنها تستطيع العودة لاحقًا
         * إذا جددت وحصلت على رابط جديد.
         */
        await telegramRequest(
          "unbanChatMember",
          {
            chat_id: chatId,
            user_id:
              Number(
                telegramUserId
              ),
            only_if_banned: true,
          }
        );

        /*
         * إذا كان لها رابط دعوة،
         * نحاول إلغاءه أيضًا.
         */
        if (
          member.telegram_invite_link
        ) {
          try {
            await telegramRequest(
              "revokeChatInviteLink",
              {
                chat_id: chatId,

                invite_link:
                  member
                    .telegram_invite_link,
              }
            );
          } catch (error) {
            console.error(
              "TELEGRAM INVITE REVOKE ERROR:",
              error
            );
          }
        }

        const {
          error: updateError,
        } = await supabase
          .from("profiles")
          .update({
            telegram_access_enabled:
              false,

            telegram_access_status:
              "expired",

            telegram_invite_link:
              null,

            updated_at:
              new Date()
                .toISOString(),
          })
          .eq(
            "id",
            member.id
          );

        if (updateError) {
          throw new Error(
            updateError.message
          );
        }

        results.push({
          profileId:
            member.id,

          success: true,
        });
      } catch (error) {
        console.error(
          "TELEGRAM EXPIRE MEMBER ERROR:",
          member.id,
          error
        );

        results.push({
          profileId:
            member.id,

          success: false,

          error:
            error instanceof Error
              ? error.message
              : "Unknown error",
        });
      }
    }

    return NextResponse.json({
      ok: true,

      checked:
        expiredMembers?.length ||
        0,

      results,
    });
  } catch (error) {
    console.error(
      "TELEGRAM EXPIRE ERROR:",
      error
    );

    return NextResponse.json(
      {
        ok: false,

        error:
          error instanceof Error
            ? error.message
            : "Internal server error.",
      },
      {
        status: 500,
      }
    );
  }
}
