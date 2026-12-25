import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

type PageProps = {
  searchParams: Promise<{
    sent?: string;
    error?: string;
  }>;
};

export default async function TelegramTestPage({
  searchParams,
}: PageProps) {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "admin") {
    redirect("/dashboard");
  }

  const params = await searchParams;

  async function sendTelegramTest() {
    "use server";

    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      redirect("/login");
    }

    const { data: adminProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (!adminProfile || adminProfile.role !== "admin") {
      redirect("/dashboard");
    }

    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
      redirect(
        `/admin/telegram-test?error=${encodeURIComponent(
          "متغيرات Telegram غير موجودة في Vercel."
        )}`
      );
    }

    const text = [
      "✅ اختبار ربط منصة التداول الذهبي",
      "",
      "تم الاتصال بقناة Telegram بنجاح.",
      "🚀 الإرسال من منصة Golden Trading يعمل.",
      "",
      "هذا تنبيه تجريبي فقط.",
    ].join("\n");

    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          chat_id: chatId,
          text,
        }),
        cache: "no-store",
      }
    );

    const result = await response.json();

    if (!response.ok || !result?.ok) {
      console.error("TELEGRAM TEST ERROR:", result);

      redirect(
        `/admin/telegram-test?error=${encodeURIComponent(
          result?.description ||
            "فشل إرسال رسالة الاختبار إلى Telegram."
        )}`
      );
    }

    redirect("/admin/telegram-test?sent=1");
  }

  return (
    <AppShell
      name={profile.full_name || user.email || "الإدارة"}
      role="admin"
    >
      <section
        style={{
          padding: 24,
          maxWidth: 760,
          margin: "0 auto",
          direction: "rtl",
        }}
      >
        <div
          style={{
            border: "1px solid rgba(216,170,25,.32)",
            borderRadius: 18,
            padding: 24,
            background: "rgba(255,255,255,.02)",
          }}
        >
          <h1
            style={{
              color: "#f4d35e",
              marginTop: 0,
            }}
          >
            ✈️ اختبار Telegram
          </h1>

          <p
            style={{
              color: "#b7bac2",
              lineHeight: 1.9,
            }}
          >
            الضغط على الزر مرة واحدة يرسل رسالة اختبار من المنصة
            إلى قناة التداول الذهبي.
          </p>

          {params.sent === "1" ? (
            <div
              style={{
                marginBottom: 16,
                padding: 12,
                borderRadius: 10,
                color: "#7ef29c",
                border: "1px solid rgba(80,210,115,.3)",
                background: "rgba(60,180,90,.08)",
              }}
            >
              ✅ تم إرسال رسالة الاختبار إلى Telegram.
            </div>
          ) : null}

          {params.error ? (
            <div
              style={{
                marginBottom: 16,
                padding: 12,
                borderRadius: 10,
                color: "#ff9999",
                border: "1px solid rgba(255,100,100,.3)",
                background: "rgba(180,40,40,.09)",
              }}
            >
              ❌ {params.error}
            </div>
          ) : null}

          <form action={sendTelegramTest}>
            <button
              type="submit"
              style={{
                width: "100%",
                maxWidth: 360,
                padding: "13px 18px",
                borderRadius: 11,
                border: "1px solid #d8aa19",
                background: "#d8aa19",
                color: "#111",
                fontSize: 16,
                fontWeight: 900,
                cursor: "pointer",
              }}
            >
              📨 إرسال رسالة اختبار للقناة
            </button>
          </form>
        </div>
      </section>
    </AppShell>
  );
}
