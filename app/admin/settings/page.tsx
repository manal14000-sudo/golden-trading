import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { SettingsActionButton } from "@/components/settings-action-button";
import { SoundSettings } from "@/components/sound-settings";

type SettingRow = {
  setting_key: string;
  setting_value: string;
};

type MembershipPlan = {
  id: string;
  plan_key: string;
  plan_name: string;
  price: number;
  duration_days: number;
  is_active: boolean;
  display_order: number;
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

  const {
    data: plansData,
    error: plansError,
  } = await supabase
    .from("membership_plans")
    .select(`
      id,
      plan_key,
      plan_name,
      price,
      duration_days,
      is_active,
      display_order
    `)
    .order("display_order", {
      ascending: true,
    });

  if (plansError) {
    throw new Error(
      "تعذر قراءة باقات العضوية: " +
        plansError.message
    );
  }

  const settings =
    (settingsData || []) as SettingRow[];

  const plans =
    (plansData || []) as MembershipPlan[];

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
    settingsMap.get(
      "telegram_channel_url"
    ) || "";

  const telegramVisible =
    settingsMap.get(
      "telegram_channel_visible"
    ) !== "false";

  const shariaFilterUrl =
    settingsMap.get(
      "sharia_filter_url"
    ) || "https://filterna.com/";

  const educationalNotice =
    settingsMap.get(
      "educational_notice"
    ) ||
    "المحتوى المعروض داخل المنصة لأغراض تعليمية وتدريبية.";

  const platformLogoPath =
    settingsMap.get(
      "platform_logo_path"
    ) || "/tiger-logo.png";

  const primaryColor =
    settingsMap.get(
      "brand_primary_color"
    ) || "#D8AA19";

  const backgroundColor =
    settingsMap.get(
      "brand_background_color"
    ) || "#090B0F";

  const marketDirection =
    settingsMap.get(
      "market_direction"
    ) || "positive";

  const marketMomentumType =
    settingsMap.get(
      "market_momentum_type"
    ) || "buy";

  const marketMomentumStrength =
    settingsMap.get(
      "market_momentum_strength"
    ) || "medium";

  const marketDirectionVisible =
    settingsMap.get(
      "market_direction_visible"
    ) !== "false";

  const marketDirectionUpdatedAt =
    settingsMap.get(
      "market_direction_updated_at"
    ) || "";

  async function saveGeneralSettings(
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
        setting_key:
          "telegram_channel_url",
        setting_value: String(
          formData.get(
            "telegram_channel_url"
          ) || ""
        ).trim(),
      },
      {
        setting_key:
          "telegram_channel_visible",
        setting_value:
          formData.get(
            "telegram_channel_visible"
          ) === "on"
            ? "true"
            : "false",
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
      {
        setting_key:
          "brand_primary_color",
        setting_value: String(
          formData.get(
            "brand_primary_color"
          ) || "#D8AA19"
        ).trim(),
      },
      {
        setting_key:
          "brand_background_color",
        setting_value: String(
          formData.get(
            "brand_background_color"
          ) || "#090B0F"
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

  async function saveMarketDirection(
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
        "ليس لديك صلاحية تعديل اتجاه السوق."
      );
    }

    const direction = String(
      formData.get("market_direction") ||
        "positive"
    );

    const momentumType = String(
      formData.get(
        "market_momentum_type"
      ) || "buy"
    );

    const momentumStrength = String(
      formData.get(
        "market_momentum_strength"
      ) || "medium"
    );

    const allowedDirections =
      new Set([
        "positive",
        "negative",
        "neutral",
      ]);

    const allowedMomentumTypes =
      new Set([
        "buy",
        "sell",
      ]);

    const allowedStrengths =
      new Set([
        "weak",
        "medium",
        "strong",
      ]);

    if (
      !allowedDirections.has(direction) ||
      !allowedMomentumTypes.has(
        momentumType
      ) ||
      !allowedStrengths.has(
        momentumStrength
      )
    ) {
      throw new Error(
        "إحدى قيم اتجاه السوق غير صالحة."
      );
    }

    const values = [
      {
        setting_key:
          "market_direction",
        setting_value: direction,
      },
      {
        setting_key:
          "market_momentum_type",
        setting_value:
          momentumType,
      },
      {
        setting_key:
          "market_momentum_strength",
        setting_value:
          momentumStrength,
      },
      {
        setting_key:
          "market_direction_visible",
        setting_value:
          formData.get(
            "market_direction_visible"
          ) === "on"
            ? "true"
            : "false",
      },
      {
        setting_key:
          "market_direction_updated_at",
        setting_value:
          new Date().toISOString(),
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
        "تعذر حفظ اتجاه السوق: " +
          error.message
      );
    }

    revalidatePath(
      "/admin/settings"
    );
    revalidatePath("/admin");
    revalidatePath("/dashboard");
  }

  async function saveMembershipPlan(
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
        "ليس لديك صلاحية تعديل العضويات."
      );
    }

    const planId = String(
      formData.get("plan_id") || ""
    ).trim();

    const planName = String(
      formData.get("plan_name") || ""
    ).trim();

    const price = Number(
      formData.get("price")
    );

    const durationDays = Number(
      formData.get("duration_days")
    );

    const isActive =
      formData.get("is_active") ===
      "on";

    if (!planId || !planName) {
      throw new Error(
        "بيانات العضوية غير مكتملة."
      );
    }

    if (
      Number.isNaN(price) ||
      price < 0
    ) {
      throw new Error(
        "سعر العضوية غير صالح."
      );
    }

    if (
      !Number.isInteger(
        durationDays
      ) ||
      durationDays < 1
    ) {
      throw new Error(
        "مدة العضوية غير صالحة."
      );
    }

    const { error } =
      await actionSupabase
        .from("membership_plans")
        .update({
          plan_name: planName,
          price,
          duration_days:
            durationDays,
          is_active: isActive,
          updated_at:
            new Date().toISOString(),
        })
        .eq("id", planId);

    if (error) {
      throw new Error(
        "تعذر حفظ بيانات العضوية: " +
          error.message
      );
    }

    revalidatePath(
      "/admin/settings"
    );
    revalidatePath("/dashboard");
  }

  async function uploadBrandLogo(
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
        "ليس لديك صلاحية تغيير الشعار."
      );
    }

    const file = formData.get(
      "brand_logo"
    );

    if (
      !(file instanceof File) ||
      file.size === 0
    ) {
      throw new Error(
        "يُرجى اختيار صورة للشعار أولًا."
      );
    }

    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "image/webp",
    ];

    if (
      !allowedTypes.includes(
        file.type
      )
    ) {
      throw new Error(
        "صيغة الشعار غير مدعومة. الصيغ المسموحة: PNG أو JPG أو WEBP."
      );
    }

    const maxSize =
      5 * 1024 * 1024;

    if (file.size > maxSize) {
      throw new Error(
        "حجم الشعار يجب ألا يتجاوز 5 MB."
      );
    }

    const extension =
      file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
        ? "webp"
        : "jpg";

    const storagePath =
      `logos/platform-${Date.now()}.${extension}`;

    const { error: uploadError } =
      await actionSupabase.storage
        .from("brand-assets")
        .upload(
          storagePath,
          file,
          {
            contentType: file.type,
            cacheControl: "3600",
            upsert: false,
          }
        );

    if (uploadError) {
      throw new Error(
        "تعذر رفع الشعار: " +
          uploadError.message
      );
    }

    const {
      data: publicUrlData,
    } = actionSupabase.storage
      .from("brand-assets")
      .getPublicUrl(
        storagePath
      );

    const publicUrl =
      publicUrlData.publicUrl;

    const { error: saveError } =
      await actionSupabase
        .from("app_settings")
        .upsert(
          {
            setting_key:
              "platform_logo_path",
            setting_value:
              publicUrl,
          },
          {
            onConflict:
              "setting_key",
          }
        );

    if (saveError) {
      throw new Error(
        "تم رفع الشعار لكن تعذر حفظ رابطه: " +
          saveError.message
      );
    }

    revalidatePath(
      "/admin/settings"
    );
    revalidatePath("/admin");
    revalidatePath("/dashboard");
  }

  async function restoreDefaultLogo() {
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
        "ليس لديك صلاحية تغيير الشعار."
      );
    }

    const { error } =
      await actionSupabase
        .from("app_settings")
        .upsert(
          {
            setting_key:
              "platform_logo_path",
            setting_value:
              "/tiger-logo.png",
          },
          {
            onConflict:
              "setting_key",
          }
        );

    if (error) {
      throw new Error(
        "تعذر استعادة الشعار الافتراضي: " +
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

          .settings-section {
            margin-bottom: 18px;
            border-radius: 16px;
            border:
              1px solid
              rgba(216,170,25,.20);
            background:
              rgba(255,255,255,.02);
            padding: 20px;
          }

          .settings-section h3 {
            margin: 0 0 14px;
            color: #f4d35e;
            font-size: 20px;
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
            transition: transform .14s ease, background .18s ease,
              border-color .18s ease, color .18s ease, box-shadow .18s ease;
          }

          .settings-save:hover:not(:disabled) {
            background: #6b5318;
            border-color: #d8aa19;
            color: #fff0a6;
            transform: translateY(-1px);
            box-shadow: 0 8px 22px rgba(216,170,25,.16);
          }

          .settings-save:active:not(:disabled) {
            transform: translateY(0) scale(.98);
          }

          .settings-save:disabled {
            opacity: .65;
            cursor: wait;
          }

          .settings-check {
            display: flex;
            align-items: center;
            gap: 9px;
            color: #e4e6eb;
            font-size: 13px;
            font-weight: 800;
          }

          .settings-check input {
            width: 17px;
            height: 17px;
          }

          .settings-logo-preview {
            width: 88px;
            height: 88px;
            object-fit: contain;
            border-radius: 50%;
            border:
              1px solid
              rgba(216,170,25,.42);
            background: #0c0e12;
            padding: 6px;
          }

          .settings-brand-row {
            display: flex;
            align-items: center;
            gap: 16px;
            flex-wrap: wrap;
          }

          .settings-color-row {
            display: grid;
            grid-template-columns:
              repeat(2,minmax(0,1fr));
            gap: 12px;
          }

          .settings-color-box {
            display: grid;
            gap: 7px;
          }

          .settings-color-box input[type="color"] {
            width: 100%;
            height: 44px;
            border: 0;
            background: transparent;
            padding: 0;
            cursor: pointer;
          }

          .plans-grid {
            display: grid;
            grid-template-columns:
              repeat(3,minmax(0,1fr));
            gap: 14px;
          }

          .plan-card {
            border-radius: 14px;
            border:
              1px solid
              rgba(216,170,25,.16);
            background:
              linear-gradient(
                180deg,
                rgba(255,255,255,.025),
                rgba(255,255,255,.012)
              );
            padding: 16px;
          }

          .plan-card h4 {
            margin: 0 0 12px;
            color: #f4d35e;
            font-size: 18px;
          }

          .plan-card .settings-field {
            margin-bottom: 10px;
          }

          .settings-logo-actions {
            display: grid;
            gap: 10px;
          }

          .settings-logo-upload {
            display: grid;
            gap: 4px;
          }

          .settings-file-input {
            width: 100%;
            box-sizing: border-box;
            border-radius: 10px;
            border:
              1px solid #44391f;
            background: #0d0f13;
            color: #d9dce2;
            padding: 10px;
          }

          .settings-file-input::file-selector-button {
            margin-left: 10px;
            border: 1px solid #80691f;
            border-radius: 8px;
            background: #443613;
            color: #ffe16a;
            padding: 8px 12px;
            font-weight: 900;
            cursor: pointer;
            transition: background .18s ease, border-color .18s ease, color .18s ease;
          }

          .settings-file-input::file-selector-button:hover {
            background: #6b5318;
            border-color: #d8aa19;
            color: #fff0a6;
          }

          .settings-secondary {
            min-height: 42px;
            width: 100%;
            border-radius: 10px;
            border: 1px solid #3e4148;
            background: #17191e;
            color: #d1d4da;
            font-weight: 900;
            cursor: pointer;
            transition: transform .14s ease, background .18s ease,
              border-color .18s ease, color .18s ease, box-shadow .18s ease;
          }

          .settings-secondary:hover:not(:disabled) {
            background: #23262c;
            border-color: #6b7079;
            color: #fff;
            transform: translateY(-1px);
            box-shadow: 0 8px 20px rgba(0,0,0,.22);
          }

          .settings-secondary:active:not(:disabled) {
            transform: translateY(0) scale(.98);
          }

          .settings-secondary:disabled {
            opacity: .65;
            cursor: wait;
          }

          .settings-current-logo {
            margin-top: 10px;
            padding: 10px 11px;
            border-radius: 10px;
            border:
              1px solid
              rgba(216,170,25,.12);
            background:
              rgba(216,170,25,.025);
          }

          .settings-current-logo span {
            display: block;
            color: #8e939d;
            font-size: 10px;
            margin-bottom: 5px;
          }

          .settings-current-logo strong {
            display: block;
            color: #dfe2e7;
            font-size: 11px;
            word-break: break-all;
          }

          .market-preview {
            margin-top: 16px;
            padding: 16px;
            border-radius: 14px;
            border: 1px solid rgba(216,170,25,.22);
            background:
              linear-gradient(
                180deg,
                rgba(216,170,25,.055),
                rgba(255,255,255,.015)
              );
          }

          .market-preview-title {
            color: #9fa5ae;
            font-size: 11px;
            font-weight: 900;
            margin-bottom: 8px;
          }

          .market-preview-direction {
            color: #f4d35e;
            font-size: 24px;
            font-weight: 1000;
          }

          .market-preview-momentum {
            margin-top: 6px;
            color: #e5e7eb;
            font-size: 13px;
            font-weight: 800;
          }

          .market-preview-date {
            margin-top: 10px;
            color: #8e939d;
            font-size: 11px;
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

          @media (max-width: 950px) {
            .plans-grid {
              grid-template-columns: 1fr;
            }
          }

          @media (max-width: 760px) {
            .settings-page {
              padding: 14px;
            }

            .settings-grid,
            .settings-color-row {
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
            إدارة الهوية، العضويات،
            قنوات التواصل، والإعدادات
            العامة للمنصة.
          </p>
        </div>

        <SoundSettings />

        <form id="general-settings-form" action={saveGeneralSettings}>
          <div className="settings-section">
            <h3>🎨 الهوية البصرية</h3>

            <div className="settings-brand-row">
              <img
                src={platformLogoPath}
                alt="شعار المنصة"
                className="settings-logo-preview"
              />

              <div
                style={{
                  flex: 1,
                  minWidth: 260,
                }}
              >
                <div className="settings-logo-actions">
                </div>
              </div>
            </div>
          </div>
        </form>

        <div className="settings-section">
          <h3>🖼️ تغيير الشعار</h3>
          <div className="settings-logo-actions">
                  <form
                    action={uploadBrandLogo}
                    className="settings-logo-upload"
                  >
                    <label className="settings-field">
                      رفع شعار جديد
                      <input
                        name="brand_logo"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        required
                        className="settings-file-input"
                      />
                    </label>

                    <SettingsActionButton
                      pendingText="جاري رفع الشعار..."
                      style={{ marginTop: 10 }}
                    >
                      ⬆️ رفع الشعار
                    </SettingsActionButton>
                  </form>

                  <form
                    action={restoreDefaultLogo}
                  >
                    <SettingsActionButton
                      pendingText="جاري الاستعادة..."
                      className="settings-secondary"
                    >
                      🐯 استعادة شعار النمر
                    </SettingsActionButton>
                  </form>

            <div className="settings-current-logo">
              <span>الشعار الحالي</span>
              <strong>{platformLogoPath}</strong>
            </div>
          </div>
        </div>

        <form action={saveGeneralSettings}>
          <div className="settings-section">
            <h3>🎨 بيانات وهوية المنصة</h3>
            <div
              className="settings-grid"
              style={{ marginTop: 15 }}
            >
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
            </div>

            <div
              className="settings-color-row"
              style={{ marginTop: 15 }}
            >
              <label className="settings-color-box">
                <span className="settings-field">
                  اللون الأساسي
                </span>
                <input
                  name="brand_primary_color"
                  type="color"
                  defaultValue={
                    primaryColor
                  }
                />
              </label>

              <label className="settings-color-box">
                <span className="settings-field">
                  لون الخلفية
                </span>
                <input
                  name="brand_background_color"
                  type="color"
                  defaultValue={
                    backgroundColor
                  }
                />
              </label>
            </div>

            <div className="settings-note">
              يمكنك رفع شعار جديد بصيغة
              PNG أو JPG أو WEBP وبحجم
              أقصى 5 MB. زر الاستعادة
              يعيد شعار النمر الافتراضي.
            </div>
          </div>

          <div className="settings-section">
            <h3>📱 Telegram</h3>

            <div className="settings-grid">
              <label className="settings-field full">
                رابط قناة التداول الذهبي
                <input
                  name="telegram_channel_url"
                  type="url"
                  defaultValue={
                    telegramUrl
                  }
                  placeholder="https://t.me/..."
                  className="settings-input"
                />
              </label>

              <label className="settings-check">
                <input
                  name="telegram_channel_visible"
                  type="checkbox"
                  defaultChecked={
                    telegramVisible
                  }
                />
                إظهار قناة Telegram
                للمتدربات
              </label>
            </div>
          </div>

          <div className="settings-section">
            <h3>🔗 إعدادات إضافية</h3>

            <div className="settings-grid">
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
          </div>

          <SettingsActionButton
            pendingText="جاري حفظ الإعدادات..."
          >
            💾 حفظ إعدادات المنصة
          </SettingsActionButton>
        </form>

        <form action={saveMarketDirection}>
          <div className="settings-section">
            <h3>📈 اتجاه السوق</h3>

            <div className="settings-grid">
              <label className="settings-field">
                اتجاه السوق
                <select
                  name="market_direction"
                  defaultValue={marketDirection}
                  className="settings-select"
                >
                  <option value="positive">
                    🟢 إيجابي
                  </option>
                  <option value="negative">
                    🔴 سلبي
                  </option>
                  <option value="neutral">
                    🟡 محايد
                  </option>
                </select>
              </label>

              <label className="settings-field">
                نوع الزخم
                <select
                  name="market_momentum_type"
                  defaultValue={
                    marketMomentumType
                  }
                  className="settings-select"
                >
                  <option value="buy">
                    📈 زخم شرائي
                  </option>
                  <option value="sell">
                    📉 زخم بيعي
                  </option>
                </select>
              </label>

              <label className="settings-field">
                قوة الزخم
                <select
                  name="market_momentum_strength"
                  defaultValue={
                    marketMomentumStrength
                  }
                  className="settings-select"
                >
                  <option value="weak">
                    ضعيف
                  </option>
                  <option value="medium">
                    متوسط
                  </option>
                  <option value="strong">
                    قوي
                  </option>
                </select>
              </label>

              <label className="settings-check">
                <input
                  name="market_direction_visible"
                  type="checkbox"
                  defaultChecked={
                    marketDirectionVisible
                  }
                />
                إظهار اتجاه السوق للمتدربات
              </label>
            </div>

            <div className="market-preview">
              <div className="market-preview-title">
                المعروض حاليًا
              </div>

              <div className="market-preview-direction">
                {marketDirection === "positive"
                  ? "إيجابي"
                  : marketDirection === "negative"
                    ? "سلبي"
                    : "محايد"}
              </div>

              <div className="market-preview-momentum">
                {marketMomentumType === "buy"
                  ? "زخم شرائي"
                  : "زخم بيعي"}{" "}
                {marketMomentumStrength === "strong"
                  ? "قوي"
                  : marketMomentumStrength === "weak"
                    ? "ضعيف"
                    : "متوسط"}
              </div>

              <div className="market-preview-date">
                آخر تحديث:{" "}
                {marketDirectionUpdatedAt
                  ? new Intl.DateTimeFormat(
                      "ar-SA",
                      {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone:
                          "Asia/Riyadh",
                      }
                    ).format(
                      new Date(
                        marketDirectionUpdatedAt
                      )
                    )
                  : "لم يتم التحديث بعد"}
              </div>
            </div>

            <SettingsActionButton
              pendingText="جاري حفظ اتجاه السوق..."
              style={{ marginTop: 16 }}
            >
              💾 حفظ اتجاه السوق
            </SettingsActionButton>

            <div className="settings-note">
              عند كل حفظ يتم تسجيل تاريخ ووقت
              التحديث تلقائيًا، حتى تعرف المتدربة
              متى تم تحرير اتجاه السوق.
            </div>
          </div>
        </form>

        <div className="settings-section">
          <h3>💎 إعدادات العضويات</h3>

          <div className="plans-grid">
            {plans.map((plan) => (
              <form
                key={plan.id}
                action={saveMembershipPlan}
                className="plan-card"
              >
                <input
                  type="hidden"
                  name="plan_id"
                  value={plan.id}
                />

                <h4>
                  {plan.plan_name}
                </h4>

                <label className="settings-field">
                  اسم العضوية
                  <input
                    name="plan_name"
                    defaultValue={
                      plan.plan_name
                    }
                    className="settings-input"
                  />
                </label>

                <label className="settings-field">
                  السعر
                  <input
                    name="price"
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={
                      plan.price
                    }
                    className="settings-input"
                  />
                </label>

                <label className="settings-field">
                  المدة بالأيام
                  <input
                    name="duration_days"
                    type="number"
                    min="1"
                    step="1"
                    defaultValue={
                      plan.duration_days
                    }
                    className="settings-input"
                  />
                </label>

                <label className="settings-check">
                  <input
                    name="is_active"
                    type="checkbox"
                    defaultChecked={
                      plan.is_active
                    }
                  />
                  العضوية مفعلة
                </label>

                <SettingsActionButton
                  pendingText="جاري حفظ العضوية..."
                  style={{ width: "100%" }}
                >
                  💾 حفظ العضوية
                </SettingsActionButton>
              </form>
            ))}
          </div>
        </div>
      </section>
    </AppShell>
  );
}
