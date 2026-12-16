import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { AdminActionButton } from "@/components/admin-action-button";
import { MembersHorizontalScroll } from "@/components/members-horizontal-scroll";
import { CopyTelegramLinkButton } from "@/components/copy-telegram-link-button";

import {
  updateMembership,
  updateAllMemberships,
  updateMemberExpiry,
  updateMembershipType,
  updateTelegramAccess,
  updateTelegramTrialDays,
  updateAutoApprove,
  openTelegramForAllActive,
} from "./actions";
import {
  AUTO_APPROVE_SETTING_KEY,
  formatAutoApproveUntil,
  isAutoApproveActive,
  readAutoApproveSetting,
  riyadhToday,
} from "@/lib/membership/auto-approve";

type Member = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  telegram_username: string | null;

  membership_status: string | null;
  subscription_status: string | null;
  subscription_start_date: string | null;
  subscription_end_date: string | null;

  created_at: string | null;

  membership_type:
    | "silver"
    | "gold"
    | "diamond"
    | "courses"
    | null;

  /* =========================
     Telegram
  ========================= */

  telegram_access_enabled: boolean;
  telegram_trial_days: number;
  telegram_access_status: string | null;
  telegram_user_id: string | null;
  telegram_invite_link: string | null;
  telegram_joined_at: string | null;
  telegram_expires_at: string | null;
};

type PageProps = {
  searchParams?: Promise<{
    q?: string;
    status?: string;
  }>;
};

function dateOnly(
  value: string | null | undefined
) {
  return value
    ? String(value).slice(0, 10)
    : "";
}

function displayDate(
  value: string | null | undefined
) {
  if (!value) return "—";

  const raw = dateOnly(value);

  const parsed = new Date(
    `${raw}T12:00:00`
  );

  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(
    "ar-SA-u-ca-gregory",
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).format(parsed);
}

function displayDateTime(
  value: string | null | undefined
) {
  if (!value) return "—";

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(
    "ar-SA-u-ca-gregory",
    {
      timeZone: "Asia/Riyadh",
      weekday: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }
  ).format(parsed);
}

function todayRiyadh() {
  return new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Asia/Riyadh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).format(new Date());
}

function isExpired(
  value: string | null | undefined
) {
  const end = dateOnly(value);

  return Boolean(
    end &&
    end < todayRiyadh()
  );
}

/* =========================
   Telegram helpers
========================= */

function telegramStatusLabel(
  member: Member
) {
  if (!member.telegram_access_enabled) {
    return "🔒 مقفلة";
  }

  switch (
    member.telegram_access_status
  ) {
    case "waiting":
      return "🟡 بانتظار الانضمام";

    case "active":
      return "🟢 نشطة";

    case "expired":
      return "🔴 منتهية";

    case "locked":
      return "🔒 مقفلة";

    default:
      return "🔓 مفتوحة";
  }
}

function telegramStatusClass(
  member: Member
) {
  if (!member.telegram_access_enabled) {
    return "telegram-status locked";
  }

  switch (
    member.telegram_access_status
  ) {
    case "waiting":
      return "telegram-status waiting";

    case "active":
      return "telegram-status active";

    case "expired":
      return "telegram-status expired";

    default:
      return "telegram-status unlocked";
  }
}

function telegramDaysRemaining(
  value: string | null
) {
  if (!value) return null;

  const expiry = new Date(value);

  if (
    Number.isNaN(expiry.getTime())
  ) {
    return null;
  }

  const now = new Date();

  const diff =
    expiry.getTime() -
    now.getTime();

  const days = Math.ceil(
    diff / (1000 * 60 * 60 * 24)
  );

  return Math.max(0, days);
}

/* ========================= */

function membershipLabel(
  status: string | null
) {
  switch (status) {
    case "pending":
      return "بانتظار الموافقة";

    case "approved":
      return "مقبولة";

    case "rejected":
      return "مرفوضة";

    case "suspended":
      return "موقوفة";

    default:
      return status || "—";
  }
}

function membershipClass(
  status: string | null
) {
  switch (status) {
    case "approved":
      return "member-status approved";

    case "rejected":
      return "member-status rejected";

    case "suspended":
      return "member-status suspended";

    default:
      return "member-status pending";
  }
}

function membershipTypeLabel(
  type: Member["membership_type"]
) {
  switch (type) {
    case "silver":
      return "🥈 فضية";

    case "gold":
      return "🥇 ذهبية";

    case "diamond":
      return "💎 ماسية";

    case "courses":
      return "📚 دورات فقط";

    default:
      return "— غير محددة";
  }
}

function membershipTypeClass(
  type: Member["membership_type"]
) {
  switch (type) {
    case "silver":
      return "membership-type silver";

    case "gold":
      return "membership-type gold";

    case "diamond":
      return "membership-type diamond";

    case "courses":
      return "membership-type courses";

    default:
      return "membership-type unset";
  }
}

export default async function MembersPage({
  searchParams,
}: PageProps) {
  const supabase =
    await createClient();

  const {
    data: { user },
    error: userError,
  } =
    await supabase.auth.getUser();

  if (
    userError ||
    !user
  ) {
    redirect("/login");
  }

  const {
    data: profile,
    error: profileError,
  } =
    await supabase
      .from("profiles")
      .select("full_name, role")
      .eq("id", user.id)
      .maybeSingle();

  if (profileError) {
    throw new Error(
      "خطأ قراءة ملف الإدارة: " +
        profileError.message
    );
  }

  if (!profile) {
    throw new Error(
      "لم يتم العثور على ملف الإدارة."
    );
  }

  if (
    profile.role !== "admin"
  ) {
    redirect("/dashboard");
  }

  /* =========================
     القبول التلقائي (فترة التسجيل التجريبي)
  ========================= */

  const { data: autoApproveSetting } =
    await supabase
      .from("app_settings")
      .select("setting_value")
      .eq(
        "setting_key",
        AUTO_APPROVE_SETTING_KEY
      )
      .maybeSingle();

  const autoApproveUntil =
    autoApproveSetting?.setting_value
      ? String(
          autoApproveSetting.setting_value
        )
      : "";

  const autoApproveActive =
    isAutoApproveActive(autoApproveUntil);

  // فحص: هل يقرأ الخادم الإعداد بنفس طريقة التسجيل؟
  const autoApproveServerCheck =
    await readAutoApproveSetting();

  const autoApproveToday = riyadhToday();

  const autoApproveDefaultDate = (() => {
    const d = new Date(
      `${autoApproveToday}T12:00:00+03:00`
    );
    d.setUTCDate(d.getUTCDate() + 3);
    return d.toISOString().slice(0, 10);
  })();

  /* =========================
     الأعضاء الأساسيون
  ========================= */

  const {
    data: rawMembers,
    error: membersError,
  } =
    await supabase.rpc(
      "admin_members"
    );

  if (membersError) {
    throw new Error(
      "تعذر قراءة بيانات الأعضاء: " +
        membersError.message
    );
  }

  const rawMemberList =
    (rawMembers || []) as Array<
      Omit<
        Member,
        | "created_at"
        | "telegram_access_enabled"
        | "telegram_trial_days"
        | "telegram_access_status"
        | "telegram_user_id"
        | "telegram_invite_link"
        | "telegram_joined_at"
        | "telegram_expires_at"
      >
    >;

  /*
   * نقرأ حقول Telegram مباشرة من profiles
   * حتى لا نحتاج الآن إلى تعديل
   * admin_members RPC.
   */

  const {
    data: profileRows,
    error: profileRowsError,
  } =
    await supabase
      .from("profiles")
      .select(`
        id,
        created_at,
        telegram_access_enabled,
        telegram_trial_days,
        telegram_access_status,
        telegram_user_id,
        telegram_invite_link,
        telegram_joined_at,
        telegram_expires_at
      `)
      .eq("role", "trainee");

  if (profileRowsError) {
    throw new Error(
      "تعذر قراءة إعدادات Telegram للأعضاء: " +
        profileRowsError.message
    );
  }

  const profileMap =
    new Map(
      (profileRows || []).map(
        (row) => [
          row.id,
          row,
        ]
      )
    );

  const members: Member[] =
    rawMemberList.map(
      (member) => {
        const extra =
          profileMap.get(
            member.id
          );

        return {
          ...member,

          created_at:
            extra?.created_at ||
            null,

          telegram_access_enabled:
            extra?.telegram_access_enabled ??
            false,

          telegram_trial_days:
            extra?.telegram_trial_days ??
            14,

          telegram_access_status:
            extra?.telegram_access_status ||
            "locked",

          telegram_user_id:
            extra?.telegram_user_id ||
            null,

          telegram_invite_link:
            extra?.telegram_invite_link ||
            null,

          telegram_joined_at:
            extra?.telegram_joined_at ||
            null,

          telegram_expires_at:
            extra?.telegram_expires_at ||
            null,
        };
      }
    );

  /* =========================
     البحث والفلترة
  ========================= */

  const params =
    (await searchParams) || {};

  const query =
    String(params.q || "")
      .trim()
      .toLowerCase();

  const telegramNotOpenedCount =
    members.filter(
      (member) =>
        member.membership_status ===
          "approved" &&
        member.subscription_status ===
          "active" &&
        !member.telegram_access_enabled &&
        !member.telegram_invite_link &&
        member.membership_type !== "courses"
    ).length;

  const statusFilter =
    String(
      params.status || "all"
    );

  const filteredMembers =
    members.filter(
      (member) => {
        const matchesSearch =
          !query ||
          [
            member.full_name,
            member.phone,
            member.email,
            member.telegram_username,
          ].some((value) =>
            String(value || "")
              .toLowerCase()
              .includes(query)
          );

        const expired =
          isExpired(
            member.subscription_end_date
          );

        let matchesStatus = true;

        if (
          statusFilter === "active"
        ) {
          matchesStatus =
            member.membership_status ===
              "approved" &&
            member.subscription_status ===
              "active" &&
            !expired;
        } else if (
          statusFilter === "pending"
        ) {
          matchesStatus =
            member.membership_status ===
            "pending";
        } else if (
          statusFilter === "expired"
        ) {
          matchesStatus =
            expired;
        } else if (
          statusFilter === "suspended"
        ) {
          matchesStatus =
            member.membership_status ===
            "suspended";
        } else if (
          statusFilter === "rejected"
        ) {
          matchesStatus =
            member.membership_status ===
            "rejected";
        }

        return (
          matchesSearch &&
          matchesStatus
        );
      }
    );

  /* =========================
     الإحصائيات
  ========================= */

  const totalMembers =
    members.length;

  const activeMembers =
    members.filter(
      (member) =>
        member.membership_status ===
          "approved" &&
        member.subscription_status ===
          "active" &&
        !isExpired(
          member.subscription_end_date
        )
    ).length;

  const pendingMembers =
    members.filter(
      (member) =>
        member.membership_status ===
        "pending"
    ).length;

  const expiredMembers =
    members.filter(
      (member) =>
        isExpired(
          member.subscription_end_date
        )
    ).length;

  /* ========================= */

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "الإدارة"
      }
      role="admin"
    >
      <section className="members-page">
        <style>{`
          .members-page {
            padding: 26px;
            width: 100%;
            box-sizing: border-box;
          }

          .members-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(27px, 3vw, 38px);
          }

          .members-hero p {
            margin: 8px 0 18px;
            color: #aeb1b8;
            line-height: 1.8;
          }

          .members-kpis {
            display: grid;
            grid-template-columns:
              repeat(4, minmax(0, 1fr));
            gap: 12px;
            margin-bottom: 18px;
          }

          .member-kpi {
            padding: 16px;
            border-radius: 14px;
            border:
              1px solid rgba(216,170,25,.19);
            background:
              rgba(255,255,255,.02);
          }

          .member-kpi span {
            display: block;
            color: #9ea2aa;
            font-size: 12px;
            margin-bottom: 7px;
          }

          .member-kpi strong {
            font-size: 27px;
          }

          .member-kpi.gold strong {
            color: #f4d35e;
          }

          .member-kpi.green strong {
            color: #69e58c;
          }

          .member-kpi.orange strong {
            color: #ffbd6b;
          }

          .member-kpi.red strong {
            color: #ff8a8a;
          }

          .members-card {
            border:
              1px solid rgba(216,170,25,.22);
            background:
              rgba(255,255,255,.018);
            border-radius: 16px;
            padding: 18px;
          }

          .members-tools {
            display: grid;
            grid-template-columns:
              minmax(240px, 1fr)
              220px
              auto;
            gap: 10px;
            align-items: end;
            margin-bottom: 16px;
          }

          .members-tools label {
            color: #d5d7dc;
            font-size: 12px;
            font-weight: 800;
          }

          .members-input,
          .members-select,
          .expiry-input {
            width: 100%;
            box-sizing: border-box;
            margin-top: 6px;
            padding: 10px 11px;
            color: #fff;
            background: #0d0f13;
            border: 1px solid #4a3b20;
            border-radius: 9px;
          }

          .members-search-button {
            min-height: 42px;
            padding: 9px 18px;
            border-radius: 9px;
            border: 1px solid #806821;
            background: #3b3012;
            color: #ffd84d;
            font-weight: 800;
            cursor: pointer;
          }

          .members-search-button:hover {
            filter: brightness(1.15);
          }

          .members-table-wrap {
            overflow-x: auto;
            overflow-y: visible;
            border-radius: 12px;
            border:
              1px solid rgba(255,255,255,.05);
          }

          .members-table {
            width: 100%;
            min-width: 2250px;
            border-collapse: collapse;
            text-align: center;
          }

          .members-table th {
            position: sticky;
            top: 0;
            z-index: 4;
            padding: 12px 9px;
            color: #f4d35e;
            font-size: 13px;
            white-space: nowrap;
            background:
              rgba(216,170,25,.075);
            border-bottom:
              1px solid #6c5820;
          }

          .members-table td {
            padding: 13px 9px;
            vertical-align: middle;
            border-bottom:
              1px solid rgba(255,255,255,.06);
            color: #e7e8eb;
            font-size: 13px;
          }

          .members-table tbody tr:hover {
            background:
              rgba(216,170,25,.035);
          }

          .member-name {
            color: #fff;
            font-weight: 800;
          }

          .member-contact {
            direction: ltr;
            unicode-bidi: plaintext;
            color: #c9cbd1;
          }

          .member-status {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 110px;
            padding: 6px 9px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 800;
          }

          .member-status.approved {
            color: #69e58c;
            background:
              rgba(50,180,90,.10);
            border:
              1px solid rgba(80,210,115,.24);
          }

          .member-status.pending {
            color: #f4d35e;
            background:
              rgba(216,170,25,.08);
            border:
              1px solid rgba(244,211,94,.24);
          }

          .member-status.rejected {
            color: #ff8a8a;
            background:
              rgba(190,50,50,.10);
            border:
              1px solid rgba(255,100,100,.24);
          }

          .member-status.suspended {
            color: #ffbd6b;
            background:
              rgba(190,120,40,.10);
            border:
              1px solid rgba(255,185,100,.24);
          }

          .member-sub-active {
            color: #69e58c;
            font-weight: 800;
          }

          .member-sub-inactive {
            color: #a3a6ad;
          }

          .member-expired {
            color: #ff8a8a;
            font-weight: 800;
          }

          .membership-type {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 92px;
            padding: 6px 9px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 900;
            white-space: nowrap;
          }

          .membership-type.silver {
            color: #e2e5e9;
            background:
              rgba(210,215,222,.08);
            border:
              1px solid rgba(210,215,222,.24);
          }

          .membership-type.gold {
            color: #f4d35e;
            background:
              rgba(216,170,25,.08);
            border:
              1px solid rgba(244,211,94,.28);
          }

          .membership-type.diamond {
            color: #9fdcff;
            background:
              rgba(80,180,235,.08);
            border:
              1px solid rgba(120,205,255,.28);
          }

          .membership-type.courses {
            color: #d7b8ff;
            background:
              rgba(150,100,235,.08);
            border:
              1px solid rgba(190,150,255,.30);
          }

          .membership-type.unset {
            color: #9ea2aa;
            background:
              rgba(255,255,255,.03);
            border:
              1px solid rgba(255,255,255,.09);
          }

          .membership-type-form {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
          }

          .membership-type-select {
            min-width: 112px;
            padding: 8px 9px;
            border-radius: 8px;
            border: 1px solid #4a3b20;
            background: #0d0f13;
            color: #fff;
            font-size: 12px;
            outline: none;
          }

          .membership-type-save {
            min-width: 36px;
            min-height: 36px;
            padding: 6px 8px;
            border-radius: 8px;
            border: 1px solid #6d5b26;
            background: #28210f;
            color: #f4d35e;
            cursor: pointer;
            font-weight: 900;
          }

          .member-actions {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
            justify-content: center;
            align-items: center;
          }

          .expiry-form {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            flex-wrap: wrap;
            min-width: 310px;
          }

          .expiry-input {
            min-width: 145px;
            margin-top: 0;
            color-scheme: dark;
          }

          .expiry-save {
            padding: 7px 9px;
            border-radius: 8px;
            border: 1px solid #6d5b26;
            background: #28210f;
            color: #f4d35e;
            cursor: pointer;
            font-weight: 800;
          }

          /* =========================
             Telegram
          ========================= */

          .telegram-cell {
            min-width: 190px;
          }

          .telegram-status {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 145px;
            padding: 7px 10px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 900;
            white-space: nowrap;
          }

          .telegram-status.locked {
            color: #a6a8ad;
            background:
              rgba(255,255,255,.04);
            border:
              1px solid rgba(255,255,255,.10);
          }

          .telegram-status.waiting {
            color: #ffd45c;
            background:
              rgba(216,170,25,.09);
            border:
              1px solid rgba(244,211,94,.28);
          }

          .telegram-status.active {
            color: #69e58c;
            background:
              rgba(50,180,90,.10);
            border:
              1px solid rgba(80,210,115,.28);
          }

          .telegram-status.expired {
            color: #ff8a8a;
            background:
              rgba(190,50,50,.10);
            border:
              1px solid rgba(255,100,100,.28);
          }

          .telegram-status.unlocked {
            color: #7edcff;
            background:
              rgba(60,170,220,.08);
            border:
              1px solid rgba(100,200,245,.24);
          }

          .telegram-details {
            min-width: 220px;
            display: flex;
            flex-direction: column;
            gap: 6px;
            text-align: right;
            direction: rtl;
          }

          .telegram-detail-line {
            display: flex;
            justify-content: space-between;
            gap: 12px;
            color: #c7cad0;
            font-size: 11px;
          }

          .telegram-detail-line strong {
            color: #f0f1f3;
          }

          .telegram-days-form {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            min-width: 175px;
          }

          .telegram-days-input {
            width: 75px;
            padding: 8px 7px;
            border-radius: 8px;
            border: 1px solid #4a3b20;
            background: #0d0f13;
            color: #fff;
            text-align: center;
            outline: none;
          }

          .telegram-small-save {
            min-height: 35px;
            padding: 7px 9px;
            border-radius: 8px;
            border: 1px solid #6d5b26;
            background: #28210f;
            color: #f4d35e;
            cursor: pointer;
            font-weight: 900;
          }

          .telegram-manage-form {
            min-width: 310px;
            display: flex;
            flex-direction: column;
            gap: 7px;
          }

          .telegram-link-input {
            width: 100%;
            box-sizing: border-box;
            direction: ltr;
            padding: 9px 10px;
            border-radius: 8px;
            border: 1px solid #4a3b20;
            background: #0d0f13;
            color: #fff;
            outline: none;
          }

          .telegram-buttons {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 7px;
          }

          .telegram-enable {
            flex: 1;
            padding: 8px 10px;
            border-radius: 8px;
            border:
              1px solid rgba(80,210,115,.35);
            background:
              rgba(40,145,75,.14);
            color: #78e99a;
            cursor: pointer;
            font-weight: 900;
          }

          .telegram-disable {
            flex: 1;
            padding: 8px 10px;
            border-radius: 8px;
            border:
              1px solid rgba(255,100,100,.32);
            background:
              rgba(150,35,35,.16);
            color: #ff9b9b;
            cursor: pointer;
            font-weight: 900;
          }

          .telegram-enable:hover,
          .telegram-disable:hover,
          .telegram-small-save:hover {
            filter: brightness(1.15);
          }

          .telegram-link-view {
            direction: ltr;
            unicode-bidi: plaintext;
            font-size: 10px;
            color: #84d8ff;
            max-width: 280px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }

          /* ========================= */

          .auto-approve-card {
            margin: 14px 0;
            padding: 16px 18px;
            border-radius: 16px;
            border: 1px solid rgba(212, 175, 55, 0.35);
            background: rgba(212, 175, 55, 0.05);
          }

          .auto-approve-card.is-on {
            border-color: rgba(62, 224, 143, 0.55);
            background: rgba(62, 224, 143, 0.06);
          }

          .auto-approve-head {
            display: flex;
            flex-wrap: wrap;
            justify-content: space-between;
            align-items: center;
            gap: 10px;
          }

          .auto-approve-title {
            font-weight: 900;
            font-size: 17px;
            color: #f4d35e;
          }

          .auto-approve-status {
            font-weight: 800;
            font-size: 14px;
          }

          .auto-approve-card.is-on .auto-approve-status {
            color: #7ff0b5;
          }

          .auto-approve-hint {
            margin: 8px 0 12px;
            font-size: 13px;
            opacity: 0.8;
            line-height: 1.8;
          }

          .auto-approve-actions {
            display: flex;
            flex-wrap: wrap;
            align-items: flex-end;
            gap: 12px;
          }

          .auto-approve-form {
            display: flex;
            flex-wrap: wrap;
            align-items: flex-end;
            gap: 10px;
          }

          .auto-approve-form label {
            display: grid;
            gap: 6px;
            font-size: 13px;
            font-weight: 800;
          }

          .auto-approve-form input[type="date"] {
            height: 42px;
            min-width: 170px;
            border-radius: 10px;
            border: 1px solid rgba(212, 175, 55, 0.4);
            background: #0d0f13;
            color: #fff;
            padding: 0 10px;
            font: inherit;
          }

          .members-bulk-actions {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            align-items: flex-start;
            margin: 0 0 16px;
            padding: 12px;
            border-radius: 12px;
            border:
              1px solid rgba(216,170,25,.16);
            background:
              rgba(216,170,25,.025);
          }

          .members-bulk-title {
            width: 100%;
            color: #f4d35e;
            font-size: 13px;
            font-weight: 900;
          }

          .bulk-confirm {
            position: relative;
          }

          .bulk-confirm summary {
            list-style: none;
            cursor: pointer;
            user-select: none;
            min-height: 40px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 8px 13px;
            border-radius: 9px;
            font-size: 12px;
            font-weight: 900;
          }

          .bulk-confirm summary::-webkit-details-marker {
            display: none;
          }

          .bulk-confirm.danger summary {
            color: #ff9b9b;
            background:
              rgba(150,35,35,.18);
            border:
              1px solid rgba(255,100,100,.35);
          }

          .bulk-confirm.success summary {
            color: #78e99a;
            background:
              rgba(40,145,75,.13);
            border:
              1px solid rgba(85,210,120,.28);
          }

          .bulk-confirm-panel {
            margin-top: 8px;
            width: min(360px, 90vw);
            padding: 12px;
            border-radius: 10px;
            background: #111318;
            border:
              1px solid rgba(255,255,255,.10);
            box-shadow:
              0 12px 28px rgba(0,0,0,.28);
          }

          .bulk-confirm-panel p {
            margin: 0 0 10px;
            color: #d7d9de;
            line-height: 1.7;
            font-size: 12px;
          }

          .member-registration {
            white-space: nowrap;
            color: #cfd1d7;
            font-size: 12px;
          }

          .empty-members {
            padding: 35px;
            text-align: center;
            color: #aeb1b8;
          }

          @media (max-width: 1100px) {
            .members-kpis {
              grid-template-columns:
                repeat(2, minmax(0, 1fr));
            }

            .members-tools {
              grid-template-columns:
                1fr 1fr;
            }

            .members-search-button {
              grid-column: 1 / -1;
            }
          }

          @media (max-width: 700px) {
            .members-page {
              padding: 14px;
            }

            .members-kpis,
            .members-tools {
              grid-template-columns: 1fr;
            }

            .members-search-button {
              grid-column: auto;
            }
          }
        `}</style>

        <div className="members-hero">
          <h2>
            👥 الأعضاء
          </h2>

          <p>
            إدارة عضويات المتدربين وحالة
            الاشتراك وقناة تنبيهات Telegram
            من مكان واحد.
          </p>
        </div>

        <div className="members-kpis">
          <div className="member-kpi gold">
            <span>
              إجمالي الأعضاء
            </span>

            <strong>
              {totalMembers}
            </strong>
          </div>

          <div className="member-kpi green">
            <span>
              الأعضاء النشطون
            </span>

            <strong>
              {activeMembers}
            </strong>
          </div>

          <div className="member-kpi orange">
            <span>
              بانتظار الموافقة
            </span>

            <strong>
              {pendingMembers}
            </strong>
          </div>

          <div className="member-kpi red">
            <span>
              الاشتراكات المنتهية
            </span>

            <strong>
              {expiredMembers}
            </strong>
          </div>
        </div>

        <div className="members-card">
          <form
            method="get"
            className="members-tools"
          >
            <label>
              البحث عن عضو

              <input
                name="q"
                defaultValue={
                  params.q || ""
                }
                className="members-input"
                placeholder="الاسم أو الجوال أو الإيميل أو Telegram"
              />
            </label>

            <label>
              فلترة الحالة

              <select
                name="status"
                defaultValue={
                  statusFilter
                }
                className="members-select"
              >
                <option value="all">
                  جميع الأعضاء
                </option>

                <option value="active">
                  النشطون
                </option>

                <option value="pending">
                  بانتظار الموافقة
                </option>

                <option value="expired">
                  المنتهية
                </option>

                <option value="suspended">
                  الموقوفة
                </option>

                <option value="rejected">
                  المرفوضة
                </option>
              </select>
            </label>

            <button
              type="submit"
              className="members-search-button"
            >
              🔎 بحث / فلترة
            </button>
          </form>

          <div
            className={`auto-approve-card ${
              autoApproveActive
                ? "is-on"
                : "is-off"
            }`}
          >
            <div className="auto-approve-head">
              <div className="auto-approve-title">
                ⚡ القبول التلقائي للعضويات
              </div>

              <div className="auto-approve-status">
                {autoApproveActive
                  ? `🟢 مفعّل حتى ${formatAutoApproveUntil(
                      autoApproveUntil
                    )}`
                  : "⚪ متوقف — التسجيلات الجديدة بانتظار موافقتك"}
              </div>
            </div>

            <div className="auto-approve-hint">
              {autoApproveServerCheck.error
                ? `⚠️ فحص الخادم: تعذّر قراءة الإعداد — ${autoApproveServerCheck.error}`
                : autoApproveServerCheck.active === autoApproveActive
                  ? "🔎 فحص الخادم: يقرأ الإعداد بشكل صحيح ✅"
                  : `⚠️ فحص الخادم يرى حالة مختلفة (${autoApproveServerCheck.until || "فارغ"})`}
            </div>

            <p className="auto-approve-hint">
              أثناء التشغيل تُقبل عضوية كل من يسجّل فورًا
              (مع بقاء تأكيد البريد مطلوبًا)، ويتوقف تلقائيًا
              بنهاية اليوم الذي تختارينه.
            </p>

            <div className="auto-approve-actions">
              <form
                action={updateAutoApprove}
                className="auto-approve-form"
              >
                <input
                  type="hidden"
                  name="auto_approve_mode"
                  value="on"
                />

                <label>
                  حتى نهاية يوم
                  <input
                    type="date"
                    name="auto_approve_until"
                    min={autoApproveToday}
                    defaultValue={
                      autoApproveActive
                        ? autoApproveUntil.slice(0, 10)
                        : autoApproveDefaultDate
                    }
                    required
                  />
                </label>

                <AdminActionButton
                  variant="success"
                  pendingText="جاري الحفظ..."
                >
                  {autoApproveActive
                    ? "💾 تحديث التاريخ"
                    : "▶️ تشغيل القبول التلقائي"}
                </AdminActionButton>
              </form>

              {autoApproveActive ? (
                <form action={updateAutoApprove}>
                  <input
                    type="hidden"
                    name="auto_approve_mode"
                    value="off"
                  />

                  <AdminActionButton
                    variant="danger"
                    pendingText="جاري الإيقاف..."
                  >
                    ⏹ إيقاف الآن
                  </AdminActionButton>
                </form>
              ) : null}
            </div>
          </div>

          <div className="members-bulk-actions">
            <div className="members-bulk-title">
              ⚙️ إجراءات جماعية
            </div>

            {telegramNotOpenedCount > 0 ? (
              <details className="bulk-confirm success">
                <summary>
                  🔓 فتح التليجرام لكل الأعضاء النشطين ({telegramNotOpenedCount})
                </summary>

                <div className="bulk-confirm-panel">
                  <p>
                    سيُنشأ رابط تليجرام خاص لكل عضو نشط
                    لم يُفتح له التليجرام بعد، ويظهر له في
                    المنصة. المدة تبدأ من دخوله القناة،
                    ثم يُقفل تلقائيًا.
                  </p>

                  <form action={openTelegramForAllActive}>
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 10,
                        fontWeight: 800,
                      }}
                    >
                      المدة
                      <input
                        type="number"
                        name="telegram_trial_days"
                        min={1}
                        max={365}
                        defaultValue={14}
                        style={{
                          width: 80,
                          height: 38,
                          borderRadius: 8,
                          border: "1px solid #4a3b20",
                          background: "#0d0f13",
                          color: "#fff",
                          textAlign: "center",
                          font: "inherit",
                        }}
                      />
                      يوم
                    </label>

                    <AdminActionButton
                      variant="success"
                      pendingText="جاري فتح التليجرام..."
                    >
                      نعم، افتح التليجرام لهم
                    </AdminActionButton>
                  </form>
                </div>
              </details>
            ) : null}

            <details className="bulk-confirm danger">
              <summary>
                ⏸ إيقاف عضوية الجميع
              </summary>

              <div className="bulk-confirm-panel">
                <p>
                  سيتم إيقاف جميع عضويات
                  المتدربين النشطين ومنع
                  دخولهم حتى تعيدي التفعيل.
                  الحساب الإداري لن يتأثر.
                </p>

                <form
                  action={
                    updateAllMemberships
                  }
                >
                  <input
                    type="hidden"
                    name="bulk_membership_action"
                    value="suspend_all"
                  />

                  <AdminActionButton
                    variant="danger"
                    pendingText="جاري إيقاف الجميع..."
                  >
                    نعم، إيقاف الجميع
                  </AdminActionButton>
                </form>
              </div>
            </details>

            <details className="bulk-confirm success">
              <summary>
                ▶️ إعادة تفعيل الجميع
              </summary>

              <div className="bulk-confirm-panel">
                <p>
                  سيعاد تفعيل الأعضاء الذين تم
                  إيقافهم، ولن يتم تغيير
                  العضويات المرفوضة.
                </p>

                <form
                  action={
                    updateAllMemberships
                  }
                >
                  <input
                    type="hidden"
                    name="bulk_membership_action"
                    value="reactivate_all"
                  />

                  <AdminActionButton
                    variant="success"
                    pendingText="جاري إعادة التفعيل..."
                  >
                    نعم، إعادة تفعيل الجميع
                  </AdminActionButton>
                </form>
              </div>
            </details>
          </div>

          {filteredMembers.length ===
          0 ? (
            <div className="empty-members">
              لا توجد نتائج مطابقة.
            </div>
          ) : (
            <MembersHorizontalScroll>
              <table className="members-table">
                <thead>
                  <tr>
                    <th>الاسم</th>
                    <th>الجوال</th>
                    <th>الإيميل</th>
                    <th>Telegram</th>

                    <th>
                      🔔 قناة التنبيهات
                    </th>

                    <th>
                      مدة Telegram
                    </th>

                    <th>
                      تفاصيل Telegram
                    </th>

                    <th>
                      إدارة Telegram
                    </th>

                    <th>
                      نوع العضوية
                    </th>

                    <th>
                      تعديل النوع
                    </th>

                    <th>
                      حالة العضوية
                    </th>

                    <th>
                      الاشتراك
                    </th>

                    <th>
                      تاريخ التسجيل
                    </th>

                    <th>
                      بداية العضوية
                    </th>

                    <th>
                      نهاية العضوية
                    </th>

                    <th>
                      تعديل فترة العضوية
                    </th>

                    <th>
                      الإجراء
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredMembers.map(
                    (member) => {
                      const expired =
                        isExpired(
                          member.subscription_end_date
                        );

                      const telegramRemaining =
                        telegramDaysRemaining(
                          member.telegram_expires_at
                        );

                      return (
                        <tr
                          key={
                            member.id
                          }
                        >
                          <td>
                            <span className="member-name">
                              {member.full_name ||
                                "متدرب"}
                            </span>
                          </td>

                          <td>
                            <span className="member-contact">
                              {member.phone ||
                                "—"}
                            </span>
                          </td>

                          <td>
                            <span className="member-contact">
                              {member.email ||
                                "—"}
                            </span>
                          </td>

                          <td>
                            <span className="member-contact">
                              {member.telegram_username ||
                                "—"}
                            </span>
                          </td>

                          {/* =====================
                              حالة Telegram
                          ===================== */}

                          <td className="telegram-cell">
                            <span
                              className={
                                telegramStatusClass(
                                  member
                                )
                              }
                            >
                              {telegramStatusLabel(
                                member
                              )}
                            </span>
                          </td>

                          {/* =====================
                              مدة التجربة
                          ===================== */}

                          <td>
                            <form
                              action={
                                updateTelegramTrialDays
                              }
                              className="telegram-days-form"
                            >
                              <input
                                type="hidden"
                                name="member_id"
                                value={
                                  member.id
                                }
                              />

                              <input
                                type="number"
                                name="telegram_trial_days"
                                min="1"
                                max="365"
                                defaultValue={
                                  member.telegram_trial_days ||
                                  14
                                }
                                className="telegram-days-input"
                                title="مدة Telegram بالأيام"
                              />

                              <span>
                                يوم
                              </span>

                              <button
                                type="submit"
                                className="telegram-small-save"
                                title="حفظ عدد الأيام"
                              >
                                💾
                              </button>
                            </form>
                          </td>

                          {/* =====================
                              تفاصيل Telegram
                          ===================== */}

                          <td>
                            <div className="telegram-details">
                              <div className="telegram-detail-line">
                                <span>
                                  الانضمام:
                                </span>

                                <strong>
                                  {displayDateTime(
                                    member.telegram_joined_at
                                  )}
                                </strong>
                              </div>

                              <div className="telegram-detail-line">
                                <span>
                                  الانتهاء:
                                </span>

                                <strong>
                                  {displayDateTime(
                                    member.telegram_expires_at
                                  )}
                                </strong>
                              </div>

                              <div className="telegram-detail-line">
                                <span>
                                  المتبقي:
                                </span>

                                <strong>
                                  {telegramRemaining ===
                                  null
                                    ? "—"
                                    : `${telegramRemaining} يوم`}
                                </strong>
                              </div>

                              {member.telegram_invite_link && (
                                <div
                                  className="telegram-link-view"
                                  title={
                                    member.telegram_invite_link
                                  }
                                >
                                  {
                                    member.telegram_invite_link
                                  }
                                </div>
                              )}
                            </div>
                          </td>

                          {/* =====================
                              إدارة Telegram
                          ===================== */}

                          <td>
                            <form
                              action={
                                updateTelegramAccess
                              }
                              className="telegram-manage-form"
                            >
                              <input
                                type="hidden"
                                name="member_id"
                                value={
                                  member.id
                                }
                              />

                              <input
                                type="hidden"
                                name="telegram_trial_days"
                                value={
                                  member.telegram_trial_days ||
                                  14
                                }
                              />

                              {member.telegram_invite_link ? (
                                <>
                                  <div
                                    className="telegram-link-input"
                                    title={member.telegram_invite_link}
                                    style={{
                                      cursor: "text",
                                      userSelect: "all",
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {member.telegram_invite_link}
                                  </div>

                                  <CopyTelegramLinkButton
                                    link={member.telegram_invite_link}
                                  />
                                </>
                              ) : (
                                <div
                                  className="telegram-link-input"
                                  style={{
                                    color: "#777",
                                    cursor: "default",
                                  }}
                                >
                                  لا يوجد رابط حاليًا
                                </div>
                              )}

                              <div className="telegram-buttons">
                                {!member.telegram_access_enabled ? (
                                  <button
                                    type="submit"
                                    name="telegram_action"
                                    value="enable"
                                    className="telegram-enable"
                                  >
                                    🔓 فتح
                                  </button>
                                ) : (
                                  <button
                                    type="submit"
                                    name="telegram_action"
                                    value="disable"
                                    className="telegram-disable"
                                  >
                                    🔒 قفل
                                  </button>
                                )}
                              </div>
                            </form>
                          </td>

                          {/* =====================
                              نوع العضوية
                          ===================== */}

                          <td>
                            <span
                              className={
                                membershipTypeClass(
                                  member.membership_type
                                )
                              }
                            >
                              {membershipTypeLabel(
                                member.membership_type
                              )}
                            </span>
                          </td>

                          <td>
                            <form
                              action={
                                updateMembershipType
                              }
                              className="membership-type-form"
                            >
                              <input
                                type="hidden"
                                name="member_id"
                                value={
                                  member.id
                                }
                              />

                              <select
                                name="membership_type"
                                defaultValue={
                                  member.membership_type ||
                                  ""
                                }
                                className="membership-type-select"
                              >
                                <option value="">
                                  غير محددة
                                </option>

                                <option value="silver">
                                  🥈 فضية
                                </option>

                                <option value="gold">
                                  🥇 ذهبية
                                </option>

                                <option value="diamond">
                                  💎 ماسية
                                </option>

                                <option value="courses">
                                  📚 دورات فقط
                                </option>
                              </select>

                              <button
                                type="submit"
                                className="membership-type-save"
                                title="حفظ نوع العضوية"
                              >
                                💾
                              </button>
                            </form>
                          </td>

                          <td>
                            <span
                              className={
                                membershipClass(
                                  member.membership_status
                                )
                              }
                            >
                              {membershipLabel(
                                member.membership_status
                              )}
                            </span>
                          </td>

                          <td>
                            <span
                              className={
                                member.subscription_status ===
                                "active"
                                  ? "member-sub-active"
                                  : "member-sub-inactive"
                              }
                            >
                              {member.subscription_status ===
                              "active"
                                ? "نشط"
                                : "غير نشط"}
                            </span>
                          </td>

                          <td>
                            <span className="member-registration">
                              {displayDateTime(
                                member.created_at
                              )}
                            </span>
                          </td>

                          <td>
                            <span>
                              {displayDate(
                                member.subscription_start_date
                              )}
                            </span>
                          </td>

                          <td>
                            <span
                              className={
                                expired
                                  ? "member-expired"
                                  : ""
                              }
                            >
                              {displayDate(
                                member.subscription_end_date
                              )}
                            </span>
                          </td>

                          <td>
                            <form
                              action={
                                updateMemberExpiry
                              }
                              className="expiry-form"
                            >
                              <input
                                type="hidden"
                                name="member_id"
                                value={
                                  member.id
                                }
                              />

                              <input
                                type="date"
                                name="subscription_start_date"
                                defaultValue={dateOnly(
                                  member.subscription_start_date
                                )}
                                className="expiry-input"
                                title="بداية العضوية"
                              />

                              <input
                                type="date"
                                name="subscription_end_date"
                                defaultValue={dateOnly(
                                  member.subscription_end_date
                                )}
                                className="expiry-input"
                                title="نهاية العضوية"
                              />

                              <button
                                type="submit"
                                className="expiry-save"
                                title="حفظ فترة العضوية"
                              >
                                💾
                              </button>
                            </form>
                          </td>

                          <td>
                            <div className="member-actions">
                              {member.membership_status !==
                                "approved" && (
                                <form
                                  action={
                                    updateMembership
                                  }
                                >
                                  <input
                                    type="hidden"
                                    name="member_id"
                                    value={
                                      member.id
                                    }
                                  />

                                  <input
                                    type="hidden"
                                    name="membership_action"
                                    value={
                                      member.membership_status ===
                                      "suspended"
                                        ? "reactivate"
                                        : "approve"
                                    }
                                  />

                                  <AdminActionButton
                                    variant="success"
                                    pendingText={
                                      member.membership_status ===
                                      "suspended"
                                        ? "جاري إعادة التفعيل..."
                                        : "جاري القبول..."
                                    }
                                  >
                                    {member.membership_status ===
                                    "suspended"
                                      ? "▶️ إعادة تفعيل"
                                      : "✅ قبول"}
                                  </AdminActionButton>
                                </form>
                              )}

                              {member.membership_status ===
                                "pending" && (
                                <form
                                  action={
                                    updateMembership
                                  }
                                >
                                  <input
                                    type="hidden"
                                    name="member_id"
                                    value={
                                      member.id
                                    }
                                  />

                                  <input
                                    type="hidden"
                                    name="membership_action"
                                    value="reject"
                                  />

                                  <AdminActionButton
                                    variant="danger"
                                    pendingText="جاري الرفض..."
                                  >
                                    ❌ رفض
                                  </AdminActionButton>
                                </form>
                              )}

                              {member.membership_status ===
                                "approved" && (
                                <form
                                  action={
                                    updateMembership
                                  }
                                >
                                  <input
                                    type="hidden"
                                    name="member_id"
                                    value={
                                      member.id
                                    }
                                  />

                                  <input
                                    type="hidden"
                                    name="membership_action"
                                    value="suspend"
                                  />

                                  <AdminActionButton
                                    variant="warning"
                                    pendingText="جاري الإيقاف..."
                                  >
                                    ⏸ إيقاف
                                  </AdminActionButton>
                                </form>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    }
                  )}
                </tbody>
              </table>
            </MembersHorizontalScroll>
          )}
        </div>
      </section>
    </AppShell>
  );
}
