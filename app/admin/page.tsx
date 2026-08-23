import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { SubmitTradeButton } from "@/components/submit-trade-button";
import { AdminActionButton } from "@/components/admin-action-button";
import { DashboardAlert } from "@/components/dashboard-alert";

export default async function AdminPage() {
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

  if (profileError) {
    throw new Error(
      "خطأ قراءة ملف الإدارة: " + profileError.message
    );
  }

  if (!profile) {
    throw new Error("لم يتم العثور على ملف الإدارة.");
  }

  if (profile.role !== "admin") {
    redirect("/dashboard");
  }

  async function checkAdmin() {
    "use server";

    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      redirect("/login");
    }

    const {
      data: adminProfile,
      error: adminProfileError,
    } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (
      adminProfileError ||
      !adminProfile ||
      adminProfile.role !== "admin"
    ) {
      throw new Error("ليس لديك صلاحية إدارة الصفقات.");
    }

    return {
      supabase,
      user,
    };
  }

  async function createTrade(formData: FormData) {
    "use server";

    const { supabase, user } = await checkAdmin();

    function numberOrNull(
      value: FormDataEntryValue | null
    ) {
      if (!value || String(value).trim() === "") {
        return null;
      }

      const number = Number(value);

      return Number.isNaN(number) ? null : number;
    }

    const assetType = String(
      formData.get("asset_type") || "option"
    );

    const optionType =
      assetType === "option"
        ? String(formData.get("option_type") || "call")
        : null;

    const symbol = String(
      formData.get("symbol") || ""
    )
      .trim()
      .toUpperCase();

    if (!symbol) {
      throw new Error("رمز الشركة مطلوب.");
    }

    const { error } = await supabase
      .from("trades")
      .insert({
        symbol,

        company_name:
          String(
            formData.get("company_name") || ""
          ).trim() || null,

        asset_type: assetType,

        trading_style: String(
          formData.get("trading_style") || "scalp"
        ),

        option_type: optionType,

        strike_price: numberOrNull(
          formData.get("strike_price")
        ),

        expiration_date:
          String(
            formData.get("expiration_date") || ""
          ) || null,

        entry_price: numberOrNull(
          formData.get("entry_price")
        ),

        entry_zone:
          String(
            formData.get("entry_zone") || ""
          ).trim() || null,

        target_1: numberOrNull(
          formData.get("target_1")
        ),

        target_2: numberOrNull(
          formData.get("target_2")
        ),

        target_3: numberOrNull(
          formData.get("target_3")
        ),

        stop_loss: numberOrNull(
          formData.get("stop_loss")
        ),

        status: String(
          formData.get("status") || "waiting"
        ),

        notes:
          String(
            formData.get("notes") || ""
          ).trim() || null,

        created_by: user.id,
      });

    if (error) {
      throw new Error(
        "تعذر حفظ الصفقة: " + error.message
      );
    }

    revalidatePath("/admin");
  }

  async function updateTrade(formData: FormData) {
    "use server";

    const { supabase } = await checkAdmin();

    function numberOrNull(
      value: FormDataEntryValue | null
    ) {
      if (!value || String(value).trim() === "") {
        return null;
      }

      const number = Number(value);

      return Number.isNaN(number) ? null : number;
    }

    const tradeId = String(
      formData.get("trade_id") || ""
    );

    if (!tradeId) {
      throw new Error("معرّف الصفقة غير موجود.");
    }

    const { error } = await supabase
      .from("trades")
      .update({
        entry_price: numberOrNull(
          formData.get("entry_price")
        ),

        target_1: numberOrNull(
          formData.get("target_1")
        ),

        target_2: numberOrNull(
          formData.get("target_2")
        ),

        target_3: numberOrNull(
          formData.get("target_3")
        ),

        stop_loss: numberOrNull(
          formData.get("stop_loss")
        ),

        status: String(
          formData.get("status") || "waiting"
        ),

        notes:
          String(
            formData.get("notes") || ""
          ).trim() || null,
      })
      .eq("id", tradeId);

    if (error) {
      throw new Error(
        "تعذر تعديل الصفقة: " + error.message
      );
    }

    revalidatePath("/admin");
  }

  async function updateMembership(formData: FormData) {
    "use server";

    const { supabase } = await checkAdmin();

    const memberId = String(
      formData.get("member_id") || ""
    );

    const action = String(
      formData.get("membership_action") || ""
    );

    if (!memberId) {
      throw new Error("معرّف العضو غير موجود.");
    }

    let membershipStatus = "pending";
    let subscriptionStatus = "inactive";

    if (action === "approve" || action === "reactivate") {
      membershipStatus = "approved";
      subscriptionStatus = "active";
    } else if (action === "reject") {
      membershipStatus = "rejected";
      subscriptionStatus = "inactive";
    } else if (action === "suspend") {
      membershipStatus = "suspended";
      subscriptionStatus = "inactive";
    } else {
      throw new Error("إجراء العضوية غير صالح.");
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        membership_status: membershipStatus,
        subscription_status: subscriptionStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", memberId)
      .eq("role", "trainee");

    if (error) {
      throw new Error(
        "تعذر تحديث العضوية: " + error.message
      );
    }

    revalidatePath("/admin");
    revalidatePath("/dashboard");
  }

  async function deleteTrade(formData: FormData) {
    "use server";

    const { supabase } = await checkAdmin();

    const tradeId = String(
      formData.get("trade_id") || ""
    );

    if (!tradeId) {
      throw new Error("معرّف الصفقة غير موجود.");
    }

    const { error } = await supabase
      .from("trades")
      .delete()
      .eq("id", tradeId);

    if (error) {
      throw new Error(
        "تعذر حذف الصفقة: " + error.message
      );
    }

    revalidatePath("/admin");
  }

  const { data: trades, error: tradesError } =
    await supabase
      .from("trades")
      .select(`
        id,
        symbol,
        company_name,
        asset_type,
        trading_style,
        option_type,
        strike_price,
        expiration_date,
        entry_price,
        entry_zone,
        target_1,
        target_2,
        target_3,
        stop_loss,
        status,
        notes,
        created_at
      `)
      .order("created_at", {
        ascending: false,
      })
      .limit(20);

  if (tradesError) {
    throw new Error(
      "تعذر قراءة الصفقات: " + tradesError.message
    );
  }

  const { data: members, error: membersError } =
    await supabase
      .from("profiles")
      .select(`
        id,
        full_name,
        role,
        membership_status,
        subscription_status,
        updated_at
      `)
      .eq("role", "trainee")
      .order("updated_at", {
        ascending: false,
      });

  if (membersError) {
    throw new Error(
      "تعذر قراءة العضويات: " + membersError.message
    );
  }

  const {
    data: watchlistItems,
    error: watchlistError,
  } = await supabase
    .from("watchlist_items")
    .select(`
      id,
      symbol,
      company_name,
      watch_status,
      important_level,
      option_bias,
      note,
      is_visible,
      display_order,
      created_at
    `)
    .order("display_order", {
      ascending: true,
    })
    .order("created_at", {
      ascending: false,
    })
    .limit(8);

  if (watchlistError) {
    throw new Error(
      "تعذر قراءة قائمة المراقبة: " +
        watchlistError.message
    );
  }

  const {
    data: favoriteRows,
    error: favoritesError,
  } = await supabase
    .from("favorites")
    .select("item_type, item_id")
    .eq("user_id", user.id)
    .order("created_at", {
      ascending: false,
    })
    .limit(12);

  if (favoritesError) {
    throw new Error(
      "تعذر قراءة المفضلة: " +
        favoritesError.message
    );
  }

  const {
    data: marketSettingsRows,
    error: marketSettingsError,
  } = await supabase
    .from("app_settings")
    .select("setting_key, setting_value")
    .in("setting_key", [
      "market_direction",
      "market_momentum_type",
      "market_momentum_strength",
      "market_direction_visible",
      "market_direction_updated_at",
    ]);

  if (marketSettingsError) {
    throw new Error(
      "تعذر قراءة اتجاه السوق: " +
        marketSettingsError.message
    );
  }

  const marketSettingsMap =
    new Map(
      (marketSettingsRows || []).map(
        (item) => [
          item.setting_key,
          item.setting_value,
        ]
      )
    );

  const marketDirection =
    marketSettingsMap.get(
      "market_direction"
    ) || "positive";

  const marketMomentumType =
    marketSettingsMap.get(
      "market_momentum_type"
    ) || "buy";

  const marketMomentumStrength =
    marketSettingsMap.get(
      "market_momentum_strength"
    ) || "medium";

  const marketDirectionVisible =
    marketSettingsMap.get(
      "market_direction_visible"
    ) !== "false";

  const marketDirectionUpdatedAt =
    marketSettingsMap.get(
      "market_direction_updated_at"
    ) || "";

  const marketDirectionLabel =
    marketDirection === "negative"
      ? "سلبي"
      : marketDirection === "neutral"
        ? "محايد"
        : "إيجابي";

  const marketMomentumTypeLabel =
    marketMomentumType === "sell"
      ? "زخم بيعي"
      : "زخم شرائي";

  const marketMomentumStrengthLabel =
    marketMomentumStrength === "strong"
      ? "قوي"
      : marketMomentumStrength === "weak"
        ? "ضعيف"
        : "متوسط";

  const marketDirectionUpdatedLabel =
    marketDirectionUpdatedAt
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
      : "لم يتم التحديث بعد";

  function membershipLabel(status: string | null) {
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
        return status || "-";
    }
  }

  function membershipColor(status: string | null) {
    switch (status) {
      case "approved":
        return "#69e58c";
      case "rejected":
        return "#ff8a8a";
      case "suspended":
        return "#ffb86b";
      default:
        return "#ffd84d";
    }
  }

  function statusLabel(status: string | null) {
    switch (status) {
      case "waiting":
        return "قائمة المراقبة";

      case "entered":
        return "تم الدخول";

      case "open":
        return "مفتوحة";

      case "target1":
        return "تحقق الهدف الأول";

      case "target2":
        return "تحقق الهدف الثاني";

      case "target3":
        return "تحقق الهدف الثالث";

      case "stopped":
        return "وقف خسارة";

      case "closed":
        return "مغلقة";

      default:
        return status || "-";
    }
  }

  const activeTrades =
    trades?.filter(
      (trade) =>
        trade.status === "entered" ||
        trade.status === "open"
    ).length || 0;

  const successfulTrades =
    trades?.filter(
      (trade) =>
        trade.status === "target1" ||
        trade.status === "target2" ||
        trade.status === "target3"
    ).length || 0;

  const stoppedTrades =
    trades?.filter(
      (trade) =>
        trade.status === "stopped"
    ).length || 0;

  const closedTrades =
    successfulTrades + stoppedTrades;

  const successRate =
    closedTrades > 0
      ? Math.round(
          (successfulTrades / closedTrades) * 100
        )
      : 0;

  const activeMembers =
    members?.filter(
      (member) =>
        member.membership_status === "approved" &&
        member.subscription_status === "active"
    ).length || 0;

  const latestTrade =
    trades && trades.length > 0
      ? trades[0]
      : null;

  const favoriteWatchlistIds =
    new Set(
      (favoriteRows || [])
        .filter(
          (item) =>
            item.item_type === "watchlist"
        )
        .map(
          (item) =>
            String(item.item_id)
        )
    );

  const favoritePreview =
    (watchlistItems || [])
      .filter(
        (item) =>
          favoriteWatchlistIds.has(
            String(item.id)
          )
      )
      .slice(0, 5);

  const watchPreview =
    (watchlistItems || [])
      .slice(0, 5);

  const openPreview =
    trades
      ?.filter(
        (trade) =>
          trade.status === "entered" ||
          trade.status === "open"
      )
      .slice(0, 4) || [];

  const firstName =
    (
      profile.full_name ||
      user.email ||
      "المدربة"
    )
      .trim()
      .split(" ")[0];

  const inputStyle = {
    width: "100%",
    background: "#0d0f13",
    color: "#ffffff",
    border: "1px solid #4a3b20",
    borderRadius: "9px",
    padding: "11px",
    marginTop: "6px",
  };

  const smallInputStyle = {
    width: "100%",
    minWidth: 115,
    background: "#0d0f13",
    color: "#ffffff",
    border: "1px solid #4a3b20",
    borderRadius: "7px",
    padding: "7px",
    marginTop: "5px",
  };

  const centeredCellStyle = {
    textAlign: "center" as const,
    verticalAlign: "middle" as const,
  };

  const tableHeaderStyle = {
    ...centeredCellStyle,
    color: "#f4d35e",
    fontWeight: 800,
    fontSize: "14px",
    padding: "12px 8px",
    borderBottom: "1px solid #7a6425",
    background: "rgba(216, 170, 25, 0.08)",
    whiteSpace: "nowrap" as const,
  };

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "الإدارة"
      }
      role="admin"
    >
      <section className="page">
        <style>{`
          .admin-action-button,
          .admin-action-summary {
            transition:
              transform 0.12s ease,
              filter 0.18s ease,
              box-shadow 0.18s ease,
              opacity 0.18s ease;
          }

          .admin-action-button:hover:not(:disabled),
          .admin-action-summary:hover {
            filter: brightness(1.14);
            transform: translateY(-1px);
            box-shadow: 0 6px 18px rgba(216, 170, 25, 0.18);
          }

          .admin-action-button:active:not(:disabled),
          .admin-action-summary:active {
            transform: translateY(1px) scale(0.96);
            filter: brightness(0.88);
          }

          .admin-action-button:disabled {
            opacity: 0.62;
            cursor: not-allowed !important;
            transform: none;
            box-shadow: none;
          }

          .admin-action-button.is-pending {
            animation: adminButtonPulse 0.9s ease-in-out infinite alternate;
          }

          @keyframes adminButtonPulse {
            from {
              opacity: 0.62;
            }
            to {
              opacity: 0.9;
            }
          }

          .admin-home {
            display: grid;
            gap: 16px;
            margin-bottom: 22px;
          }

          .admin-home-title {
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            gap: 18px;
            flex-wrap: wrap;
            padding: 4px 2px 2px;
          }

          .admin-home-title h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(32px, 3.2vw, 42px);
            font-weight: 1000;
            letter-spacing: -0.4px;
            text-shadow: 0 0 18px rgba(244,211,94,.08);
          }

          .admin-home-title p {
            margin: 8px 0 0;
            color: #aeb3bc;
            font-size: 15px;
            line-height: 1.8;
          }

          .admin-active {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 8px 13px;
            border-radius: 999px;
            color: #a9f3c4;
            background: linear-gradient(180deg,#14311f,#10271a);
            border: 1px solid #2a6943;
            font-size: 12px;
            font-weight: 1000;
            box-shadow: 0 8px 22px rgba(0,0,0,.16);
          }

          .admin-active-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #72e7a0;
            box-shadow: 0 0 12px rgba(114,231,160,.55);
          }

          .academy-alert {
            display: flex;
            align-items: center;
            gap: 10px;
            min-height: 58px;
            padding: 12px 16px;
            border: 1px solid rgba(255,119,83,.38);
            border-radius: 13px;
            background: linear-gradient(
              90deg,
              rgba(81,28,21,.70),
              rgba(43,22,16,.72)
            );
            color: #f3ded5;
          }

          .academy-alert strong {
            color: #ff8a7a;
            font-weight: 1000;
          }

          .admin-stats {
            display: grid;
            grid-template-columns:
              repeat(auto-fit,minmax(170px,1fr));
            gap: 12px;
          }

          .admin-stat {
            min-height: 118px;
            padding: 17px 18px;
            border-radius: 16px;
            border: 1px solid rgba(216,170,25,.18);
            background:
              radial-gradient(circle at 85% 10%,rgba(216,170,25,.07),transparent 35%),
              linear-gradient(180deg,#17191f,#101217);
            box-shadow:
              0 12px 30px rgba(0,0,0,.18),
              inset 0 1px 0 rgba(255,255,255,.015);
            transition:
              transform .16s ease,
              border-color .18s ease,
              box-shadow .18s ease;
          }

          .admin-stat:hover {
            transform: translateY(-2px);
            border-color: rgba(244,211,94,.38);
            box-shadow:
              0 16px 36px rgba(0,0,0,.22),
              0 0 18px rgba(216,170,25,.05);
          }

          .admin-stat span {
            display: block;
            color: #aab0b9;
            font-size: 12px;
            margin-bottom: 12px;
            font-weight: 900;
          }

          .admin-stat strong {
            display: block;
            color: #f4d35e;
            font-size: 29px;
            line-height: 1.05;
            font-weight: 1000;
          }

          .admin-stat small {
            display: block;
            margin-top: 7px;
            color: #777d86;
            font-size: 10px;
          }

          .admin-stat.green strong {
            color: #69e58c;
          }

          .admin-stat.market-negative strong {
            color: #ff6f7b;
          }

          .admin-stat.market-neutral strong {
            color: #f4d35e;
          }

          .admin-market-updated {
            margin-top: 8px;
            color: #8e949e;
            font-size: 9px;
            line-height: 1.5;
          }

          .admin-stat.red strong {
            color: #ff6f7b;
          }

          .admin-summary-grid {
            display: grid;
            grid-template-columns: repeat(3,minmax(0,1fr));
            gap: 14px;
          }

          .admin-summary-card {
            min-height: 250px;
            padding: 18px;
            border-radius: 18px;
            border: 1px solid rgba(216,170,25,.18);
            background:
              radial-gradient(circle at 88% 8%,rgba(216,170,25,.055),transparent 32%),
              linear-gradient(180deg,#17191f,#0e1014);
            box-shadow:
              0 14px 34px rgba(0,0,0,.20),
              inset 0 1px 0 rgba(255,255,255,.012);
            transition:
              transform .16s ease,
              border-color .18s ease,
              box-shadow .18s ease;
          }

          .admin-summary-card:hover {
            transform: translateY(-2px);
            border-color: rgba(244,211,94,.40);
            box-shadow:
              0 18px 40px rgba(0,0,0,.24),
              0 0 18px rgba(216,170,25,.04);
          }

          .admin-summary-card.latest {
            border-color: rgba(244,211,94,.62);
            box-shadow:
              0 14px 34px rgba(0,0,0,.20),
              inset 0 0 0 1px rgba(244,211,94,.05);
          }

          .admin-summary-head {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 10px;
            margin-bottom: 15px;
            padding-bottom: 9px;
            border-bottom: 1px solid rgba(255,255,255,.045);
          }

          .admin-summary-head h3 {
            margin: 0;
            color: #f4d35e;
            font-size: 18px;
            font-weight: 1000;
          }

          .admin-view-all {
            color: #f4d35e;
            text-decoration: none;
            font-size: 11px;
            font-weight: 1000;
            padding: 5px 8px;
            border-radius: 8px;
            transition:
              background .18s ease,
              color .18s ease;
          }

          .admin-view-all:hover {
            background: rgba(216,170,25,.09);
            color: #ffe57a;
          }

          .admin-mini-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            padding: 13px 3px;
            border-bottom: 1px solid #272a30;
          }

          .admin-mini-row:last-child {
            border-bottom: 0;
          }

          .admin-mini-symbol {
            color: #f7f8fa;
            font-size: 15px;
            font-weight: 1000;
            letter-spacing: .2px;
          }

          .admin-mini-value {
            color: #d9dce2;
            font-size: 12px;
            font-weight: 800;
            text-align: left;
          }

          .admin-empty {
            color: #8e949e;
            font-size: 13px;
            padding: 22px 0;
            text-align: center;
          }

          .admin-latest-symbol {
            color: #69e58c;
            font-size: 24px;
            font-weight: 1000;
            margin-top: 10px;
            letter-spacing: .2px;
          }

          .admin-latest-note {
            margin-top: 14px;
            padding: 11px 12px;
            border-radius: 11px;
            background: rgba(216,170,25,.08);
            color: #e0c976;
            border: 1px solid rgba(216,170,25,.20);
            font-size: 12px;
            line-height: 1.7;
          }

          .admin-open-card {
            padding: 18px;
            border-radius: 18px;
            border: 1px solid rgba(216,170,25,.18);
            background:
              radial-gradient(circle at 90% 0%,rgba(216,170,25,.05),transparent 30%),
              linear-gradient(180deg,#17191f,#0e1014);
            overflow-x: auto;
            box-shadow: 0 14px 34px rgba(0,0,0,.20);
          }

          .admin-open-table {
            width: 100%;
            min-width: 680px;
            border-collapse: collapse;
            margin-top: 8px;
          }

          .admin-open-table th,
          .admin-open-table td {
            padding: 12px 10px;
            text-align: right;
            border-bottom: 1px solid #292c31;
            font-size: 12px;
          }

          .admin-open-table th {
            color: #b8bbc2;
          }

          .admin-open-table td {
            color: #e8eaed;
          }

          .admin-home + .card {
            margin-top: 22px !important;
          }

          @media (max-width: 1200px) {
            .admin-stats {
              grid-template-columns: repeat(3,minmax(0,1fr));
            }

            .admin-summary-grid {
              grid-template-columns: repeat(2,minmax(0,1fr));
            }

            .admin-summary-grid > div:last-child {
              grid-column: 1 / -1;
            }
          }

          @media (max-width: 760px) {
            .admin-stats {
              grid-template-columns: repeat(2,minmax(0,1fr));
            }

            .admin-summary-grid {
              grid-template-columns: 1fr;
            }

            .admin-summary-grid > div:last-child {
              grid-column: auto;
            }
          }
        `}</style>
        <div className="admin-home">
          <div className="admin-home-title">
            <div>
              <h2>الرئيسية</h2>
              <p>
                ملخص سريع لأهم ما يحدث في منصة التداول الذهبي.
              </p>
            </div>

            <span className="admin-active">
              <span className="admin-active-dot" />
              مرحبًا {firstName} • مدربة
            </span>
          </div>

          <DashboardAlert
            title="تنبيه الإدارة"
            message="تابعي آخر تحديثات المراقبة والصفقات والأعضاء من هذه الصفحة."
          />

          <div className="admin-stats">
            {marketDirectionVisible && (
              <div
                className={`admin-stat ${
                  marketDirection === "negative"
                    ? "market-negative"
                    : marketDirection === "neutral"
                      ? "market-neutral"
                      : "green"
                }`}
              >
                <span>اتجاه السوق</span>

                <strong>
                  {marketDirectionLabel}
                </strong>

                <small>
                  {marketMomentumTypeLabel}{" "}
                  {marketMomentumStrengthLabel}
                </small>

                <div className="admin-market-updated">
                  آخر تحديث:{" "}
                  {marketDirectionUpdatedLabel}
                </div>
              </div>
            )}

            <div className="admin-stat green">
              <span>صفقات رابحة</span>
              <strong>{successfulTrades}</strong>
              <small>مغلقة</small>
            </div>

            <div className="admin-stat red">
              <span>صفقات خاسرة</span>
              <strong>{stoppedTrades}</strong>
              <small>مغلقة</small>
            </div>

            <div className="admin-stat">
              <span>صفقات قائمة</span>
              <strong>{activeTrades}</strong>
              <small>لا تزال مفتوحة</small>
            </div>

            <div className="admin-stat">
              <span>نسبة النجاح</span>
              <strong>{successRate}%</strong>
              <small>للصفقات المغلقة</small>
            </div>

            <div className="admin-stat green">
              <span>الأعضاء النشطون</span>
              <strong>{activeMembers}</strong>
              <small>اشتراك فعال</small>
            </div>
          </div>

          <div className="admin-summary-grid">
            <div className="admin-summary-card">
              <div className="admin-summary-head">
                <h3>⭐ المفضلة</h3>
                <a
                  className="admin-view-all"
                  href="/admin/favorites"
                >
                  عرض الكل
                </a>
              </div>

              {favoritePreview.length === 0 ? (
                <div className="admin-empty">
                  لا توجد عناصر مفضلة حاليًا.
                </div>
              ) : (
                favoritePreview.map((item) => (
                  <div
                    className="admin-mini-row"
                    key={item.id}
                  >
                    <span className="admin-mini-symbol">
                      {item.symbol}
                    </span>

                    <span className="admin-mini-value">
                      {item.option_bias === "call"
                        ? "CALL"
                        : item.option_bias === "put"
                          ? "PUT"
                          : "👀 مراقبة"}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="admin-summary-card">
              <div className="admin-summary-head">
                <h3>👀 قائمة المراقبة</h3>
                <a
                  className="admin-view-all"
                  href="/admin/manage-watchlist"
                >
                  عرض الكل
                </a>
              </div>

              {watchPreview.length === 0 ? (
                <div className="admin-empty">
                  لا توجد شركات تحت المراقبة حاليًا.
                </div>
              ) : (
                watchPreview.map((item) => (
                  <div
                    className="admin-mini-row"
                    key={item.id}
                  >
                    <span className="admin-mini-symbol">
                      {item.symbol}
                    </span>

                    <span className="admin-mini-value">
                      👀{" "}
                      {item.important_level ||
                        item.note ||
                        "تحت المراقبة"}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="admin-summary-card latest">
              <div className="admin-summary-head">
                <h3>🕘 آخر تحديث</h3>
              </div>

              {latestTrade ? (
                <>
                  <div className="admin-latest-symbol">
                    {latestTrade.symbol}
                    {latestTrade.option_type
                      ? ` — ${latestTrade.option_type.toUpperCase()}`
                      : ""}
                  </div>

                  <div
                    style={{
                      marginTop: 12,
                      color: "#e6e8ec",
                      fontWeight: 900,
                    }}
                  >
                    {statusLabel(latestTrade.status)}
                  </div>

                  <div className="admin-latest-note">
                    {latestTrade.notes ||
                      "تم تحديث بيانات الصفقة مؤخرًا."}
                  </div>
                </>
              ) : (
                <div className="admin-empty">
                  لا توجد تحديثات حاليًا.
                </div>
              )}
            </div>
          </div>

          <div className="admin-open-card">
            <div className="admin-summary-head">
              <h3>الصفقات المفتوحة</h3>
              <a
                className="admin-view-all"
                href="#admin-trades"
              >
                عرض الكل
              </a>
            </div>

            {openPreview.length === 0 ? (
              <div className="admin-empty">
                لا توجد صفقات مفتوحة حاليًا.
              </div>
            ) : (
              <table className="admin-open-table">
                <thead>
                  <tr>
                    <th>الشركة / النوع</th>
                    <th>الدخول</th>
                    <th>الوقف</th>
                    <th>الأهداف</th>
                    <th>الحالة</th>
                  </tr>
                </thead>

                <tbody>
                  {openPreview.map((trade) => (
                    <tr key={trade.id}>
                      <td>
                        <strong>
                          {trade.symbol}
                          {trade.option_type
                            ? ` - ${trade.option_type.toUpperCase()}`
                            : ""}
                        </strong>
                      </td>
                      <td>{trade.entry_price ?? "—"}</td>
                      <td>{trade.stop_loss ?? "—"}</td>
                      <td>
                        {[
                          trade.target_1,
                          trade.target_2,
                          trade.target_3,
                        ]
                          .filter(
                            (value) =>
                              value !== null &&
                              value !== undefined
                          )
                          .join(" | ") || "—"}
                      </td>
                      <td>
                        {statusLabel(trade.status)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div
          className="card"
          style={{ marginTop: 14 }}
        >
          <h3 className="gold">
            👥 إدارة العضويات
          </h3>

          <p className="muted">
            الحسابات الجديدة تبدأ بانتظار الموافقة.
            من هنا يمكنك قبول العضوية أو رفضها أو إيقافها وإعادة تفعيلها.
          </p>

          {!members || members.length === 0 ? (
            <p className="muted">
              لا توجد حسابات متدربين حتى الآن.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  minWidth: 760,
                  textAlign: "center",
                }}
              >
                <thead>
                  <tr>
                    <th style={centeredCellStyle}>المتدرب</th>
                    <th style={centeredCellStyle}>حالة العضوية</th>
                    <th style={centeredCellStyle}>الاشتراك</th>
                    <th style={centeredCellStyle}>الإجراء</th>
                  </tr>
                </thead>

                <tbody>
                  {members.map((member) => (
                    <tr key={member.id}>
                      <td style={centeredCellStyle}>
                        <strong>
                          {member.full_name || "متدرب"}
                        </strong>
                      </td>

                      <td style={centeredCellStyle}>
                        <strong
                          style={{
                            color: membershipColor(
                              member.membership_status
                            ),
                          }}
                        >
                          {membershipLabel(
                            member.membership_status
                          )}
                        </strong>
                      </td>

                      <td style={centeredCellStyle}>
                        <span
                          style={{
                            color:
                              member.subscription_status === "active"
                                ? "#69e58c"
                                : "#c8c8c8",
                          }}
                        >
                          {member.subscription_status === "active"
                            ? "نشط"
                            : "غير نشط"}
                        </span>
                      </td>

                      <td style={centeredCellStyle}>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 7,
                            justifyContent: "center",
                            alignItems: "center",
                          }}
                        >
                          {member.membership_status !== "approved" && (
                            <form action={updateMembership}>
                              <input
                                type="hidden"
                                name="member_id"
                                value={member.id}
                              />
                              <input
                                type="hidden"
                                name="membership_action"
                                value={
                                  member.membership_status === "suspended"
                                    ? "reactivate"
                                    : "approve"
                                }
                              />
                              <AdminActionButton
                                variant="success"
                                pendingText={
                                  member.membership_status === "suspended"
                                    ? "جاري إعادة التفعيل..."
                                    : "جاري القبول..."
                                }
                              >
                                {member.membership_status === "suspended"
                                  ? "▶️ إعادة تفعيل"
                                  : "✅ قبول"}
                              </AdminActionButton>
                            </form>
                          )}

                          {member.membership_status === "pending" && (
                            <form action={updateMembership}>
                              <input
                                type="hidden"
                                name="member_id"
                                value={member.id}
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

                          {member.membership_status === "approved" && (
                            <form action={updateMembership}>
                              <input
                                type="hidden"
                                name="member_id"
                                value={member.id}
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div
          className="card"
          style={{ marginTop: 14 }}
        >
          <h3 className="gold">
            🚀 إضافة صفقة جديدة
          </h3>

          <form action={createTrade}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(210px, 1fr))",
                gap: 12,
              }}
            >
              <label>
                رمز الشركة *
                <input
                  name="symbol"
                  placeholder="NVDA"
                  required
                  style={inputStyle}
                />
              </label>

              <label>
                اسم الشركة
                <input
                  name="company_name"
                  placeholder="NVIDIA"
                  style={inputStyle}
                />
              </label>

              <label>
                نوع الأداة *
                <select
                  name="asset_type"
                  defaultValue="option"
                  style={inputStyle}
                >
                  <option value="option">
                    أوبشن
                  </option>

                  <option value="stock">
                    سهم
                  </option>
                </select>
              </label>

              <label>
                أسلوب التداول *
                <select
                  name="trading_style"
                  defaultValue="scalp"
                  style={inputStyle}
                >
                  <option value="scalp">
                    مضاربة لحظية
                  </option>

                  <option value="weekly">
                    مضاربة أسبوعية
                  </option>

                  <option value="swing">
                    مضاربة شهرية
                  </option>

                  <option value="investment">
                    استثمار
                  </option>
                </select>
              </label>

              <label>
                نوع العقد
                <select
                  name="option_type"
                  defaultValue="call"
                  style={inputStyle}
                >
                  <option value="call">
                    Call
                  </option>

                  <option value="put">
                    Put
                  </option>
                </select>
              </label>

              <label>
                سعر التنفيذ Strike
                <input
                  name="strike_price"
                  type="number"
                  step="0.01"
                  placeholder="220"
                  style={inputStyle}
                />
              </label>

              <label>
                تاريخ الانتهاء
                <input
                  name="expiration_date"
                  type="date"
                  style={inputStyle}
                />
              </label>

              <label>
                سعر الدخول
                <input
                  name="entry_price"
                  type="number"
                  step="0.01"
                  placeholder="2.20"
                  style={inputStyle}
                />
              </label>

              <label>
                منطقة الدخول
                <input
                  name="entry_zone"
                  placeholder="2.10 - 2.20"
                  style={inputStyle}
                />
              </label>

              <label>
                الهدف الأول
                <input
                  name="target_1"
                  type="number"
                  step="0.01"
                  placeholder="2.60"
                  style={inputStyle}
                />
              </label>

              <label>
                الهدف الثاني
                <input
                  name="target_2"
                  type="number"
                  step="0.01"
                  placeholder="3.10"
                  style={inputStyle}
                />
              </label>

              <label>
                الهدف الثالث
                <input
                  name="target_3"
                  type="number"
                  step="0.01"
                  placeholder="3.80"
                  style={inputStyle}
                />
              </label>

              <label>
                وقف الخسارة
                <input
                  name="stop_loss"
                  type="number"
                  step="0.01"
                  placeholder="1.80"
                  style={inputStyle}
                />
              </label>

              <label>
                حالة الصفقة
                <select
                  name="status"
                  defaultValue="waiting"
                  style={inputStyle}
                >
                  <option value="waiting">
                    قائمة المراقبة
                  </option>

                  <option value="entered">
                    تم الدخول
                  </option>

                  <option value="open">
                    مفتوحة
                  </option>

                  <option value="target1">
                    تحقق الهدف الأول
                  </option>

                  <option value="target2">
                    تحقق الهدف الثاني
                  </option>

                  <option value="target3">
                    تحقق الهدف الثالث
                  </option>

                  <option value="stopped">
                    وقف خسارة
                  </option>

                  <option value="closed">
                    مغلقة
                  </option>
                </select>
              </label>
            </div>

            <label
              style={{
                display: "block",
                marginTop: 14,
              }}
            >
              الملاحظات

              <textarea
                name="notes"
                placeholder="مثال: انتباه، الشركة عند مقاومة..."
                rows={4}
                style={{
                  ...inputStyle,
                  resize: "vertical",
                }}
              />
            </label>

            <SubmitTradeButton />
          </form>
        </div>

        <div
          id="admin-trades"
          className="card"
          style={{ marginTop: 14 }}
        >
          <h3 className="gold">
            📋 آخر الصفقات
          </h3>

          {!trades || trades.length === 0 ? (
            <p className="muted">
              لا توجد صفقات حتى الآن. يمكن إضافة
              أول صفقة من النموذج أعلاه.
            </p>
          ) : (
            <div
              style={{
                overflowX: "auto",
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  minWidth: 1150,
                  textAlign: "center",
                }}
              >
                <thead>
                  <tr>
                    <th style={tableHeaderStyle}>
                      الرمز
                    </th>

                    <th style={tableHeaderStyle}>
                      الأداة
                    </th>

                    <th style={tableHeaderStyle}>
                      النوع
                    </th>

                    <th style={tableHeaderStyle}>
                      الدخول
                    </th>

                    <th style={tableHeaderStyle}>
                      هدف 1
                    </th>

                    <th style={tableHeaderStyle}>
                      هدف 2
                    </th>

                    <th style={tableHeaderStyle}>
                      هدف 3
                    </th>

                    <th style={tableHeaderStyle}>
                      الوقف
                    </th>

                    <th style={tableHeaderStyle}>
                      الحالة
                    </th>

                    <th style={tableHeaderStyle}>
                      ملاحظات
                    </th>

                    <th style={tableHeaderStyle}>
                      إجراء
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {trades.map((trade) => (
                    <tr key={trade.id}>
                      <td style={centeredCellStyle}>
                        <strong>
                          {trade.symbol}
                        </strong>
                      </td>

                      <td style={centeredCellStyle}>
                        {trade.asset_type ===
                        "option"
                          ? "أوبشن"
                          : "سهم"}
                      </td>

                      <td style={centeredCellStyle}>
                        {trade.asset_type ===
                        "option" ? (
                          <strong
                            className={
                              trade.option_type ===
                              "call"
                                ? "green"
                                : "red"
                            }
                          >
                            {trade.option_type ===
                            "call"
                              ? "CALL"
                              : "PUT"}
                          </strong>
                        ) : (
                          <span className="gold">
                            سهم
                          </span>
                        )}
                      </td>

                      <td style={centeredCellStyle}>
                        {trade.entry_price ?? "-"}
                      </td>

                      <td style={centeredCellStyle}>
                        {trade.target_1 ?? "-"}
                      </td>

                      <td style={centeredCellStyle}>
                        {trade.target_2 ?? "-"}
                      </td>

                      <td style={centeredCellStyle}>
                        {trade.target_3 ?? "-"}
                      </td>

                      <td
                        className="red"
                        style={centeredCellStyle}
                      >
                        {trade.stop_loss ?? "-"}
                      </td>

                      <td style={centeredCellStyle}>
                        {statusLabel(trade.status)}
                      </td>

                      <td style={centeredCellStyle}>
                        {trade.notes || "-"}
                      </td>

                      <td
                        style={{
                          ...centeredCellStyle,
                          position: "relative",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            gap: 7,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <details>
                            <summary
                              className="admin-action-summary"
                              style={{
                                cursor: "pointer",
                                background: "#3b3012",
                                color: "#ffd84d",
                                border:
                                  "1px solid #75601f",
                                borderRadius: 8,
                                padding: "7px 10px",
                                whiteSpace: "nowrap",
                              }}
                            >
                              ✏️ تعديل
                            </summary>

                            <div
                              style={{
                                position: "absolute",
                                zIndex: 20,
                                background: "#111318",
                                border:
                                  "1px solid #6a5620",
                                borderRadius: 12,
                                padding: 14,
                                width: 310,
                                marginTop: 7,
                                boxShadow:
                                  "0 10px 30px rgba(0,0,0,.5)",
                                textAlign: "right",
                              }}
                            >
                              <form
                                action={updateTrade}
                              >
                                <input
                                  type="hidden"
                                  name="trade_id"
                                  value={trade.id}
                                />

                                <label>
                                  سعر الدخول

                                  <input
                                    type="number"
                                    step="0.01"
                                    name="entry_price"
                                    defaultValue={
                                      trade.entry_price ??
                                      ""
                                    }
                                    style={
                                      smallInputStyle
                                    }
                                  />
                                </label>

                                <label>
                                  الهدف الأول

                                  <input
                                    type="number"
                                    step="0.01"
                                    name="target_1"
                                    defaultValue={
                                      trade.target_1 ??
                                      ""
                                    }
                                    style={
                                      smallInputStyle
                                    }
                                  />
                                </label>

                                <label>
                                  الهدف الثاني

                                  <input
                                    type="number"
                                    step="0.01"
                                    name="target_2"
                                    defaultValue={
                                      trade.target_2 ??
                                      ""
                                    }
                                    style={
                                      smallInputStyle
                                    }
                                  />
                                </label>

                                <label>
                                  الهدف الثالث

                                  <input
                                    type="number"
                                    step="0.01"
                                    name="target_3"
                                    defaultValue={
                                      trade.target_3 ??
                                      ""
                                    }
                                    style={
                                      smallInputStyle
                                    }
                                  />
                                </label>

                                <label>
                                  وقف الخسارة

                                  <input
                                    type="number"
                                    step="0.01"
                                    name="stop_loss"
                                    defaultValue={
                                      trade.stop_loss ??
                                      ""
                                    }
                                    style={
                                      smallInputStyle
                                    }
                                  />
                                </label>

                                <label>
                                  حالة الصفقة

                                  <select
                                    name="status"
                                    defaultValue={
                                      trade.status ||
                                      "waiting"
                                    }
                                    style={
                                      smallInputStyle
                                    }
                                  >
                                    <option value="waiting">
                                      قائمة المراقبة
                                    </option>

                                    <option value="entered">
                                      تم الدخول
                                    </option>

                                    <option value="open">
                                      مفتوحة
                                    </option>

                                    <option value="target1">
                                      تحقق الهدف الأول
                                    </option>

                                    <option value="target2">
                                      تحقق الهدف الثاني
                                    </option>

                                    <option value="target3">
                                      تحقق الهدف الثالث
                                    </option>

                                    <option value="stopped">
                                      وقف خسارة
                                    </option>

                                    <option value="closed">
                                      مغلقة
                                    </option>
                                  </select>
                                </label>

                                <label>
                                  الملاحظات

                                  <textarea
                                    name="notes"
                                    rows={3}
                                    defaultValue={
                                      trade.notes || ""
                                    }
                                    style={{
                                      ...smallInputStyle,
                                      resize:
                                        "vertical",
                                    }}
                                  />
                                </label>

                                <AdminActionButton
                                  variant="gold"
                                  pendingText="جاري حفظ التعديل..."
                                  fullWidth
                                  style={{ marginTop: 10 }}
                                >
                                  💾 حفظ التعديل
                                </AdminActionButton>
                              </form>
                            </div>
                          </details>

                          <form
                            action={deleteTrade}
                          >
                            <input
                              type="hidden"
                              name="trade_id"
                              value={trade.id}
                            />

                            <AdminActionButton
                              variant="danger"
                              pendingText="جاري الحذف..."
                            >
                              🗑 حذف
                            </AdminActionButton>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </AppShell>
  );
}
