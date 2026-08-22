import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

export default async function AdminShariaFilterPage() {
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
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    profile.role !== "admin"
  ) {
    redirect("/dashboard");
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

  async function updateShariaFilterUrl(
    formData: FormData
  ) {
    "use server";

    const actionSupabase =
      await createClient();

    const {
      data: { user: actionUser },
      error: actionUserError,
    } =
      await actionSupabase.auth.getUser();

    if (
      actionUserError ||
      !actionUser
    ) {
      redirect("/login");
    }

    const {
      data: actionProfile,
      error: actionProfileError,
    } = await actionSupabase
      .from("profiles")
      .select("role")
      .eq("id", actionUser.id)
      .maybeSingle();

    if (
      actionProfileError ||
      !actionProfile ||
      actionProfile.role !== "admin"
    ) {
      throw new Error(
        "ليس لديك صلاحية تعديل الرابط."
      );
    }

    const url = String(
      formData.get("sharia_filter_url") || ""
    ).trim();

    if (!url) {
      throw new Error(
        "رابط الموقع مطلوب."
      );
    }

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(url);
    } catch {
      throw new Error(
        "الرابط غير صالح."
      );
    }

    if (
      parsedUrl.protocol !== "https:" &&
      parsedUrl.protocol !== "http:"
    ) {
      throw new Error(
        "يجب أن يبدأ الرابط بـ http:// أو https://"
      );
    }

    const {
      error,
    } = await actionSupabase
      .from("app_settings")
      .upsert(
        {
          setting_key:
            "sharia_filter_url",
          setting_value:
            parsedUrl.toString(),
          updated_at:
            new Date().toISOString(),
        },
        {
          onConflict:
            "setting_key",
        }
      );

    if (error) {
      throw new Error(
        "تعذر حفظ الرابط: " +
          error.message
      );
    }

    revalidatePath(
      "/admin/sharia-filter"
    );
    revalidatePath(
      "/dashboard/sharia-filter"
    );
  }

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "الإدارة"
      }
      role="admin"
    >
      <section className="sharia-page">
        <style>{`
          .sharia-page {
            width: 100%;
            box-sizing: border-box;
            padding: 26px;
          }

          .sharia-hero {
            margin-bottom: 18px;
          }

          .sharia-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(
              28px,
              3vw,
              40px
            );
          }

          .sharia-hero p {
            margin: 8px 0 0;
            color: #aeb1b8;
            line-height: 1.8;
          }

          .sharia-card {
            max-width: 760px;
            border-radius: 16px;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .22
              );
            background:
              linear-gradient(
                180deg,
                rgba(
                  255,
                  255,
                  255,
                  .025
                ),
                rgba(
                  255,
                  255,
                  255,
                  .012
                )
              );
            padding: 20px;
            box-shadow:
              0 12px 30px
              rgba(
                0,
                0,
                0,
                .16
              );
          }

          .sharia-card h3 {
            margin: 0 0 14px;
            color: #f4d35e;
            font-size: 20px;
          }

          .sharia-label {
            display: block;
            color: #f0f1f4;
            font-size: 14px;
            font-weight: 800;
          }

          .sharia-input {
            width: 100%;
            box-sizing: border-box;
            margin-top: 7px;
            padding: 12px 13px;
            border-radius: 10px;
            border:
              1px solid
              #4a3b20;
            background: #0d0f13;
            color: #fff;
            outline: none;
          }

          .sharia-input:focus {
            border-color: #d8aa19;
            box-shadow:
              0 0 0 2px
              rgba(
                216,
                170,
                25,
                .10
              );
          }

          .sharia-actions {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            margin-top: 14px;
          }

          .sharia-save,
          .sharia-open {
            min-height: 42px;
            padding: 0 18px;
            border-radius: 10px;
            font-weight: 900;
            cursor: pointer;
            text-decoration: none;
            display: inline-flex;
            align-items: center;
            justify-content: center;
          }

          .sharia-save {
            border:
              1px solid
              #80691f;
            background: #443613;
            color: #ffe16a;
          }

          .sharia-open {
            border:
              1px solid
              rgba(
                105,
                229,
                140,
                .30
              );
            background:
              rgba(
                105,
                229,
                140,
                .09
              );
            color: #8ff0aa;
          }

          .sharia-note {
            margin: 16px 0 0;
            padding: 12px 13px;
            border-radius: 11px;
            border:
              1px solid
              rgba(
                120,
                183,
                255,
                .18
              );
            background:
              rgba(
                120,
                183,
                255,
                .05
              );
            color: #b9c5d6;
            font-size: 12px;
            line-height: 1.8;
          }

          .sharia-current {
            margin-top: 18px;
            padding: 14px;
            border-radius: 12px;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .14
              );
            background:
              rgba(
                216,
                170,
                25,
                .025
              );
          }

          .sharia-current span {
            display: block;
            color: #9ea2aa;
            font-size: 12px;
            margin-bottom: 6px;
          }

          .sharia-current strong {
            color: #fff;
            font-size: 14px;
            word-break: break-all;
          }

          @media (
            max-width: 760px
          ) {
            .sharia-page {
              padding: 14px;
            }

            .sharia-card {
              padding: 16px;
            }

            .sharia-actions {
              display: grid;
              grid-template-columns: 1fr;
            }

            .sharia-save,
            .sharia-open {
              width: 100%;
              box-sizing: border-box;
            }
          }
        `}</style>

        <div className="sharia-hero">
          <h2>
            ☪️ فلتر شرعية الأسهم
          </h2>

          <p>
            إدارة رابط موقع الفحص الشرعي
            الذي سيتم فتحه للمتدربات.
          </p>
        </div>

        <div className="sharia-card">
          <h3>
            🔗 رابط موقع الفلترة
          </h3>

          <form
            action={updateShariaFilterUrl}
          >
            <label className="sharia-label">
              رابط الموقع
              <input
                name="sharia_filter_url"
                type="url"
                required
                defaultValue={
                  currentUrl
                }
                placeholder="https://filterna.com/"
                className="sharia-input"
              />
            </label>

            <div className="sharia-actions">
              <button
                type="submit"
                className="sharia-save"
              >
                💾 حفظ الرابط
              </button>

              <a
                href={currentUrl}
                target="_blank"
                rel="noreferrer"
                className="sharia-open"
              >
                ↗️ فتح فلتر شرعية الأسهم
              </a>
            </div>
          </form>

          <div className="sharia-current">
            <span>
              الرابط الحالي
            </span>
            <strong>
              {currentUrl}
            </strong>
          </div>

          <p className="sharia-note">
            ملاحظة: خدمة الفحص مقدمة عبر
            موقع خارجي، والنتائج والمعايير
            المعروضة تتبع الجهة المقدمة
            للخدمة.
          </p>
        </div>
      </section>
    </AppShell>
  );
}
