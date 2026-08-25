import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { SettingsActionButton } from "@/components/settings-action-button";

type PageProps = {
  searchParams?: Promise<{
    saved?: string;
  }>;
};

type MembershipType =
  | "silver"
  | "gold"
  | "diamond"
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

  const type =
    (profile.membership_type ||
      null) as MembershipType;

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
        </div>
      </section>
    </AppShell>
  );
}
