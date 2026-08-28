import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

export default async function TraineeShariaFilterPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select(
      "full_name, role, subscription_status, membership_status"
    )
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(
      "خطأ قراءة ملف المستخدم: " +
        profileError.message
    );
  }

  if (!profile) {
    throw new Error(
      "لم يتم العثور على ملف المستخدم."
    );
  }

  if (profile.role === "admin") {
    redirect("/admin");
  }

  const membershipStatus =
    profile.membership_status || "pending";

  const subscriptionStatus =
    profile.subscription_status || "inactive";

  if (
    membershipStatus !== "approved" ||
    subscriptionStatus !== "active"
  ) {
    await supabase.auth.signOut();

    const reason =
      membershipStatus === "pending"
        ? "pending"
        : membershipStatus === "rejected"
          ? "rejected"
          : membershipStatus === "suspended"
            ? "suspended"
            : "inactive";

    redirect(`/login?membership=${reason}`);
  }

  const {
    data: setting,
    error: settingError,
  } = await supabase
    .from("app_settings")
    .select("setting_value")
    .eq(
      "setting_key",
      "sharia_filter_url"
    )
    .maybeSingle();

  if (settingError) {
    throw new Error(
      "تعذر قراءة رابط فلتر شرعية الأسهم: " +
        settingError.message
    );
  }

  const currentUrl =
    setting?.setting_value ||
    "https://filterna.com/";

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "المتدربة"
      }
      role="trainee"
    >
      <section className="trainee-sharia-page">
        <style>{`
          .trainee-sharia-page {
            width: 100%;
            box-sizing: border-box;
            padding: 24px;
          }

          .sharia-hero {
            position: relative;
            overflow: hidden;
            padding: 25px;
            margin-bottom: 18px;
            border-radius: 19px;
            border:
              1px solid rgba(
                216,
                170,
                25,
                .28
              );
            background:
              radial-gradient(
                circle at 84% 0%,
                rgba(
                  216,
                  170,
                  25,
                  .15
                ),
                transparent 34%
              ),
              linear-gradient(
                180deg,
                #17191e,
                #0e1014
              );
            box-shadow:
              0 18px 40px
              rgba(0,0,0,.22);
          }

          .sharia-hero::after {
            content: "☪️";
            position: absolute;
            left: 24px;
            top: 7px;
            font-size: 78px;
            opacity: .05;
            pointer-events: none;
          }

          .sharia-hero h1 {
            margin: 0;
            color: #f4d35e;
            font-size:
              clamp(
                30px,
                4vw,
                42px
              );
            font-weight: 1000;
          }

          .sharia-hero p {
            max-width: 760px;
            margin: 9px 0 0;
            color: #c4c7cd;
            font-size: 15px;
            line-height: 1.9;
          }

          .sharia-card {
            max-width: 760px;
            padding: 22px;
            border-radius: 18px;
            border:
              1px solid rgba(
                216,
                170,
                25,
                .24
              );
            background:
              linear-gradient(
                180deg,
                rgba(
                  22,
                  24,
                  29,
                  .98
                ),
                rgba(
                  13,
                  15,
                  19,
                  .98
                )
              );
            box-shadow:
              0 14px 34px
              rgba(0,0,0,.18);
          }

          .sharia-card-icon {
            width: 58px;
            height: 58px;
            display: flex;
            align-items: center;
            justify-content: center;
            margin-bottom: 14px;
            border-radius: 16px;
            border:
              1px solid rgba(
                216,
                170,
                25,
                .26
              );
            background:
              rgba(
                216,
                170,
                25,
                .07
              );
            font-size: 27px;
          }

          .sharia-card h2 {
            margin: 0;
            color: #fff;
            font-size: 23px;
            font-weight: 1000;
          }

          .sharia-card p {
            margin: 9px 0 0;
            color: #b8bcc4;
            font-size: 13px;
            line-height: 1.85;
          }

          .sharia-open {
            width: fit-content;
            min-height: 46px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            box-sizing: border-box;
            margin-top: 18px;
            padding: 9px 18px;
            border-radius: 11px;
            border:
              1px solid rgba(
                105,
                229,
                140,
                .36
              );
            background:
              rgba(
                105,
                229,
                140,
                .09
              );
            color: #8ff0aa;
            text-decoration: none;
            font-size: 14px;
            font-weight: 1000;
            transition:
              transform .13s ease,
              background .18s ease,
              border-color .18s ease,
              box-shadow .18s ease;
          }

          .sharia-open:hover {
            transform:
              translateY(-1px);
            background:
              rgba(
                105,
                229,
                140,
                .14
              );
            border-color:
              rgba(
                105,
                229,
                140,
                .65
              );
            box-shadow:
              0 8px 22px
              rgba(
                105,
                229,
                140,
                .08
              );
          }

          .sharia-open:active {
            transform: scale(.97);
          }

          .sharia-note {
            margin-top: 18px;
            padding: 13px 14px;
            border-radius: 12px;
            border:
              1px solid rgba(
                120,
                183,
                255,
                .17
              );
            background:
              rgba(
                120,
                183,
                255,
                .045
              );
            color: #b9c5d6;
            font-size: 12px;
            line-height: 1.85;
          }

          /* LIGHT THEME — colors only */
          .gt-shell.gt-theme-light .trainee-sharia-page {
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light .sharia-hero {
            border-color: rgba(79,191,195,.30) !important;
            background:
              radial-gradient(
                circle at 84% 0%,
                rgba(79,191,195,.17),
                transparent 34%
              ),
              linear-gradient(
                135deg,
                #eef8f8,
                #f7fbfb 54%,
                #f3edd0
              ) !important;
            box-shadow:
              0 12px 28px rgba(47,127,134,.08) !important;
          }

          .gt-shell.gt-theme-light .sharia-hero h1 {
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .sharia-hero p {
            color: #385b60 !important;
          }

          .gt-shell.gt-theme-light .sharia-card {
            border-color: rgba(79,191,195,.22) !important;
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #f8fbfb
              ) !important;
            box-shadow:
              0 12px 28px rgba(47,127,134,.08) !important;
          }

          .gt-shell.gt-theme-light .sharia-card-icon {
            border-color: rgba(79,191,195,.28) !important;
            background:
              linear-gradient(
                135deg,
                #d8eff1,
                #bfe1e4
              ) !important;
          }

          .gt-shell.gt-theme-light .sharia-card h2 {
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light .sharia-card p {
            color: #526d72 !important;
          }

          .gt-shell.gt-theme-light .sharia-open {
            border-color: #82bd98 !important;
            background:
              linear-gradient(
                135deg,
                #dcefe4,
                #c8e6d3
              ) !important;
            color: #1f633f !important;
            box-shadow:
              0 6px 16px rgba(72,157,104,.08) !important;
          }

          .gt-shell.gt-theme-light .sharia-open:hover {
            background:
              linear-gradient(
                135deg,
                #cce9d6,
                #b9dfc7
              ) !important;
            border-color: #5da978 !important;
            box-shadow:
              0 8px 20px rgba(72,157,104,.12) !important;
          }

          .gt-shell.gt-theme-light .sharia-note {
            border-color: rgba(91,143,198,.24) !important;
            background:
              linear-gradient(
                135deg,
                #e5eff8,
                #d7e7f4
              ) !important;
            color: #42627f !important;
          }

          @media (
            max-width: 760px
          ) {
            .trainee-sharia-page {
              padding: 13px;
            }

            .sharia-hero {
              padding: 20px 17px;
            }

            .sharia-card {
              padding: 18px;
            }

            .sharia-open {
              width: 100%;
            }
          }
        `}</style>

        <div className="sharia-hero">
          <h1>
            ☪️ فلتر شرعية الأسهم
          </h1>

          <p>
            وصول سريع إلى أداة فحص شرعية
            الأسهم قبل اتخاذ قرار التداول.
          </p>
        </div>

        <div className="sharia-card">
          <div className="sharia-card-icon">
            ☪️
          </div>

          <h2>
            فحص شرعية السهم
          </h2>

          <p>
            اضغط على الزر للانتقال إلى
            موقع الفحص الشرعي المعتمد داخل
            المنصة.
          </p>

          <a
            href={currentUrl}
            target="_blank"
            rel="noreferrer"
            className="sharia-open"
          >
            ↗️ فتح فلتر شرعية الأسهم
          </a>

          <div className="sharia-note">
            ملاحظة: خدمة الفحص مقدمة عبر
            موقع خارجي، والنتائج والمعايير
            المعروضة تتبع الجهة المقدمة
            للخدمة.
          </div>
        </div>
      </section>
    </AppShell>
  );
}
