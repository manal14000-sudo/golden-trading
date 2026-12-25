import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { SettingsActionButton } from "@/components/settings-action-button";
import { SoundSettings } from "@/components/sound-settings";

type PageProps = {
  searchParams?: Promise<{
    saved?: string;
    theme_saved?: string;
  }>;
};

type MembershipType =
  | "silver"
  | "gold"
  | "diamond"
  | "courses"
  | null;

function membershipTypeLabel(
  type: MembershipType
) {
  switch (type) {
    case "silver":
      return "🥈 العضوية الفضية";
    case "gold":
      return "🥇 العضوية الذهبية";
    case "diamond":
      return "💎 العضوية الماسية";
    case "courses":
      return "📚 عضوية الدورات";
    default:
      return "غير محددة";
  }
}

function membershipTypeClass(
  type: MembershipType
) {
  switch (type) {
    case "silver":
      return "silver";
    case "gold":
      return "gold";
    case "diamond":
      return "diamond";
    case "courses":
      return "courses";
    default:
      return "unset";
  }
}

function subscriptionStatusLabel(
  status: string | null
) {
  return status === "active"
    ? "🟢 اشتراك نشط"
    : "🔴 اشتراك غير نشط";
}

function formatDate(
  value: string | null | undefined
) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value).slice(0, 10);
  }

  return new Intl.DateTimeFormat(
    "ar-SA-u-ca-gregory",
    {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "Asia/Riyadh",
    }
  ).format(date);
}

export default async function TraineeSettingsPage({
  searchParams,
}: PageProps) {
  const params = searchParams
    ? await searchParams
    : {};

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
    .select(`
      full_name,
      role,
      contact_phone,
      membership_type,
      membership_status,
      subscription_status,
      subscription_start_date,
      subscription_end_date,
      ui_theme,
      created_at
    `)
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile
  ) {
    throw new Error(
      "تعذر قراءة بيانات الحساب: " +
        (profileError?.message || "")
    );
  }

  if (profile.role === "admin") {
    redirect("/admin/settings");
  }

  if (
    profile.membership_status !==
      "approved" ||
    profile.subscription_status !==
      "active"
  ) {
    await supabase.auth.signOut();
    redirect(
      "/login?reason=membership"
    );
  }

  async function saveProfile(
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

    const fullName = String(
      formData.get("full_name") || ""
    ).trim();

    const contactPhone = String(
      formData.get("contact_phone") ||
        ""
    ).trim();

    if (!fullName) {
      throw new Error(
        "الاسم مطلوب."
      );
    }

    const { error } =
      await actionSupabase.rpc(
        "update_my_profile",
        {
          p_full_name: fullName,
          p_contact_phone:
            contactPhone,
        }
      );

    if (error) {
      throw new Error(
        "تعذر حفظ البيانات: " +
          error.message
      );
    }

    revalidatePath(
      "/dashboard/settings"
    );
    revalidatePath("/dashboard");

    redirect(
      "/dashboard/settings?saved=1"
    );
  }

  async function saveTheme(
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

    const uiTheme = String(
      formData.get("ui_theme") || "dark"
    ).trim();

    if (
      uiTheme !== "dark" &&
      uiTheme !== "light"
    ) {
      throw new Error(
        "خيار المظهر غير صالح."
      );
    }

    const { error } =
      await actionSupabase.rpc(
        "update_my_ui_theme",
        {
          p_ui_theme: uiTheme,
        }
      );

    if (error) {
      throw new Error(
        "تعذر حفظ المظهر: " +
          error.message
      );
    }

    revalidatePath(
      "/dashboard/settings"
    );
    revalidatePath("/dashboard");

    redirect(
      "/dashboard/settings?theme_saved=1"
    );
  }

  const type =
    (profile.membership_type ||
      null) as MembershipType;

  const currentTheme =
    profile.ui_theme === "light"
      ? "light"
      : "dark";

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "عضو"
      }
      role="trainee"
    >
      <section className="trainee-settings-page">
        <style>{`
          .trainee-settings-page {
            width: 100%;
            box-sizing: border-box;
            padding: 26px;
            direction: rtl;
          }

          .trainee-settings-hero {
            margin-bottom: 20px;
          }

          .trainee-settings-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: 34px;
          }

          .trainee-settings-hero p {
            margin: 8px 0 0;
            color: #aeb1b8;
            line-height: 1.8;
            font-size: 14px;
          }

          .trainee-settings-success {
            margin-bottom: 16px;
            padding: 12px 14px;
            border-radius: 12px;
            border: 1px solid rgba(105,229,140,.30);
            background: rgba(105,229,140,.07);
            color: #8ff0a8;
            font-size: 13px;
            font-weight: 900;
          }

          .trainee-settings-grid {
            display: grid;
            grid-template-columns:
              minmax(0,1.1fr)
              minmax(0,.9fr);
            gap: 18px;
            align-items: start;
          }

          .settings-card {
            border-radius: 16px;
            border:
              1px solid
              rgba(216,170,25,.20);
            background:
              rgba(255,255,255,.025);
            padding: 20px;
          }

          .settings-card h3 {
            margin: 0 0 16px;
            color: #f4d35e;
            font-size: 20px;
          }

          .settings-form-grid {
            display: grid;
            gap: 14px;
          }

          .settings-field {
            display: grid;
            gap: 7px;
            color: #e5e7eb;
            font-size: 13px;
            font-weight: 900;
          }

          .settings-input {
            width: 100%;
            box-sizing: border-box;
            min-height: 46px;
            border-radius: 10px;
            border: 1px solid #44391f;
            background: #0d0f13;
            color: #fff;
            padding: 10px 12px;
            outline: none;
            font-size: 14px;
          }

          .settings-input:focus {
            border-color: #d8aa19;
            box-shadow:
              0 0 0 3px
              rgba(216,170,25,.07);
          }

          .settings-readonly {
            opacity: .78;
            cursor: not-allowed;
            border-color: #30333a;
            background: #101216;
          }

          .settings-helper {
            color: #858a94;
            font-size: 11px;
            line-height: 1.7;
          }

          .settings-save {
            margin-top: 4px;
            min-height: 46px;
            padding: 0 22px;
            border-radius: 10px;
            border: 1px solid #80691f;
            background: #443613;
            color: #ffe16a;
            font-weight: 900;
            cursor: pointer;
            transition:
              transform .14s ease,
              background .18s ease,
              border-color .18s ease,
              color .18s ease,
              box-shadow .18s ease;
          }

          .settings-save:hover:not(:disabled) {
            background: #6b5318;
            border-color: #d8aa19;
            color: #fff0a6;
            transform: translateY(-1px);
            box-shadow:
              0 8px 22px
              rgba(216,170,25,.16);
          }

          .settings-save:active:not(:disabled) {
            transform:
              translateY(0)
              scale(.98);
          }

          .settings-save:disabled {
            opacity: .65;
            cursor: wait;
          }

          .membership-summary {
            display: grid;
            gap: 11px;
          }

          .membership-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 14px;
            min-height: 48px;
            padding: 10px 12px;
            box-sizing: border-box;
            border-radius: 11px;
            border:
              1px solid
              rgba(255,255,255,.07);
            background:
              rgba(255,255,255,.018);
          }

          .membership-row span {
            color: #9ca1aa;
            font-size: 12px;
            font-weight: 800;
          }

          .membership-row strong {
            color: #f2f2f2;
            font-size: 13px;
            text-align: left;
          }

          .membership-badge {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 34px;
            padding: 6px 11px;
            border-radius: 999px;
            font-size: 12px;
            font-weight: 1000;
          }

          .membership-badge.silver {
            color: #e2e5e9;
            border:
              1px solid
              rgba(210,215,222,.28);
            background:
              rgba(210,215,222,.07);
          }

          .membership-badge.gold {
            color: #f4d35e;
            border:
              1px solid
              rgba(244,211,94,.30);
            background:
              rgba(216,170,25,.07);
          }

          .membership-badge.diamond {
            color: #9fdcff;
            border:
              1px solid
              rgba(120,205,255,.30);
            background:
              rgba(80,180,235,.07);
          }

          .membership-badge.unset {
            color: #c2c5cb;
            border:
              1px solid
              rgba(255,255,255,.10);
            background:
              rgba(255,255,255,.03);
          }

          .settings-lock-note {
            margin-top: 14px;
            padding: 12px;
            border-radius: 11px;
            border:
              1px solid
              rgba(216,170,25,.12);
            background:
              rgba(216,170,25,.035);
            color: #9297a0;
            font-size: 11px;
            line-height: 1.8;
          }

          .theme-card {
            grid-column: 1 / -1;
          }

          .theme-intro {
            margin: -6px 0 16px;
            color: #aeb1b8;
            font-size: 12px;
            line-height: 1.8;
          }

          .theme-options {
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0,1fr));
            gap: 14px;
          }

          .theme-option {
            position: relative;
            display: block;
            cursor: pointer;
          }

          .theme-option input {
            position: absolute;
            opacity: 0;
            pointer-events: none;
          }

          .theme-option-box {
            display: grid;
            gap: 12px;
            min-height: 170px;
            padding: 14px;
            box-sizing: border-box;
            border-radius: 14px;
            border: 1px solid rgba(255,255,255,.10);
            background: rgba(255,255,255,.018);
            transition:
              transform .14s ease,
              border-color .18s ease,
              box-shadow .18s ease,
              background .18s ease;
          }

          .theme-option:hover
          .theme-option-box {
            transform: translateY(-2px);
            border-color: rgba(244,211,94,.35);
          }

          .theme-option input:checked +
          .theme-option-box {
            border-color: #f4d35e;
            box-shadow:
              0 0 0 3px rgba(244,211,94,.08),
              0 12px 28px rgba(0,0,0,.16);
          }

          .theme-option-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
          }

          .theme-option-title {
            color: #fff;
            font-size: 15px;
            font-weight: 1000;
          }

          .theme-option-check {
            color: #f4d35e;
            font-size: 11px;
            font-weight: 900;
            opacity: 0;
          }

          .theme-option input:checked +
          .theme-option-box
          .theme-option-check {
            opacity: 1;
          }

          .theme-preview {
            display: grid;
            grid-template-columns: 54px 1fr;
            gap: 9px;
            min-height: 92px;
            padding: 10px;
            border-radius: 11px;
            overflow: hidden;
          }

          .theme-preview.dark {
            background: #090b0f;
            border: 1px solid #3d321c;
          }

          .theme-preview.light {
            background: #ffffff;
            border: 1px solid #dce7e8;
          }

          .theme-preview-side {
            border-radius: 8px;
          }

          .theme-preview.dark
          .theme-preview-side {
            background:
              linear-gradient(
                180deg,
                #1a1b1f,
                #111216
              );
            border:
              1px solid rgba(244,211,94,.22);
          }

          .theme-preview.light
          .theme-preview-side {
            background: #cfeeed;
            border: 1px solid #9fd8d5;
          }

          .theme-preview-content {
            display: grid;
            grid-template-rows:
              16px 1fr 24px;
            gap: 7px;
          }

          .theme-preview-top,
          .theme-preview-main,
          .theme-preview-pill {
            border-radius: 7px;
          }

          .theme-preview.dark
          .theme-preview-top {
            background: #d8aa19;
          }

          .theme-preview.dark
          .theme-preview-main {
            background: #17191e;
            border: 1px solid #30333a;
          }

          .theme-preview.dark
          .theme-preview-pill {
            width: 58%;
            background: #443613;
            border: 1px solid #80691f;
          }

          .theme-preview.light
          .theme-preview-top {
            background: #70cfc8;
          }

          .theme-preview.light
          .theme-preview-main {
            background:
              linear-gradient(
                135deg,
                #edf9f8,
                #f5f9e3,
                #edf5ff
              );
            border: 1px solid #d6e9e7;
          }

          .theme-preview.light
          .theme-preview-pill {
            width: 58%;
            background: #dff4b8;
            border: 1px solid #bddc83;
          }

          .theme-description {
            margin: 0;
            color: #9ca1aa;
            font-size: 11px;
            line-height: 1.7;
          }

          .theme-save-wrap {
            margin-top: 14px;
          }

          /* =========================================
             LIGHT THEME — SETTINGS
             Richer Tiffany + stronger contrast
             ========================================= */

          .gt-theme-light .trainee-settings-page {
            color: #173033;
          }

          .gt-theme-light .trainee-settings-hero h2 {
            color: #185e5b !important;
          }

          .gt-theme-light .trainee-settings-hero p {
            color: #405c5f !important;
          }

          .gt-theme-light .trainee-settings-success {
            background: #d7ecdf !important;
            border-color: #8fc2a0 !important;
            color: #1f6542 !important;
          }

          .gt-theme-light .settings-card {
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #edf3f2
              ) !important;
            border-color: #8fbfbb !important;
            box-shadow:
              0 10px 24px
              rgba(24,94,91,.10);
          }

          .gt-theme-light .settings-card h3 {
            color: #185e5b !important;
          }

          .gt-theme-light .settings-field {
            color: #203f42 !important;
          }

          .gt-theme-light .settings-input {
            background: #ffffff !important;
            color: #102f32 !important;
            border-color: #86b8b4 !important;
          }

          .gt-theme-light .settings-input:focus {
            border-color: #2f8f8a !important;
            box-shadow:
              0 0 0 3px
              rgba(47,143,138,.14) !important;
          }

          .gt-theme-light .settings-readonly {
            background: #dfe9e8 !important;
            color: #465f62 !important;
            border-color: #adc9c6 !important;
          }

          .gt-theme-light .settings-helper {
            color: #536b6e !important;
          }

          .gt-theme-light .settings-save {
            background:
              linear-gradient(
                180deg,
                #2f8f8a,
                #185e5b
              ) !important;
            color: #ffffff !important;
            border-color: #185e5b !important;
            box-shadow:
              0 7px 18px
              rgba(24,94,91,.18);
          }

          .gt-theme-light .settings-save:hover:not(:disabled) {
            background:
              linear-gradient(
                180deg,
                #287f7b,
                #124c49
              ) !important;
            border-color: #124c49 !important;
            color: #ffffff !important;
          }

          .gt-theme-light .membership-row {
            background: #ffffff !important;
            border-color: #b4cecb !important;
          }

          .gt-theme-light .membership-row span {
            color: #3f5b5e !important;
          }

          .gt-theme-light .membership-row strong {
            color: #102f32 !important;
          }

          .gt-theme-light .membership-badge.silver {
            color: #46565d !important;
            border-color: #aebdc3 !important;
            background: #dde5e8 !important;
          }

          .gt-theme-light .membership-badge.gold {
            color: #5f4d12 !important;
            border-color: #c7af4f !important;
            background: #eadf96 !important;
          }

          .membership-badge.courses {
            color: #d7b8ff;
            border:
              1px solid
              rgba(190,150,255,.32);
            background:
              rgba(150,100,235,.07);
          }

          .gt-theme-light .membership-badge.courses {
            color: #5b3593 !important;
            border-color: #b9a0dd !important;
            background: #e7dcf6 !important;
          }

          .gt-theme-light .membership-badge.diamond {
            color: #245777 !important;
            border-color: #8bb9d4 !important;
            background: #cfe4f1 !important;
          }

          .gt-theme-light .membership-badge.unset {
            color: #465f62 !important;
            border-color: #b7cbc8 !important;
            background: #e5eeed !important;
          }

          .gt-theme-light .settings-lock-note {
            background: #e9edb8 !important;
            border-color: #c3ca71 !important;
            color: #50551f !important;
          }

          .gt-theme-light .theme-intro {
            color: #405c5f !important;
          }

          .gt-theme-light .theme-option-box {
            background: #ffffff !important;
            border-color: #9fc6c2 !important;
            box-shadow:
              0 7px 18px
              rgba(24,94,91,.08);
          }

          .gt-theme-light
          .theme-option:hover
          .theme-option-box {
            border-color: #5ca9a4 !important;
          }

          .gt-theme-light
          .theme-option input:checked +
          .theme-option-box {
            border-color: #2f8f8a !important;
            box-shadow:
              0 0 0 3px
              rgba(47,143,138,.14),
              0 10px 24px
              rgba(24,94,91,.10) !important;
          }

          .gt-theme-light .theme-option-title {
            color: #102f32 !important;
          }

          .gt-theme-light .theme-option-check {
            color: #185e5b !important;
          }

          .gt-theme-light .theme-description {
            color: #536b6e !important;
          }

          .gt-theme-light .theme-preview.light {
            background: #f3f7f6 !important;
            border-color: #86b8b4 !important;
          }

          .gt-theme-light
          .theme-preview.light
          .theme-preview-side {
            background: #8ecbc6 !important;
            border-color: #57aaa4 !important;
          }

          .gt-theme-light
          .theme-preview.light
          .theme-preview-top {
            background: #2f8f8a !important;
          }

          .gt-theme-light
          .theme-preview.light
          .theme-preview-main {
            background:
              linear-gradient(
                135deg,
                #cfe5e3,
                #e4e9a9,
                #cfe0ec
              ) !important;
            border-color: #aacdca !important;
          }

          .gt-theme-light
          .theme-preview.light
          .theme-preview-pill {
            background: #d5df8c !important;
            border-color: #aeb95d !important;
          }

          @media (max-width: 900px) {
            .trainee-settings-grid {
              grid-template-columns: 1fr;
            }
          }

          @media (max-width: 600px) {
            .trainee-settings-page {
              padding: 14px;
            }

            .trainee-settings-hero h2 {
              font-size: 27px;
            }

            .settings-card {
              padding: 16px;
            }

            .membership-row {
              align-items: flex-start;
              flex-direction: column;
            }

            .membership-row strong {
              text-align: right;
            }

            .theme-options {
              grid-template-columns: 1fr;
            }
          }
        `}</style>

        <div className="trainee-settings-hero">
          <h2>⚙️ إعدادات الحساب</h2>
          <p>
            يمكنك تعديل الاسم ورقم الجوال.
            بيانات العضوية والبريد الإلكتروني
            للعرض فقط.
          </p>
        </div>

        {params.saved === "1" ? (
          <div className="trainee-settings-success">
            ✅ تم حفظ بيانات الحساب بنجاح.
          </div>
        ) : null}

        {params.theme_saved === "1" ? (
          <div className="trainee-settings-success">
            ✅ تم حفظ اختيار المظهر بنجاح.
          </div>
        ) : null}

        <SoundSettings />

        <div className="trainee-settings-grid">
          <form
            action={saveProfile}
            className="settings-card"
          >
            <h3>👤 البيانات الشخصية</h3>

            <div className="settings-form-grid">
              <label className="settings-field">
                الاسم الكامل
                <input
                  name="full_name"
                  defaultValue={
                    profile.full_name || ""
                  }
                  maxLength={120}
                  required
                  className="settings-input"
                />
              </label>

              <label className="settings-field">
                رقم الجوال
                <input
                  name="contact_phone"
                  type="tel"
                  inputMode="tel"
                  defaultValue={
                    profile.contact_phone ||
                    ""
                  }
                  maxLength={30}
                  placeholder="05xxxxxxxx"
                  className="settings-input"
                />
              </label>

              <label className="settings-field">
                البريد الإلكتروني
                <input
                  type="email"
                  value={user.email || ""}
                  readOnly
                  disabled
                  className="settings-input settings-readonly"
                />
                <span className="settings-helper">
                  البريد الإلكتروني مرتبط
                  بالاشتراك ولا يمكن تغييره
                  من داخل الحساب. للتعديل
                  يرجى التواصل مع الإدارة.
                </span>
              </label>

              <SettingsActionButton
                pendingText="جاري حفظ البيانات..."
              >
                💾 حفظ البيانات
              </SettingsActionButton>
            </div>
          </form>

          <div className="settings-card">
            <h3>💎 بيانات العضوية</h3>

            <div className="membership-summary">
              <div className="membership-row">
                <span>نوع العضوية</span>
                <strong
                  className={`membership-badge ${membershipTypeClass(
                    type
                  )}`}
                >
                  {membershipTypeLabel(type)}
                </strong>
              </div>

              <div className="membership-row">
                <span>حالة الاشتراك</span>
                <strong>
                  {subscriptionStatusLabel(
                    profile.subscription_status
                  )}
                </strong>
              </div>

              <div className="membership-row">
                <span>
                  تاريخ الانضمام للمنصة
                </span>
                <strong>
                  {formatDate(
                    profile.created_at
                  )}
                </strong>
              </div>

              <div className="membership-row">
                <span>
                  بداية العضوية الحالية
                </span>
                <strong>
                  {formatDate(
                    profile.subscription_start_date
                  )}
                </strong>
              </div>

              <div className="membership-row">
                <span>
                  نهاية العضوية الحالية
                </span>
                <strong>
                  {formatDate(
                    profile.subscription_end_date
                  )}
                </strong>
              </div>
            </div>

            <div className="settings-lock-note">
              🔒 نوع العضوية وحالة الاشتراك
              وبداية ونهاية فترة العضوية
              يتم التحكم بها من الإدارة
              ولا يمكن تعديلها من هذا الحساب.
            </div>
          </div>

          <form
            action={saveTheme}
            className="settings-card theme-card"
          >
            <h3>🎨 مظهر المنصة</h3>

            <p className="theme-intro">
              اختيار المظهر المفضل لحسابك.
              سيتم حفظ اختيارك وربطه بحسابك.
            </p>

            <div className="theme-options">
              <label className="theme-option">
                <input
                  type="radio"
                  name="ui_theme"
                  value="dark"
                  defaultChecked={
                    currentTheme === "dark"
                  }
                />

                <span className="theme-option-box">
                  <span className="theme-option-header">
                    <span className="theme-option-title">
                      🌙 داكن
                    </span>
                    <span className="theme-option-check">
                      ✓ محدد
                    </span>
                  </span>

                  <span className="theme-preview dark">
                    <span className="theme-preview-side" />
                    <span className="theme-preview-content">
                      <span className="theme-preview-top" />
                      <span className="theme-preview-main" />
                      <span className="theme-preview-pill" />
                    </span>
                  </span>

                  <span className="theme-description">
                    التصميم الحالي بخلفية داكنة
                    وهوية ذهبية.
                  </span>
                </span>
              </label>

              <label className="theme-option">
                <input
                  type="radio"
                  name="ui_theme"
                  value="light"
                  defaultChecked={
                    currentTheme === "light"
                  }
                />

                <span className="theme-option-box">
                  <span className="theme-option-header">
                    <span className="theme-option-title">
                      ☀️ فاتح
                    </span>
                    <span className="theme-option-check">
                      ✓ محدد
                    </span>
                  </span>

                  <span className="theme-preview light">
                    <span className="theme-preview-side" />
                    <span className="theme-preview-content">
                      <span className="theme-preview-top" />
                      <span className="theme-preview-main" />
                      <span className="theme-preview-pill" />
                    </span>
                  </span>

                  <span className="theme-description">
                    خلفية بيضاء مع تيفني وألوان
                    باستيل باردة وهادئة.
                  </span>
                </span>
              </label>
            </div>

            <div className="theme-save-wrap">
              <SettingsActionButton
                pendingText="جاري حفظ المظهر..."
              >
                💾 حفظ المظهر
              </SettingsActionButton>
            </div>
          </form>
        </div>
      </section>
    </AppShell>
  );
}
