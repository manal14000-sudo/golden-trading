import { NextResponse } from "next/server";
import webpush from "web-push";

import { createClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";

export async function POST() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json(
        {
          error: "غير مصرح",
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
          error: "هذه الخاصية للمدرب فقط",
        },
        {
          status: 403,
        }
      );
    }

    const publicKey =
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

    const privateKey =
      process.env.VAPID_PRIVATE_KEY;

    const subject =
      process.env.VAPID_SUBJECT;

    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL;

    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (
      !publicKey ||
      !privateKey ||
      !subject ||
      !supabaseUrl ||
      !serviceRoleKey
    ) {
      return NextResponse.json(
        {
          error:
            "إعدادات التنبيهات أو Supabase غير مكتملة",
        },
        {
          status: 500,
        }
      );
    }

    webpush.setVapidDetails(
      subject,
      publicKey,
      privateKey
    );

    const adminSupabase =
      createAdminClient(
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
      data: subscriptions,
      error: subscriptionsError,
    } = await adminSupabase
      .from("push_subscriptions")
      .select(
        "id, endpoint, p256dh, auth"
      );

    if (subscriptionsError) {
      console.error(
        "Push subscriptions read error:",
        subscriptionsError
      );

      return NextResponse.json(
        {
          error:
            "تعذر قراءة أجهزة التنبيهات",
        },
        {
          status: 500,
        }
      );
    }

    if (
      !subscriptions ||
      subscriptions.length === 0
    ) {
      return NextResponse.json(
        {
          error:
            "لا توجد أجهزة مسجلة للتنبيهات",
        },
        {
          status: 404,
        }
      );
    }

    const payload = JSON.stringify({
      title: "🔔 التداول الذهبي",
      body:
        "تم نجاح اختبار التنبيهات 🎉",
      url: "/dashboard",
    });

    let sent = 0;
    let failed = 0;

    for (const subscription of subscriptions) {
      try {
        await webpush.sendNotification(
          {
            endpoint:
              subscription.endpoint,
            keys: {
              p256dh:
                subscription.p256dh,
              auth:
                subscription.auth,
            },
          },
          payload
        );

        sent++;
      } catch (error) {
        failed++;

        console.error(
          "Test push send error:",
          error
        );
      }
    }

    return NextResponse.json({
      success: sent > 0,
      sent,
      failed,
      total: subscriptions.length,
    });
  } catch (error) {
    console.error(
      "Test push API error:",
      error
    );

    return NextResponse.json(
      {
        error:
          "حدث خطأ أثناء اختبار التنبيهات",
      },
      {
        status: 500,
      }
    );
  }
}
