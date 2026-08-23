import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

type SettingRow = {
  setting_key: string;
  setting_value: string;
};

export default async function AdminSettingsPage() {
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
    data: settingsData,
    error: settingsError,
  } = await supabase
    .from("app_settings")
    .select("setting_key, setting_value");

  if (settingsError) {
    throw new Error(
      "تعذر قراءة إعدادات المنصة: " +
        settingsError.message
    );
  }

  const settings =
    (settingsData || []) as SettingRow[];

  const settingsMap = new Map(
    settings.map((item) => [
      item.setting_key,
      item.setting_value,
    ])
  );

  const platformName =
    settingsMap.get("platform_name") ||
    "التداول الذهبي";

  const welcomeText =
    settingsMap.get("welcome_text") ||
    "مرحبًا بك في منصة التداول الذهبي";

  const registrationStatus =
    settingsMap.get(
      "registration_status"
    ) || "open";

  const telegramUrl =
    settingsMap.get("telegram_url") || "";

  const shariaFilterUrl =
    settingsMap.get(
      "sharia_filter_url"
    ) || "https://filterna.com/";

  const educationalNotice =
    settingsMap.get(
      "educational_notice"
    ) ||
    "المحتوى المعروض داخل المنصة لأغراض تعليمية وتدريبية.";

  async function saveSettings(
    formData: FormData
  ) {
    "use server";

    const actionSupabase =
      await createClient();

    const {
      data: { user: actionUser },
    } =
      await actionSupabase.auth.getUser();

    if (!actionUser) {
      redirect("/login");
    }

    const {
      data: actionProfile,
    } = await actionSupabase
      .from("profiles")
      .select("role")
      .eq("id", actionUser.id)
      .maybeSingle();

    if (
      !actionProfile ||
      actionProfile.role !== "admin"
    ) {
      throw new Error(
        "ليس لديك صلاحية تعديل الإعدادات."
      );
    }

    const values = [
      {
        setting_key: "platform_name",
        setting_value: String(
          formData.get("platform_name") ||
            ""
        ).trim(),
      },
      {
        setting_key: "welcome_text",
        setting_value: String(
          formData.get("welcome_text") ||
            ""
        ).trim(),
      },
      {
        setting_key:
          "registration_status",
        setting_value: String(
          formData.get(
            "registration_status"
          ) || "open"
        ),
      },
      {
        setting_key: "telegram_url",
        setting_value: String(
          formData.get("telegram_url") ||
            ""
        ).trim(),
      },
      {
        setting_key:
          "sharia_filter_url",
        setting_value: String(
          formData.get(
            "sharia_filter_url"
          ) || ""
        ).trim(),
      },
      {
        setting_key:
          "educational_notice",
        setting_value: String(
          formData.get(
            "educational_notice"
          ) || ""
        ).trim(),
      },
    ];

    const { error } =
      await actionSupabase
        .from("app_settings")
        .upsert(values, {
          onConflict: "setting_key",
        });

    if (error) {
      throw new Error(
        "تعذر حفظ الإعدادات: " +
          error.message
      );
    }

    revalidatePath(
      "/admin/settings"
    );
    revalidatePath("/admin");
    revalidatePath("/dashboard");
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
      <section className="settings-page">
        <style>{`
          .settings-page {
            width: 100%;
            box-sizing: border-box;
            padding: 26px;
          }

          .settings-title {
            margin-bottom: 20px;
          }

          .settings-title h2 {
            margin: 0;
            color: #f4d35e;
            font-size: 36px;
          }

          .settings-title p {
            color: #aeb1b8;
            line-height: 1.8;
          }

          .settings-card {
            max-width: 850px;
            padding: 20px;
            border-radius: 16px;
            border:
              1px solid
              rgba(216,170,25,.20);
            background:
              rgba(255,255,255,.02);
          }

          .settings-grid {
            display: grid;
            grid-template-columns:
              repeat(2,minmax(0,1fr));
            gap: 15px;
          }

          .settings-field {
            display: grid;
            gap: 7px;
            color: #e5e7eb;
            font-size: 13px;
            font-weight: 800;
          }

          .settings-field.full {
            grid-column: 1 / -1;
          }

          .settings-input,
          .settings-select,
          .settings-textarea {
            width: 100%;
            box-sizing: border-box;
            border-radius: 10px;
            border:
              1px solid #44391f;
            background: #0d0f13;
            color: white;
            padding: 11px 12px;
            outline: none;
          }

          .settings-textarea {
            min-height: 105px;
            resize: vertical;
          }

          .settings-input:focus,
          .settings-select:focus,
          .settings-textarea:focus {
            border-color: #d8aa19;
          }

          .settings-save {
            margin-top: 18px;
            min-height: 44px;
            padding: 0 22px;
            border-radius: 10px;
            border: 1px solid #80691f;
            background: #443613;
            color: #ffe16a;
            font-weight: 900;
            cursor: pointer;
          }

          .settings-note {
            margin-top: 14px;
            padding: 12px;
            border-radius: 10px;
            background:
              rgba(216,170,25,.05);
            color: #9499a3;
            font-size: 11px;
            line-height: 1.8;
          }

          @media (max-width: 760px) {
            .settings-page {
              padding: 14px;
            }

            .settings-grid {
              grid-template-columns: 1fr;
            }

            .settings-field.full {
              grid-column: auto;
            }
          }
        `}</style>

        <div className="settings-title">
          <h2>⚙️ الإعدادات</h2>
          <p>
            إدارة الإعدادات العامة
            لمنصة التداول الذهبي.
          </p>
        </div>

        <div className="settings-card">
          <form action={saveSettings}>
            <div className="settings-grid">
              <label className="settings-field">
                اسم المنصة
                <input
                  name="platform_name"
                  defaultValue={
                    platformName
                  }
                  className="settings-input"
                />
              </label>

              <label className="settings-field">
                حالة التسجيل
                <select
                  name="registration_status"
                  defaultValue={
                    registrationStatus
                  }
                  className="settings-select"
                >
                  <option value="open">
                    🟢 التسجيل مفتوح
                  </option>

                  <option value="closed">
                    🔴 التسجيل مغلق
                  </option>
                </select>
              </label>

              <label className="settings-field full">
                رسالة الترحيب
                <input
                  name="welcome_text"
                  defaultValue={
                    welcomeText
                  }
                  className="settings-input"
                />
              </label>

              <label className="settings-field full">
                رابط Telegram
                <input
                  name="telegram_url"
                  type="url"
                  defaultValue={
                    telegramUrl
                  }
                  placeholder="https://t.me/..."
                  className="settings-input"
                />
              </label>

              <label className="settings-field full">
                رابط فلتر شرعية الأسهم
                <input
                  name="sharia_filter_url"
                  type="url"
                  defaultValue={
                    shariaFilterUrl
                  }
                  className="settings-input"
                />
              </label>

              <label className="settings-field full">
                التنبيه التعليمي
                <textarea
                  name="educational_notice"
                  defaultValue={
                    educationalNotice
                  }
                  className="settings-textarea"
                />
              </label>
            </div>

            <button
              type="submit"
              className="settings-save"
            >
              💾 حفظ الإعدادات
            </button>
          </form>

          <div className="settings-note">
            هذه الإعدادات محفوظة في
            Supabase ويمكننا لاحقًا ربط
            اسم المنصة ورسالة الترحيب
            وحالة التسجيل بواجهات الموقع
            تلقائيًا.
          </div>
        </div>
      </section>
    </AppShell>
  );
}
