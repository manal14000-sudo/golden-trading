import {
  NextRequest,
  NextResponse,
} from "next/server";

import { createClient } from "@/lib/supabase/server";

export async function POST(
  request: NextRequest
) {
  try {
    const supabase =
      await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json(
        {
          ok: false,
          error: "يجب تسجيل الدخول أولًا.",
        },
        {
          status: 401,
        }
      );
    }

    const {
      data: profile,
      error: profileError,
    } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      profile.role !== "admin"
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "ليس لديك صلاحية تنفيذ هذا الإجراء.",
        },
        {
          status: 403,
        }
      );
    }

    const botToken =
      process.env.TELEGRAM_BOT_TOKEN;

    const webhookSecret =
      process.env.TELEGRAM_WEBHOOK_SECRET;

    if (
      !botToken ||
      !webhookSecret
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "متغيرات Telegram غير مكتملة في Vercel.",
        },
        {
          status: 500,
        }
      );
    }

    const origin =
      request.nextUrl.origin;

    const webhookUrl =
      `${origin}/api/telegram/webhook`;

    const telegramResponse =
      await fetch(
        `https://api.telegram.org/bot${botToken}/setWebhook`,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            url: webhookUrl,

            secret_token:
              webhookSecret,

            allowed_updates: [
              "chat_member",
            ],

            drop_pending_updates:
              true,
          }),

          cache: "no-store",
        }
      );

    const telegramResult =
      await telegramResponse.json();

    if (
      !telegramResponse.ok ||
      !telegramResult.ok
    ) {
      console.error(
        "TELEGRAM SET WEBHOOK ERROR:",
        telegramResult
      );

      return NextResponse.json(
        {
          ok: false,
          error:
            "تعذر ربط Telegram Webhook.",
          telegram:
            telegramResult,
        },
        {
          status: 500,
        }
      );
    }

    return NextResponse.json({
      ok: true,
      webhookUrl,
      telegram:
        telegramResult,
    });
  } catch (error) {
    console.error(
      "SET TELEGRAM WEBHOOK ERROR:",
      error
    );

    return NextResponse.json(
      {
        ok: false,
        error:
          "حدث خطأ أثناء ربط Telegram.",
      },
      {
        status: 500,
      }
    );
  }
}
