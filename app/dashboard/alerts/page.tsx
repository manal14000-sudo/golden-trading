import { redirect } from "next/navigation";
import {
  filterByAssetAccess,
  loadAssetAccess,
  tradeAssetTypes,
} from "@/lib/membership/access";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

type AlertRow = {
  id: string;
  symbol: string | null;
  alert_type: string;
  title: string | null;
  message: string;
  price: number | null;
  source: string;
  status: string;
  publish_to_platform: boolean;
  created_at: string;
  published_at: string | null;
};

const alertTypeLabels: Record<string, string> = {
  entry: "دخول",
  target1: "الهدف الأول",
  target2: "الهدف الثاني",
  target3: "الهدف الثالث",
  chart_target1: "هدف الشارت الأول",
  chart_target2: "هدف الشارت الثاني",
  chart_target3: "هدف الشارت الثالث",
  chart_target4: "هدف الشارت الرابع",
  chart_target5: "هدف الشارت الخامس",
  chart_target6: "هدف الشارت السادس",
  contract_target1: "هدف العقد الأول",
  contract_target2: "هدف العقد الثاني",
  contract_target3: "هدف العقد الثالث",
  contract_target4: "هدف العقد الرابع",
  contract_target5: "هدف العقد الخامس",
  contract_target6: "هدف العقد السادس",
  exit: "خروج",
  stop_loss: "وقف خسارة",
  watch: "مراقبة",
  average_adjustment: "تعديل المتوسط",
  support_zone: "منطقة دعم",
  resistance_zone: "منطقة مقاومة",
  positive_return: "عودة للإيجابية",
  negative_start: "بداية السلبية",
  custom: "تنبيه مخصص",
};

const alertTypeIcons: Record<string, string> = {
  entry: "🟢",
  target1: "🎯",
  target2: "🎯",
  target3: "🏆",
  chart_target1: "🎯",
  chart_target2: "🎯",
  chart_target3: "🎯 🏆",
  chart_target4: "🎯 🚀",
  chart_target5: "🎯 ✈️",
  chart_target6: "🎯 🔥",
  contract_target1: "💰",
  contract_target2: "💰",
  contract_target3: "💰 🏆",
  contract_target4: "💰 🚀",
  contract_target5: "💰 ✈️",
  contract_target6: "💰 🔥",
  exit: "🟠",
  stop_loss: "🛑",
  watch: "👀",
  average_adjustment: "⚖️",
  support_zone: "🟢",
  resistance_zone: "🔴",
  positive_return: "🟢",
  negative_start: "🔴",
  custom: "🔔",
};

function formatDate(value: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "ar-SA-u-ca-gregory",
    {
      timeZone: "Asia/Riyadh",
      dateStyle: "medium",
      timeStyle: "short",
    }
  ).format(date);
}

function alertClass(type: string) {
  if (
    type === "stop_loss" ||
    type === "resistance_zone" ||
    type === "negative_start"
  ) {
    return "danger";
  }

  if (
    type === "entry" ||
    type === "support_zone" ||
    type === "positive_return"
  ) {
    return "success";
  }

  if (
    type === "target1" ||
    type === "target2" ||
    type === "target3" ||
    type === "chart_target1" ||
    type === "chart_target2" ||
    type === "chart_target3" ||
    type === "chart_target4" ||
    type === "chart_target5" ||
    type === "chart_target6" ||
    type === "contract_target1" ||
    type === "contract_target2" ||
    type === "contract_target3" ||
    type === "contract_target4" ||
    type === "contract_target5" ||
    type === "contract_target6"
  ) {
    return "target";
  }

  return "neutral";
}

function riyadhDateKey(value: string | Date) {
  const date =
    value instanceof Date
      ? value
      : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Asia/Riyadh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(date);

  const map = parts.reduce<
    Record<string, string>
  >((acc, part) => {
    if (part.type !== "literal") {
      acc[part.type] = part.value;
    }

    return acc;
  }, {});

  return `${map.year}-${map.month}-${map.day}`;
}

function isTodayInRiyadh(
  value: string | null
) {
  if (!value) {
    return false;
  }

  const publishedDay =
    riyadhDateKey(value);

  if (!publishedDay) {
    return false;
  }

  return (
    publishedDay ===
    riyadhDateKey(new Date())
  );
}

export default async function TraineeAlertsPage() {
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
    data: alertsData,
    error: alertsError,
  } = await supabase
    .from("alerts")
    .select(
      "id, symbol, alert_type, title, message, price, source, status, publish_to_platform, created_at, published_at, trade_id"
    )
    .eq("status", "published")
    .eq("publish_to_platform", true)
    .order("published_at", {
      ascending: false,
      nullsFirst: false,
    })
    .order("created_at", {
      ascending: false,
    })
    .limit(40);

  if (alertsError) {
    throw new Error(
      "تعذر قراءة التنبيهات: " +
        alertsError.message
    );
  }

  // صلاحيات العضويات: تنبيهات صفقات الأسهم أو الأوبشن حسب نوع العضوية
  const alertsAccess = await loadAssetAccess(supabase, user.id);
  const alertAssets = await tradeAssetTypes(
    supabase,
    (alertsData || []).map((item) => (item as { trade_id?: unknown }).trade_id)
  );
  const alerts = filterByAssetAccess(
    (alertsData || []) as AlertRow[],
    alertsAccess,
    (item) => alertAssets.get(String((item as { trade_id?: unknown }).trade_id ?? ""))
  ).slice(0, 15);


  function isNewAlert(alert: AlertRow) {
    return isTodayInRiyadh(
      alert.published_at ||
        alert.created_at
    );
  }

  const newAlertsCount =
    alerts.filter(isNewAlert).length;

  const entryCount =
    alerts.filter(
      (item) => item.alert_type === "entry"
    ).length;

  const targetsCount =
    alerts.filter((item) =>
      [
        "target1",
        "target2",
        "target3",
        "chart_target1",
        "chart_target2",
        "chart_target3",
        "chart_target4",
        "chart_target5",
        "chart_target6",
        "contract_target1",
        "contract_target2",
        "contract_target3",
        "contract_target4",
        "contract_target5",
        "contract_target6",
      ].includes(item.alert_type)
    ).length;

  const stopCount =
    alerts.filter(
      (item) =>
        item.alert_type === "stop_loss"
    ).length;

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "المتدربة"
      }
      role="trainee"
    >
      <section className="alerts-page">
        <style>{`
          .alerts-page {
            width: 100%;
            box-sizing: border-box;
            padding: 24px;
          }

          .alerts-hero {
            position: relative;
            overflow: hidden;
            padding: 25px;
            margin-bottom: 18px;
            border-radius: 19px;
            border:
              1px solid
              rgba(216,170,25,.27);
            background:
              radial-gradient(
                circle at 85% 0%,
                rgba(216,170,25,.14),
                transparent 35%
              ),
              linear-gradient(
                180deg,
                #17191f,
                #0e1014
              );
          }

          .alerts-hero::after {
            content: "🔔";
            position: absolute;
            left: 24px;
            top: 2px;
            font-size: 82px;
            opacity: .05;
            pointer-events: none;
          }

          .alerts-hero h1 {
            margin: 0;
            color: #f4d35e;
            font-size:
              clamp(30px,4vw,42px);
            font-weight: 1000;
          }

          .alerts-hero p {
            max-width: 820px;
            margin: 8px 0 0;
            color: #c2c6cd;
            font-size: 14px;
            line-height: 1.9;
          }

          .alerts-kpis {
            display: grid;
            grid-template-columns:
              repeat(
                4,
                minmax(0,1fr)
              );
            gap: 11px;
            margin-bottom: 18px;
          }

          .alerts-kpi {
            padding: 15px 17px;
            border-radius: 14px;
            border:
              1px solid
              rgba(255,255,255,.07);
            background:
              linear-gradient(
                180deg,
                #16181d,
                #0e1014
              );
          }

          .alerts-kpi span {
            display: block;
            margin-bottom: 7px;
            color: #9fa4ad;
            font-size: 12px;
            font-weight: 800;
          }

          .alerts-kpi strong {
            display: block;
            font-size: 25px;
            font-weight: 1000;
          }

          .alerts-kpi.total strong {
            color: #f4d35e;
          }

          .alerts-kpi.entry strong {
            color: #69e58c;
          }

          .alerts-kpi.target strong {
            color: #8dbbff;
          }

          .alerts-kpi.stop strong {
            color: #ff7d88;
          }

          .alerts-list {
            display: grid;
            gap: 12px;
          }

          .alert-card {
            position: relative;
            overflow: hidden;
            padding: 15px 16px;
            border-radius: 15px;
            border:
              1px solid
              rgba(216,170,25,.18);
            background:
              linear-gradient(
                180deg,
                rgba(20,22,26,.99),
                rgba(11,13,17,.99)
              );
            transition:
              transform .15s ease,
              border-color .18s ease,
              box-shadow .18s ease;
          }

          .alert-card:hover {
            transform:
              translateY(-1px);
            border-color:
              rgba(244,211,94,.42);
            box-shadow:
              0 12px 26px
              rgba(0,0,0,.20);
          }

          .alert-card.is-new {
            border-color:
              rgba(244,211,94,.62);
            box-shadow:
              0 0 0 1px
              rgba(244,211,94,.08),
              0 12px 30px
              rgba(0,0,0,.22);
          }

          .alert-new-badge {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 22px;
            padding: 2px 8px;
            border-radius: 999px;
            color: #ffffff;
            background: #b3261e;
            font-size: 10px;
            font-weight: 1000;
            line-height: 1;
            box-shadow:
              0 4px 12px
              rgba(179,38,30,.18);
          }

          .alert-card::before {
            content: "";
            position: absolute;
            top: 0;
            right: 0;
            width: 4px;
            height: 100%;
            background: #d8aa19;
          }

          .alert-card.success::before {
            background: #55d887;
          }

          .alert-card.target::before {
            background: #7faeff;
          }

          .alert-card.danger::before {
            background: #ff6f7b;
          }

          .alert-card-top {
            display: flex;
            justify-content:
              space-between;
            align-items:
              flex-start;
            gap: 12px;
            flex-wrap: wrap;
          }

          .alert-title-wrap {
            min-width: 0;
          }

          .alert-title {
            display: flex;
            align-items: center;
            gap: 8px;
            flex-wrap: wrap;
          }

          .alert-icon {
            font-size: 18px;
          }

          .alert-symbol {
            color: #fff;
            font-size: 19px;
            font-weight: 1000;
            direction: ltr;
          }

          .alert-type {
            padding: 4px 8px;
            border-radius: 999px;
            color: #f4d35e;
            border:
              1px solid
              rgba(244,211,94,.24);
            background:
              rgba(216,170,25,.06);
            font-size: 10px;
            font-weight: 1000;
          }

          .alert-custom-title {
            margin-top: 5px;
            color: #e6e8ec;
            font-size: 13px;
            font-weight: 900;
          }

          .alert-price {
            flex: 0 0 auto;
            padding: 6px 9px;
            border-radius: 9px;
            border:
              1px solid
              rgba(255,255,255,.08);
            background:
              rgba(255,255,255,.03);
            color: #fff;
            font-size: 12px;
            font-weight: 1000;
          }

          .alert-message {
            margin-top: 10px;
            color: #f0f2f5;
            font-size: 14px;
            font-weight: 800;
            line-height: 1.85;
            white-space: pre-wrap;
          }

          .alert-meta {
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
            align-items: center;
            margin-top: 10px;
            padding-top: 9px;
            border-top:
              1px solid
              rgba(255,255,255,.045);
            color: #888e98;
            font-size: 10px;
            line-height: 1.5;
          }

          .alert-source {
            color: #aeb3bb;
            font-weight: 900;
          }

          .empty-alerts {
            padding: 58px 20px;
            text-align: center;
            border-radius: 17px;
            border:
              1px dashed
              rgba(216,170,25,.25);
            background:
              rgba(255,255,255,.015);
            color: #9ba1aa;
          }

          .alerts-history-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            flex-wrap: wrap;
            margin-bottom: 12px;
          }

          .alerts-history-head h2 {
            margin: 0;
            color: #f4d35e;
            font-size: 20px;
          }

          .alerts-archive-link {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 40px;
            padding: 0 13px;
            border-radius: 10px;
            border: 1px solid rgba(244,211,94,.32);
            background: rgba(216,170,25,.07);
            color: #f4d35e;
            text-decoration: none;
            font-size: 12px;
            font-weight: 1000;
            transition:
              transform .12s ease,
              background .18s ease,
              border-color .18s ease;
          }

          .alerts-archive-link:hover {
            transform: translateY(-1px);
            background: rgba(216,170,25,.13);
            border-color: rgba(244,211,94,.62);
          }

          .empty-alerts strong {
            display: block;
            margin-bottom: 7px;
            color: #f4d35e;
            font-size: 19px;
          }


          /* =========================================
             LIGHT THEME — ALERTS
             Colors only. Font sizes / responsive sizes stay unchanged.
             ========================================= */

          .gt-shell.gt-theme-light .alerts-page {
            color: #17343a;
          }

          .gt-shell.gt-theme-light .alerts-hero {
            border-color: rgba(79,191,195,.30) !important;
            background:
              radial-gradient(
                circle at 85% 0%,
                rgba(79,191,195,.17),
                transparent 35%
              ),
              linear-gradient(
                135deg,
                #eef8f8,
                #f7fbfb 54%,
                #f2f4dd
              ) !important;
            box-shadow:
              0 12px 28px rgba(47,127,134,.08) !important;
          }

          .gt-shell.gt-theme-light .alerts-hero h1 {
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .alerts-hero p {
            color: #385b60 !important;
          }

          /* Top KPI boxes — decorative pastel colors, centered */
          .gt-shell.gt-theme-light .alerts-kpi {
            text-align: center !important;
            border-color: rgba(79,191,195,.20) !important;
            box-shadow:
              0 8px 20px rgba(47,127,134,.06) !important;
          }

          .gt-shell.gt-theme-light .alerts-kpi span,
          .gt-shell.gt-theme-light .alerts-kpi strong {
            text-align: center !important;
          }

          .gt-shell.gt-theme-light .alerts-kpi span {
            color: #526d72 !important;
          }

          .gt-shell.gt-theme-light .alerts-kpi.total {
            background:
              linear-gradient(
                180deg,
                #d8eff1,
                #bfe1e4
              ) !important;
            border-color: rgba(47,127,134,.30) !important;
          }

          .gt-shell.gt-theme-light .alerts-kpi.total strong {
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .alerts-kpi.entry {
            background:
              linear-gradient(
                180deg,
                #dfeee6,
                #c6dfd1
              ) !important;
            border-color: rgba(72,157,104,.28) !important;
          }

          .gt-shell.gt-theme-light .alerts-kpi.entry strong {
            color: #26724a !important;
          }

          .gt-shell.gt-theme-light .alerts-kpi.target {
            background:
              linear-gradient(
                180deg,
                #f2ecc8,
                #e4d997
              ) !important;
            border-color: rgba(169,173,67,.30) !important;
          }

          .gt-shell.gt-theme-light .alerts-kpi.target strong {
            color: #7f7621 !important;
          }

          .gt-shell.gt-theme-light .alerts-kpi.stop {
            background:
              linear-gradient(
                180deg,
                #f2e1e5,
                #e4c3ca
              ) !important;
            border-color: rgba(190,78,91,.28) !important;
          }

          .gt-shell.gt-theme-light .alerts-kpi.stop strong {
            color: #9a3d49 !important;
          }

          .gt-shell.gt-theme-light .alerts-history-head h2 {
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .alerts-archive-link {
            color: #2f7f86 !important;
            border-color: rgba(79,191,195,.34) !important;
            background: rgba(79,191,195,.10) !important;
          }

          .gt-shell.gt-theme-light .alerts-archive-link:hover {
            background: rgba(79,191,195,.16) !important;
            border-color: rgba(47,127,134,.52) !important;
          }

          /* Alert cards */
          .gt-shell.gt-theme-light .alert-card {
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #f7faf9
              ) !important;
            border-color: rgba(79,191,195,.20) !important;
            box-shadow:
              0 10px 24px rgba(47,127,134,.07) !important;
          }

          .gt-shell.gt-theme-light .alert-card:hover {
            border-color: rgba(79,191,195,.36) !important;
            box-shadow:
              0 14px 30px rgba(47,127,134,.11) !important;
          }

          .gt-shell.gt-theme-light .alert-card.is-new {
            border-color: rgba(184,137,20,.50) !important;
            box-shadow:
              0 0 0 1px rgba(184,137,20,.08),
              0 12px 28px rgba(47,127,134,.10) !important;
          }

          .gt-shell.gt-theme-light .alert-new-badge {
            color: #ffffff !important;
            background: #b3261e !important;
          }

          /* Keep semantic accent stripe */
          .gt-shell.gt-theme-light .alert-card::before {
            background: #b88914 !important;
          }

          .gt-shell.gt-theme-light .alert-card.success::before {
            background: #4aa877 !important;
          }

          .gt-shell.gt-theme-light .alert-card.target::before {
            background: #c69a24 !important;
          }

          .gt-shell.gt-theme-light .alert-card.danger::before {
            background: #cf6673 !important;
          }

          .gt-shell.gt-theme-light .alert-card-top,
          .gt-shell.gt-theme-light .alert-title-wrap,
          .gt-shell.gt-theme-light .alert-title {
            background: transparent !important;
            box-shadow: none !important;
          }

          .gt-shell.gt-theme-light .alert-symbol {
            color: #17343a !important;
            background: transparent !important;
          }

          /* Alert type pills: prominent and semantic */
          .gt-shell.gt-theme-light .alert-type {
            color: #5f4a08 !important;
            border-color: #c9b95e !important;
            background: #eee7b7 !important;
            box-shadow:
              0 3px 8px rgba(135,101,12,.07) !important;
          }

          .gt-shell.gt-theme-light .alert-card.success .alert-type {
            color: #1f633f !important;
            border-color: #82bd98 !important;
            background: #dcefe4 !important;
          }

          .gt-shell.gt-theme-light .alert-card.target .alert-type {
            color: #5b4300 !important;
            border-color: #c1a34a !important;
            background: #efe5b5 !important;
          }

          .gt-shell.gt-theme-light .alert-card.danger .alert-type {
            color: #913743 !important;
            border-color: #d8949e !important;
            background: #f4dfe3 !important;
          }

          .gt-shell.gt-theme-light .alert-custom-title {
            color: #294b50 !important;
          }

          .gt-shell.gt-theme-light .alert-price {
            color: #17343a !important;
            border-color: rgba(79,191,195,.26) !important;
            background: #eef6f6 !important;
          }

          .gt-shell.gt-theme-light .alert-message {
            color: #294b50 !important;
          }

          .gt-shell.gt-theme-light .alert-meta {
            border-top-color: rgba(79,191,195,.16) !important;
            color: #61767a !important;
          }

          .gt-shell.gt-theme-light .alert-source {
            color: #42676c !important;
          }

          .gt-shell.gt-theme-light .empty-alerts {
            border-color: rgba(79,191,195,.28) !important;
            background: #f5f9f9 !important;
            color: #5a7176 !important;
          }

          .gt-shell.gt-theme-light .empty-alerts strong {
            color: #2f7f86 !important;
          }

          @media (
            max-width: 800px
          ) {
            .alerts-kpis {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0,1fr)
                );
            }
          }

          @media (
            max-width: 560px
          ) {
            .alerts-page {
              padding: 13px;
            }

            .alerts-hero {
              padding: 20px 17px;
            }

            .alerts-kpis {
              grid-template-columns:
                1fr;
            }

            .alert-card-top {
              flex-direction: column;
            }
          }
        `}</style>

        <div className="alerts-hero">
          <h1>
            🔔 التنبيهات
          </h1>

          <p>
            سجل التنبيهات المنشورة لك
            من المدربة وTradingView،
            مرتبة من الأحدث إلى الأقدم.
          </p>
        </div>

        <div className="alerts-kpis">
          <div className="alerts-kpi total">
            <span>
              المعروضة الآن
            </span>
            <strong>
              {alerts.length}
            </strong>
          </div>

          <div className="alerts-kpi entry">
            <span>
              تنبيهات دخول
            </span>
            <strong>
              {entryCount}
            </strong>
          </div>

          <div className="alerts-kpi target">
            <span>
              تنبيهات أهداف
            </span>
            <strong>
              {targetsCount}
            </strong>
          </div>

          <div className="alerts-kpi stop">
            <span>
              وقف خسارة
            </span>
            <strong>
              {stopCount}
            </strong>
          </div>
        </div>

        <div className="alerts-history-head">
          <h2>
            🕘 آخر التنبيهات — أحدث 15
            {newAlertsCount > 0 ? (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginInlineStart: 8,
                    padding: "4px 10px",
                    borderRadius: 999,
                    background: "#b3261e",
                    color: "#ffffff",
                    fontSize: 14,
                    fontWeight: 1000,
                    lineHeight: 1.2,
                  }}
                >
                  {newAlertsCount} جديد
                </span>
              ) : null}
          </h2>

          <a
            href="/dashboard/alerts/archive"
            className="alerts-archive-link"
          >
            📚 عرض سجل التنبيهات
          </a>
        </div>

        <div className="alerts-list">
          {alerts.length === 0 ? (
            <div className="empty-alerts">
              <strong>
                لا توجد تنبيهات منشورة
                حاليًا
              </strong>

              عندما يتم نشر تنبيه
              للمنصة سيظهر هنا.
            </div>
          ) : (
            alerts.map((alert) => {
              const isNew =
                isNewAlert(alert);

              return (
              <article
                key={alert.id}
                className={`alert-card ${alertClass(
                  alert.alert_type
                )}${isNew ? " is-new" : ""}`}
              >
                <div className="alert-card-top">
                  <div className="alert-title-wrap">
                    <div className="alert-title">
                      <span className="alert-icon">
                        {alertTypeIcons[
                          alert.alert_type
                        ] || "🔔"}
                      </span>

                      <span className="alert-symbol">
                        {alert.symbol ||
                          "تنبيه"}
                      </span>

                      <span className="alert-type">
                        {alertTypeLabels[
                          alert.alert_type
                        ] ||
                          alert.alert_type}
                      </span>

                      {isNew ? (
                        <span className="alert-new-badge">
                          جديد
                        </span>
                      ) : null}
                    </div>

                    {alert.title ? (
                      <div className="alert-custom-title">
                        {alert.title}
                      </div>
                    ) : null}
                  </div>

                  {alert.price !==
                    null &&
                  alert.price !==
                    undefined ? (
                    <span className="alert-price">
                      💰 {alert.price}
                    </span>
                  ) : null}
                </div>

                <div className="alert-message">
                  {alert.message}
                </div>

                <div className="alert-meta">
                  <span className="alert-source">
                    {alert.source ===
                    "tradingview"
                      ? "📡 TradingView"
                      : "✍️ يدوي"}
                  </span>

                  <span>
                    •
                  </span>

                  <span>
                    {formatDate(
                      alert.published_at ||
                        alert.created_at
                    )}
                  </span>
                </div>
              </article>
              );
            })
          )}
        </div>
      </section>
    </AppShell>
  );
}
