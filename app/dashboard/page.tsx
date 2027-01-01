import { WIN_RULE_NOTE } from "@/lib/trading/home-stats";
import { hideEnteredWatchlist } from "@/lib/watchlist/entered-filter";
import { redirect } from "next/navigation";
import { IncompleteRegistration } from "@/components/incomplete-registration";
import { AgendaCard } from "@/components/market-agenda";
import { StatSplit } from "@/components/stat-split";
import { loadHomeTradeStats } from "@/lib/trading/home-stats";
import {
  filterByAssetAccess,
  loadAssetAccess,
  tradeAssetTypes,
} from "@/lib/membership/access";
import { TelegramJoinPopup } from "@/components/telegram-join-popup";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { DashboardAlert } from "@/components/dashboard-alert";
import { DashboardLiveMeeting } from "@/components/dashboard-live-meeting";
import { UpcomingCourseBanner } from "@/components/upcoming-course-banner";

export default async function DashboardPage() {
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
    .select("full_name, role, subscription_status, membership_status, telegram_access_enabled, telegram_invite_link, telegram_joined_at, telegram_trial_days, membership_type, subscription_end_date")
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

  const [
    {
      data: latestPlatformAlertsRaw,
      error: latestPlatformAlertsError,
    },
    {
      data: tradesRaw,
      error: tradesError,
    },
    {
      data: latestUpdatedTradesRaw,
      error: latestUpdatedTradeError,
    },
    {
      data: latestTradeNotes,
      error: latestTradeNoteError,
    },
    {
      data: liveMeetingRows,
      error: liveMeetingError,
    },
    {
      data: watchlistItemsRaw,
      error: watchlistError,
    },
    {
      data: favoriteRows,
      error: favoritesError,
    },
    {
      data: marketSettingsRows,
      error: marketSettingsError,
    },
  ] = await Promise.all([
    supabase
      .from("alerts")
      .select(
        "id, symbol, alert_type, title, message, price, status, publish_to_platform, published_at, created_at, trade_id"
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
      .limit(50),

    supabase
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
        chart_target_1,
        chart_target_2,
        chart_target_3,
        chart_target_4,
        chart_target_5,
        chart_target_6,
        contract_target_1,
        contract_target_2,
        contract_target_3,
        contract_target_4,
        contract_target_5,
        contract_target_6,
        chart_target_1_hit_at,
        chart_target_2_hit_at,
        chart_target_3_hit_at,
        chart_target_4_hit_at,
        chart_target_5_hit_at,
        chart_target_6_hit_at,
        contract_target_1_hit_at,
        contract_target_2_hit_at,
        contract_target_3_hit_at,
        contract_target_4_hit_at,
        contract_target_5_hit_at,
        contract_target_6_hit_at,
        stop_loss,
        status,
        notes,
        created_at
      `)
      .is("deleted_at", null)
      .order("created_at", {
        ascending: false,
      })
      .limit(50),

    supabase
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
        chart_target_1,
        chart_target_2,
        chart_target_3,
        chart_target_4,
        chart_target_5,
        chart_target_6,
        contract_target_1,
        contract_target_2,
        contract_target_3,
        contract_target_4,
        contract_target_5,
        contract_target_6,
        stop_loss,
        status,
        notes,
        created_at,
        updated_at
      `)
      .is("deleted_at", null)
      .order("updated_at", {
        ascending: false,
        nullsFirst: false,
      })
      .order("created_at", {
        ascending: false,
      })
      .limit(1),

    supabase
      .from("trade_notes")
      .select(
        "id, trade_id, note, created_at"
      )
      .order("created_at", {
        ascending: false,
      })
      .limit(50),

    supabase
      .from("academy_content_items")
      .select(
        "id, title, description, external_url, scheduled_at, meeting_code, status, content_type, live_kind, live_state, live_started_at, live_ended_at, live_image_path"
      )
      .in("content_type", [
        "live_zoom",
        "live_youtube",
      ])
      .eq("status", "published")
      .order("scheduled_at", {
        ascending: true,
        nullsFirst: false,
      })
      .limit(20),

    supabase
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
        created_at,
        asset_type
      `)
      .eq("is_visible", true)
      .order("display_order", {
        ascending: true,
      })
      .order("created_at", {
        ascending: false,
      })
      .limit(8),

    supabase
      .from("favorites")
      .select("item_type, item_id")
      .eq("user_id", user.id)
      .order("created_at", {
        ascending: false,
      })
      .limit(12),

    supabase
      .from("app_settings")
      .select("setting_key, setting_value")
      .in("setting_key", [
        "market_direction",
        "market_momentum_type",
        "market_momentum_strength",
        "market_direction_visible",
        "market_direction_updated_at",
      ]),
  ]);

  // صلاحيات العضويات: الفضية ترى الأسهم فقط، والذهبية الأوبشن فقط
  const homeAccess = await loadAssetAccess(supabase, user.id);
  const trades = filterByAssetAccess(tradesRaw, homeAccess, (trade) => trade.asset_type);
  const latestUpdatedTrades = filterByAssetAccess(
    latestUpdatedTradesRaw,
    homeAccess,
    (trade) => trade.asset_type
  );
  // الشركات التي دخلنا فيها تختفي من المراقبة بعد 15 دقيقة من الدخول
  const watchlistItems = await hideEnteredWatchlist(
    supabase,
    filterByAssetAccess(
      watchlistItemsRaw,
      homeAccess,
      (item) => (item as { asset_type?: string | null }).asset_type || "option"
    )
  );
  const homeAlertAssets = await tradeAssetTypes(
    supabase,
    (latestPlatformAlertsRaw || []).map((item) => (item as { trade_id?: unknown }).trade_id)
  );
  const latestPlatformAlerts = filterByAssetAccess(
    latestPlatformAlertsRaw,
    homeAccess,
    (item) => homeAlertAssets.get(String((item as { trade_id?: unknown }).trade_id ?? ""))
  );

  if (latestPlatformAlertsError) {
    throw new Error(
      "تعذر قراءة تنبيهات المنصة: " +
        latestPlatformAlertsError.message
    );
  }

  if (tradesError) {
    throw new Error(
      "تعذر قراءة الصفقات: " +
        tradesError.message
    );
  }

  if (latestUpdatedTradeError) {
    console.error(
      "تعذر قراءة آخر تحديث للصفقة:",
      latestUpdatedTradeError.message
    );
  }

  if (latestTradeNoteError) {
    console.error(
      "تعذر قراءة آخر ملاحظة للصفقة:",
      latestTradeNoteError.message
    );
  }

  if (liveMeetingError) {
    console.error(
      "تعذر قراءة اللقاءات المباشرة:",
      liveMeetingError.message
    );
  }

  if (watchlistError) {
    throw new Error(
      "تعذر قراءة قائمة المراقبة: " +
        watchlistError.message
    );
  }

  if (favoritesError) {
    throw new Error(
      "تعذر قراءة المفضلة: " +
        favoritesError.message
    );
  }

  if (marketSettingsError) {
    throw new Error(
      "تعذر قراءة اتجاه السوق: " +
        marketSettingsError.message
    );
  }

  // Filter out platform alerts that this user has already dismissed.
  // This keeps the dashboard banner hidden even after closing and reopening the app.
  const platformAlertIds = (latestPlatformAlerts || [])
    .map((alert) => String(alert.id || "").trim())
    .filter(Boolean);

  let visiblePlatformAlerts = latestPlatformAlerts || [];

  if (platformAlertIds.length > 0) {
    const {
      data: dismissedAlertRows,
      error: dismissedAlertsError,
    } = await supabase
      .from("user_alert_dismissals")
      .select("alert_id")
      .eq("user_id", user.id)
      .in("alert_id", platformAlertIds);

    if (dismissedAlertsError) {
      console.error(
        "تعذر قراءة التنبيهات المغلقة للمستخدم:",
        dismissedAlertsError.message
      );
    } else {
      const dismissedAlertIds = new Set(
        (dismissedAlertRows || []).map((row) =>
          String(row.alert_id || "").trim()
        )
      );

      visiblePlatformAlerts = (latestPlatformAlerts || []).filter(
        (alert) =>
          alert?.id &&
          !dismissedAlertIds.has(
            String(alert.id).trim()
          )
      );
    }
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


  function statusLabel(
    status: string | null
  ) {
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

  function formatTradeUpdateDate(
    value: string | null | undefined
  ) {
    if (!value) {
      return "الوقت غير متوفر";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "الوقت غير متوفر";
    }

    return new Intl.DateTimeFormat(
      "ar-SA",
      {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Riyadh",
      }
    ).format(date);
  }

  function tradingStyleLabel(
    style: string | null
  ) {
    switch (style) {
      case "scalp":
        return "مضاربة لحظية";

      case "weekly":
        return "مضاربة أسبوعية";

      case "swing":
        return "مضاربة شهرية";

      case "investment":
        return "استثمار";

      default:
        return style || "-";
    }
  }

  function statusColors(
    status: string | null
  ) {
    switch (status) {
      case "waiting":
        return {
          color: "#f1cf69",
          background: "#2a2413",
          border: "#59491f",
        };

      case "entered":
      case "open":
        return {
          color: "#ffd966",
          background: "#302712",
          border: "#725b1b",
        };

      case "target1":
      case "target2":
      case "target3":
        return {
          color: "#72e7a0",
          background: "#10291b",
          border: "#235b3b",
        };

      case "stopped":
        return {
          color: "#ff8a92",
          background: "#321517",
          border: "#6c2c31",
        };

      case "closed":
        return {
          color: "#c5c9d0",
          background: "#1b1e23",
          border: "#3a3f48",
        };

      default:
        return {
          color: "#d5d8de",
          background: "#1b1e23",
          border: "#3a3f48",
        };
    }
  }

  const dashboardAlertTypes = new Set([
    "entry",
    "exit",
    "stop_loss",
    "watch",
    "support_zone",
    "resistance_zone",
    "average_adjustment",
    "positive_return",
    "negative_start",
    "custom",
  ]);

  function normalizeDashboardSymbol(
    value: string | null | undefined
  ) {
    return String(value || "")
      .trim()
      .toUpperCase();
  }

  function dashboardAlertLabel(
    value: string | null | undefined
  ) {
    switch (value) {
      case "entry":
        return "🟢 دخول";
      case "exit":
        return "🚪 خروج";
      case "stop_loss":
        return "🛑 وقف خسارة";
      case "watch":
        return "👀 مراقبة";
      case "support_zone":
        return "🟢 عند منطقة دعم";
      case "resistance_zone":
        return "🔴 عند منطقة مقاومة";
      case "average_adjustment":
        return "⚖️ تعديل المتوسط";
      case "positive_return":
        return "🟢 عودة للإيجابية";
      case "negative_start":
        return "🔴 بداية السلبية";
      case "custom":
        return "📢 تحديث";
      default:
        return "📢 تحديث";
    }
  }

  const totalTrades =
    trades?.length || 0;

  const waitingTrades =
    trades?.filter(
      (trade) =>
        trade.status === "waiting"
    ).length || 0;

  const homeStats = await loadHomeTradeStats(supabase);

  const hasAchievedTarget = (trade: any) => {
    for (let index = 1; index <= 6; index++) {
      if (
        trade[`chart_target_${index}_hit_at`] ||
        trade[`contract_target_${index}_hit_at`]
      ) {
        return true;
      }
    }

    return false;
  };

  const isOpenTrade = (trade: any) =>
    trade.status !== "closed" &&
    trade.status !== "stopped" &&
    trade.status !== "waiting";

  const activeTrades =
    trades?.filter(isOpenTrade).length || 0;

  const successfulTrades =
    trades?.filter(hasAchievedTarget).length || 0;

  const stoppedTrades =
    trades?.filter(
      (trade) =>
        trade.status === "stopped"
    ).length || 0;

  const tableHeaderStyle = {
    textAlign: "center" as const,
    verticalAlign: "middle" as const,
    padding: "13px 9px",
    color: "#d7b34b",
    background: "#17150f",
    borderBottom: "1px solid #584719",
    whiteSpace: "nowrap" as const,
    fontSize: 13,
    fontWeight: 700,
  };

  const tableCellStyle = {
    textAlign: "center" as const,
    verticalAlign: "middle" as const,
    padding: "13px 9px",
    color: "#e3e5e8",
    borderBottom: "1px solid #292b30",
    fontSize: 13,
  };

  const fieldLabelStyle = {
    color: "#c9a94e",
    fontSize: 12,
    fontWeight: 700,
  };

  const fieldValueStyle = {
    color: "#eceef1",
    fontSize: 14,
    fontWeight: 600,
    marginTop: 3,
  };

  const actuallyClosedTrades =
    trades?.filter(
      (trade) =>
        trade.status === "closed" ||
        trade.status === "stopped"
    ) || [];

  const successfulClosedTrades =
    actuallyClosedTrades.filter(
      (trade) =>
        trade.status !== "stopped"
    ).length;

  const losingClosedTrades =
    actuallyClosedTrades.filter(
      (trade) =>
        trade.status === "stopped"
    ).length;

  const successRate =
    successfulClosedTrades +
      losingClosedTrades >
    0
      ? Math.round(
          (successfulClosedTrades /
            (successfulClosedTrades +
              losingClosedTrades)) *
            100
        )
      : 0;

  const latestTrade =
    latestUpdatedTrades &&
    latestUpdatedTrades.length > 0
      ? latestUpdatedTrades[0]
      : trades && trades.length > 0
        ? trades[0]
        : null;

  const latestTradeUpdatedAt =
    latestUpdatedTrades &&
    latestUpdatedTrades.length > 0
      ? latestUpdatedTrades[0].updated_at ||
        latestUpdatedTrades[0].created_at
      : latestTrade?.created_at || null;

  const latestTradeNote =
    (latestTradeNotes || []).find((note) =>
      (trades || []).some(
        (trade) =>
          String(trade.id) ===
          String(note.trade_id)
      )
    ) || null;

  const latestTradeFromNote =
    latestTradeNote && trades
      ? trades.find(
          (trade) =>
            String(trade.id) ===
            String(latestTradeNote.trade_id)
        ) || null
      : null;

  const latestTradeNoteAt =
    latestTradeNote?.created_at || null;

  const latestDashboardAlert =
    (latestPlatformAlerts || []).find(
      (alert) => {
        const alertType =
          String(alert.alert_type || "");

        if (
          !dashboardAlertTypes.has(
            alertType
          )
        ) {
          return false;
        }

        const alertSymbol =
          normalizeDashboardSymbol(
            alert.symbol
          );

        if (!alertSymbol) {
          return false;
        }

        return (trades || []).some(
          (trade) =>
            normalizeDashboardSymbol(
              trade.symbol
            ) === alertSymbol
        );
      }
    ) || null;

  const latestTradeFromAlert =
    latestDashboardAlert && trades
      ? trades.find(
          (trade) =>
            normalizeDashboardSymbol(
              trade.symbol
            ) ===
            normalizeDashboardSymbol(
              latestDashboardAlert.symbol
            )
        ) || null
      : null;

  const latestDashboardAlertAt =
    latestDashboardAlert
      ? latestDashboardAlert.published_at ||
        latestDashboardAlert.created_at ||
        null
      : null;

  function targetNumberLabel(index: number) {
    const labels: Record<number, string> = {
      1: "الأول",
      2: "الثاني",
      3: "الثالث",
      4: "الرابع",
      5: "الخامس",
      6: "السادس",
    };

    return labels[index] || String(index);
  }

  let latestTargetEvent:
    | {
        trade: any;
        at: string;
        label: string;
      }
    | null = null;

  for (const trade of trades || []) {
    const tradeWithTargets = trade as any;

    for (let index = 1; index <= 6; index++) {
      const chartHitAt =
        tradeWithTargets[`chart_target_${index}_hit_at`];

      if (
        chartHitAt &&
        (!latestTargetEvent ||
          new Date(chartHitAt).getTime() >
            new Date(latestTargetEvent.at).getTime())
      ) {
        latestTargetEvent = {
          trade,
          at: chartHitAt,
          label: `🎯 تم تحقيق الهدف ${targetNumberLabel(
            index
          )} للشارت`,
        };
      }

      const contractHitAt =
        tradeWithTargets[`contract_target_${index}_hit_at`];

      if (
        contractHitAt &&
        (!latestTargetEvent ||
          new Date(contractHitAt).getTime() >
            new Date(latestTargetEvent.at).getTime())
      ) {
        latestTargetEvent = {
          trade,
          at: contractHitAt,
          label: `💰 تم تحقيق الهدف ${targetNumberLabel(
            index
          )} للعقد`,
        };
      }
    }
  }

  const latestTradeUpdatedTime =
    latestTradeUpdatedAt
      ? new Date(latestTradeUpdatedAt).getTime()
      : 0;

  const latestTradeNoteTime =
    latestTradeNoteAt
      ? new Date(latestTradeNoteAt).getTime()
      : 0;

  const latestTargetEventTime =
    latestTargetEvent?.at
      ? new Date(latestTargetEvent.at).getTime()
      : 0;

  const latestDashboardAlertTime =
    latestDashboardAlertAt
      ? new Date(
          latestDashboardAlertAt
        ).getTime()
      : 0;

  const latestEventType =
    latestTradeFromAlert &&
    latestDashboardAlert &&
    latestDashboardAlertTime >=
      latestTargetEventTime &&
    latestDashboardAlertTime >=
      latestTradeNoteTime &&
    latestDashboardAlertTime >=
      latestTradeUpdatedTime
      ? "alert"
      : latestTargetEvent &&
          latestTargetEventTime >=
            latestTradeNoteTime &&
          latestTargetEventTime >=
            latestTradeUpdatedTime
        ? "target"
        : latestTradeFromNote &&
            latestTradeNoteTime >=
              latestTradeUpdatedTime
          ? "note"
          : "trade";

  const latestDashboardTrade =
    latestEventType === "alert"
      ? latestTradeFromAlert
      : latestEventType === "target"
        ? latestTargetEvent?.trade || null
        : latestEventType === "note"
          ? latestTradeFromNote
          : latestTrade;

  const latestDashboardUpdateAt =
    latestEventType === "alert"
      ? latestDashboardAlertAt
      : latestEventType === "target"
        ? latestTargetEvent?.at || null
        : latestEventType === "note"
          ? latestTradeNoteAt
          : latestTradeUpdatedAt;

  const latestDashboardActionLabel =
    latestEventType === "alert"
      ? dashboardAlertLabel(
          latestDashboardAlert?.alert_type
        )
      : latestEventType === "target"
        ? latestTargetEvent?.label ||
          "تم تحقيق هدف"
        : statusLabel(
            latestDashboardTrade?.status ||
              null
          );

  const latestDashboardUpdateNote =
    latestEventType === "alert"
      ? latestDashboardAlert?.message ||
        latestDashboardAlert?.title ||
        dashboardAlertLabel(
          latestDashboardAlert?.alert_type
        )
      : latestEventType === "target"
        ? latestTargetEvent?.trade?.notes ||
          "تم تحديث بيانات الصفقة مؤخرًا."
        : latestEventType === "note"
          ? latestTradeNote?.note || ""
          : latestTrade?.notes ||
            "تم تحديث بيانات الصفقة مؤخرًا.";

  const latestDashboardUpdateLabel =
    formatTradeUpdateDate(
      latestDashboardUpdateAt
    );

  const firstName =
    (
      profile.full_name ||
      user.email ||
      "عضو"
    )
      .trim()
      .split(" ")[0];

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

  function achievedTargetStatuses(trade: any) {
    let chartTarget = 0;
    let contractTarget = 0;

    for (let index = 1; index <= 6; index++) {
      if (trade[`chart_target_${index}_hit_at`]) {
        chartTarget = index;
      }

      if (trade[`contract_target_${index}_hit_at`]) {
        contractTarget = index;
      }
    }

    return {
      chart:
        chartTarget > 0
          ? `تم تحقيق هدف الشارت ${chartTarget}`
          : null,
      contract:
        contractTarget > 0
          ? `تم تحقيق هدف العقد ${contractTarget}`
          : null,
    };
  }

  const openPreview =
    trades
      ?.filter(
        (trade) =>
          trade.status === "entered" ||
          trade.status === "open" ||
          trade.status === "target1" ||
          trade.status === "target2" ||
          trade.status === "target3" ||
          trade.status === "average_adjustment"
      )
      .slice(0, 8) || [];

  const liveImagePaths = Array.from(
    new Set(
      (liveMeetingRows || [])
        .map(
          (item) => item.live_image_path
        )
        .filter(
          (path): path is string =>
            Boolean(path)
        )
    )
  );

  const liveImageUrlMap =
    new Map<string, string>();

  if (liveImagePaths.length > 0) {
    const { data: signedLiveImages } =
      await supabase.storage
        .from("academy-files")
        .createSignedUrls(
          liveImagePaths,
          60 * 60
        );

    (signedLiveImages || []).forEach(
      (item, index) => {
        if (
          item?.signedUrl &&
          liveImagePaths[index]
        ) {
          liveImageUrlMap.set(
            liveImagePaths[index],
            item.signedUrl
          );
        }
      }
    );
  }

  const liveMeetingsWithImages =
    (liveMeetingRows || []).map(
      (item) => ({
        ...item,
        live_image_url:
          item.live_image_path
            ? liveImageUrlMap.get(
                item.live_image_path
              ) || null
            : null,
      })
    );

  // صلاحية قناة التليجرام مرتبطة بالاشتراك: تنتهي مع نهاية العضوية لا بعد أيام من الدخول.
  const telegramEndLabel = (() => {
    const end = (profile as { subscription_end_date?: string | null }).subscription_end_date;
    const type = String((profile as { membership_type?: string | null }).membership_type || "");
    if (!end || !["silver", "gold", "diamond"].includes(type)) return null;
    const d = new Date(end);
    if (!Number.isFinite(d.getTime()) || d.getUTCFullYear() >= 2099) return null;
    return new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Riyadh" }).format(d);
  })();

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "عضو"
      }
      role="trainee"
    >
      <style>{`
        .home-dashboard {
          display: grid;
          gap: 14px;
          padding: 18px;
        }

        .home-title-row {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
        }

        .home-title-row h1 {
          margin: 0;
          color: #f4d35e;
          font-size: clamp(28px,3vw,38px);
          font-weight: 1000;
        }

        .home-title-row p {
          margin: 7px 0 0;
          color: #bfc4cb;
          font-size: 16px;
          line-height: 1.7;
          font-weight: 700;
        }

        .member-active {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 8px 12px;
          border-radius: 999px;
          color: #9cf0bd;
          background: rgba(16,41,27,.82);
          border: 1px solid #235b3b;
          font-size: 14px;
          line-height: 1.5;
          font-weight: 900;
        }

        .member-dot {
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
          background:
            linear-gradient(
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

        .stats-grid {
          display: grid;
          grid-template-columns:
            repeat(5,minmax(0,1fr));
          gap: 10px;
        }

        .stat-card {
          min-height: 104px;
          padding: 13px 14px;
          border-radius: 14px;
          border: 1px solid #30333a;
          background:
            linear-gradient(
              180deg,
              rgba(22,24,29,.98),
              rgba(15,17,21,.98)
            );
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
        }

        .stat-card span {
          display: block;
          width: 100%;
          text-align: center;
          color: #9fa5ae;
          font-size: 16px;
          line-height: 1.5;
          margin-bottom: 10px;
          font-weight: 900;
        }

        .stat-card strong {
          display: block;
          width: 100%;
          text-align: center;
          color: #f1cf69;
          font-size: 26px;
          line-height: 1.1;
          font-weight: 1000;
        }

        .stat-card small {
          display: block;
          width: 100%;
          text-align: center;
          margin-top: 7px;
          color: #7f858f;
          font-size: 12px;
          line-height: 1.45;
          font-weight: 700;
        }

        .stat-card.market strong,
        .stat-card.green strong {
          color: #69e58c;
        }

        .stat-card.market.negative strong {
          color: #ff6f7b;
        }

        .stat-card.market.neutral strong {
          color: #f4d35e;
        }

        .market-updated {
          margin-top: 8px;
          color: #8e949e;
          font-size: 9px;
          line-height: 1.5;
        }

        .market-strip {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          min-height: 48px;
          padding: 9px 13px;
          border-radius: 12px;
          border: 1px solid rgba(244,211,94,.18);
          background: rgba(216,170,25,.045);
        }

        .market-strip-main {
          display: flex;
          align-items: center;
          gap: 9px;
          flex-wrap: wrap;
        }

        .market-strip-label {
          color: #9ea3ac;
          font-size: 15px;
          line-height: 1.5;
          font-weight: 900;
        }

        .market-strip-value {
          color: #69e58c;
          font-size: 14px;
          font-weight: 1000;
        }

        .market-strip-value.negative {
          color: #ff6f7b;
        }

        .market-strip-value.neutral {
          color: #f4d35e;
        }

        .market-strip-meta {
          color: #b8bbc2;
          font-size: 11px;
          font-weight: 800;
        }

        .market-strip-time {
          color: #858b95;
          font-size: 13px;
          line-height: 1.5;
          font-weight: 800;
        }

        .stat-card.red strong {
          color: #ff6f7b;
        }

        .stat-card.green span {
          color: #69e58c;
        }

        .stat-card.red span {
          color: #ff7a86;
        }

        .stat-card.active span,
        .stat-card.active strong {
          color: #6fd8e8;
        }

        .stat-card.rate span,
        .stat-card.rate strong {
          color: #f4d35e;
        }

        .dashboard-grid {
          display: grid;
          grid-template-columns: repeat(4,minmax(0,1fr));
          gap: 12px;
          align-items: stretch;
        }

        .summary-card {
          /* الارتفاع حسب المحتوى: إذا قلّ الكلام صغرت البطاقات وارتفع ما تحتها */
          min-height: 0;
          height: auto;
          padding: 15px;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          border-radius: 15px;
          border: 1px solid #30333a;
          background:
            linear-gradient(
              180deg,
              rgba(22,24,29,.98),
              rgba(14,16,20,.98)
            );
        }

        .summary-card.latest {
          border-color: rgba(244,211,94,.52);
        }

        .summary-card-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          margin-bottom: 11px;
        }

        .summary-card-head h3 {
          margin: 0;
          color: #f4d35e;
          font-size: 17px;
          font-weight: 1000;
        }

        .view-all {
          color: #d7b34b;
          text-decoration: none;
          font-size: 11px;
          font-weight: 900;
        }

        .mini-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 9px 0;
          border-bottom: 1px solid #272a30;
        }

        .mini-row:last-child {
          border-bottom: 0;
        }

        .mini-symbol {
          color: #f0f2f4;
          font-size: 14px;
          line-height: 1.45;
          font-weight: 1000;
        }

        .mini-value {
          color: #d7d9de;
          font-size: 15px;
          line-height: 1.5;
          font-weight: 800;
          text-align: left;
        }

        .trainee-watch-symbol {
          font-size: 20px;
          font-weight: 1000;
          line-height: 1.25;
        }

        .trainee-watch-bias {
          font-size: 18px;
          font-weight: 1000;
          line-height: 1.2;
          letter-spacing: 0.2px;
        }

        .trainee-watch-bias.trade-call {
          color: #4ade80;
        }

        .trainee-watch-bias.trade-put {
          color: #ff5c6c;
        }

        .empty-mini {
          color: #8e949e;
          font-size: 13px;
          padding: 22px 0;
          text-align: center;
        }

        .latest-symbol {
          margin-top: 3px;
          color: #6fe0a0;
          font-size: 21px;
          font-weight: 1000;
        }

        .latest-action {
          margin-top: 7px;
          color: #e6e8ec;
          font-size: 15px;
          font-weight: 900;
        }

        .latest-time {
          margin-top: 7px;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 7px 10px;
          border-radius: 9px;
          border: 1px solid rgba(255,255,255,.08);
          background: rgba(255,255,255,.035);
          color: #cfd3da;
          font-size: 11px;
          font-weight: 900;
          line-height: 1.6;
        }

        .latest-note {
          flex: 1 1 auto;
          min-height: 0;
          max-height: 190px;
          margin-top: 7px;
          padding: 8px 10px;
          box-sizing: border-box;
          border-radius: 9px;
          background: rgba(216,170,25,.08);
          color: #d8bd67;
          border: 1px solid rgba(216,170,25,.14);
          font-size: 11px;
          line-height: 1.7;
          overflow-y: auto;
          overflow-x: hidden;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
          scrollbar-width: thin;
          scrollbar-color:
            rgba(244,211,94,.55)
            rgba(255,255,255,.04);
        }

        .latest-note::-webkit-scrollbar {
          width: 6px;
        }

        .latest-note::-webkit-scrollbar-track {
          background: rgba(255,255,255,.04);
          border-radius: 999px;
        }

        .latest-note::-webkit-scrollbar-thumb {
          background: rgba(244,211,94,.55);
          border-radius: 999px;
        }

        .latest-note::-webkit-scrollbar-thumb:hover {
          background: rgba(244,211,94,.78);
        }

        .dashboard-grid > .member-live-card {
          height: auto;
          min-height: 0 !important;
          overflow: hidden;
          display: flex !important;
          flex-direction: column !important;
          position: relative !important;
          padding-bottom: 12px !important;
        }

        .dashboard-grid > .member-live-card:has(.member-live-image-button) {
          min-height: 250px !important;
        }

        .dashboard-grid
        .member-live-image-button {
          display: inline-flex !important;
          width: 130px !important;
          height: 90px !important;
          position: absolute !important;
          left: 14px !important;
          bottom: 12px !important;
          margin: 0 !important;
          z-index: 4 !important;
          border-radius: 10px !important;
          overflow: hidden !important;
          box-shadow: 0 8px 20px rgba(0,0,0,.30);
          background: #090a0d;
        }

        .dashboard-grid
        .member-live-image {
          width: 130px !important;
          height: 90px !important;
          max-height: 90px !important;
          object-fit: cover !important;
          border-radius: 10px !important;
        }

        .dashboard-grid
        .member-live-image-hint {
          display: none !important;
        }

        .dashboard-grid
        .member-live-title {
          margin-top: 8px !important;
          font-size: 15px !important;
          line-height: 1.45 !important;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .dashboard-grid
        .member-live-date {
          margin-top: 7px !important;
          font-size: 12px !important;
          line-height: 1.5 !important;
        }

        .dashboard-grid
        .member-live-body {
          margin-top: 7px !important;
          font-size: 11px !important;
          line-height: 1.55 !important;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .dashboard-grid
        .member-live-kind {
          margin-top: 7px !important;
          max-width: calc(100% - 146px) !important;
          margin-left: 146px !important;
          box-sizing: border-box !important;
          font-size: 15px !important;
          line-height: 1.55 !important;
          font-weight: 900 !important;
        }

        .dashboard-grid
        .member-live-code {
          max-width: calc(100% - 146px) !important;
          margin-left: 146px !important;
          box-sizing: border-box !important;
          font-size: 15px !important;
          line-height: 1.55 !important;
          font-weight: 800 !important;
        }

        .dashboard-grid
        .member-live-join,
        .dashboard-grid
        .member-live-enter,
        .dashboard-grid
        .member-live-link {
          width: calc(100% - 146px) !important;
          min-width: 0 !important;
          max-width: calc(100% - 146px) !important;
          margin-left: 146px !important;
          margin-right: 0 !important;
          align-self: stretch !important;
          justify-content: center !important;
          text-align: center !important;
          padding-inline: 14px !important;
          box-sizing: border-box !important;
        }

        .bottom-dashboard-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 12px;
        }

        .open-trades-card,
        .session-card {
          padding: 15px;
          border-radius: 15px;
          border: 1px solid #30333a;
          background:
            linear-gradient(
              180deg,
              rgba(22,24,29,.98),
              rgba(14,16,20,.98)
            );
        }

        .open-trades-card {
          overflow-x: auto;
        }

        .home-type-stack {
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
        }

        .home-type-stack .home-asset-badge {
          margin-top: 0;
        }

        .home-option-side {
          display: block;
          width: 100%;
          text-align: center;
          font-size: 12px;
          font-weight: 1000;
          letter-spacing: 1px;
          padding: 1px 0;
          border-radius: 999px;
        }

        .home-option-side.call {
          color: #69e58c;
          background: rgba(105, 229, 140, .10);
        }

        .home-option-side.put {
          color: #ff6b6b;
          background: rgba(255, 107, 107, .10);
        }

        .home-asset-badge {
          display: block;
          width: fit-content;
          margin-top: 4px;
          padding: 2px 8px;
          border-radius: 999px;
          font-size: 11.5px;
          font-weight: 900;
          white-space: nowrap;
        }

        .home-asset-badge.stock {
          background: rgba(85, 205, 140, .14);
          color: #7fe3a8;
        }

        .home-asset-badge.option {
          background: rgba(216, 170, 25, .14);
          color: #f4d35e;
        }

        .home-stock-dash {
          color: #ffffff;
          font-weight: 1000;
          letter-spacing: 3px;
        }

        .open-trades-table {
          width: 100%;
          min-width: 900px;
          border-collapse: collapse;
          margin-top: 8px;
        }

        .open-trades-table th {
          font-size: 12px;
          padding: 11px 9px;
          text-align: center;
          font-weight: 1000;
          white-space: nowrap;
          background: rgba(255,255,255,.025);
          border-top: 1px solid rgba(255,255,255,.06);
          border-bottom: 1px solid rgba(244,211,94,.20);
        }

        .open-trades-table th:nth-child(1) {
          color: #6fd8e8;
        }

        .open-trades-table th:nth-child(2) {
          color: #6fd8e8;
        }

        .open-trades-table th:nth-child(3) {
          color: #69e58c;
        }

        .open-trades-table th:nth-child(4) {
          color: #ff7a86;
        }

        .open-trades-table th:nth-child(5) {
          color: #f4d35e;
        }

        .open-trades-table th:nth-child(6) {
          color: #c8a8ff;
        }

        .open-trades-table th:first-child {
          border-top-right-radius: 9px;
        }

        .open-trades-table th:last-child {
          border-top-left-radius: 9px;
        }

        .open-trades-table td {
          color: #e8eaed;
          font-size: 12px;
          padding: 11px 8px;
          text-align: center;
          border-bottom: 1px solid #25282d;
        }

        .trade-call {
          color: #69e58c;
          font-weight: 1000;
        }

        .trade-put {
          color: #ff7a86;
          font-weight: 1000;
        }

        .session-card h3 {
          margin: 0;
          color: #f4d35e;
          font-size: 16px;
        }

        .session-title {
          margin-top: 2px;
          color: #ffffff;
          font-size: 16px;
          font-weight: 1000;
          line-height: 1.6;
        }

        .session-date {
          margin-top: 10px;
          color: #f4d35e;
          font-size: 14px;
          font-weight: 1000;
          line-height: 1.7;
        }

        .session-body {
          margin-top: 10px;
          color: #d8d9dd;
          line-height: 1.7;
          font-size: 13px;
        }

        .session-code {
          margin-top: 10px;
          padding: 8px 10px;
          border-radius: 9px;
          border: 1px solid rgba(255,255,255,.08);
          background: rgba(255,255,255,.035);
          color: #e7e9ed;
          font-size: 11px;
          font-weight: 900;
          line-height: 1.6;
        }

        .session-link {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 40px;
          margin-top: 13px;
          padding: 8px 12px;
          border-radius: 9px;
          border: 1px solid rgba(244,211,94,.42);
          background: rgba(216,170,25,.09);
          color: #f4d35e;
          text-decoration: none;
          font-size: 12px;
          font-weight: 1000;
          transition:
            transform .12s ease,
            background .18s ease,
            border-color .18s ease;
        }

        .session-link:hover {
          transform: translateY(-1px);
          background: rgba(216,170,25,.16);
          border-color: rgba(244,211,94,.75);
        }

        .session-tag {
          display: inline-flex;
          margin-top: 15px;
          padding: 6px 10px;
          border-radius: 999px;
          color: #f4d35e;
          background: rgba(216,170,25,.08);
          border: 1px solid rgba(216,170,25,.24);
          font-size: 11px;
          font-weight: 900;
        }

        /* =========================================
           LIGHT THEME — DASHBOARD
           Stronger contrast + Tiffany / cool pastel
           ========================================= */

        .gt-theme-light .home-dashboard {
          color: #173033;
        }

        .gt-theme-light .home-title-row h1 {
          color: #1f6f6b !important;
        }

        .gt-theme-light .home-title-row p {
          color: #304c4f !important;
          font-size: 16px !important;
          line-height: 1.7 !important;
          font-weight: 700 !important;
        }

        .gt-theme-light .member-active {
          color: #245f52;
          background: #dff0ee;
          border-color: #8fc3bf;
          font-size: 14px;
          line-height: 1.5;
          font-weight: 900;
        }

        .gt-theme-light .member-dot {
          background: #2f9f68;
          box-shadow: 0 0 10px rgba(47,159,104,.28);
        }

        .gt-theme-light .academy-alert {
          background:
            linear-gradient(
              90deg,
              #fff0e9,
              #f9e8e1
            );
          border-color: #e6a18d;
          color: #673c31;
        }

        .gt-theme-light .academy-alert strong {
          color: #a94334;
        }

        .gt-theme-light .stat-card {
          background:
            linear-gradient(
              180deg,
              #ffffff,
              #f1f6f5
            ) !important;
          border-color: #b7d6d3 !important;
          box-shadow:
            0 8px 20px
            rgba(31,111,107,.08);
        }

        .gt-theme-light .stat-card span {
          color: #405c5f !important;
        }

        .gt-theme-light .stat-card strong {
          color: #1f6f6b !important;
        }

        .gt-theme-light .stat-card small {
          color: #667d80 !important;
        }

        .gt-theme-light .stat-card.green {
          background:
            linear-gradient(
              180deg,
              #ffffff,
              #e8f4ec
            ) !important;
          border-color: #abd0b8 !important;
        }

        .gt-theme-light .stat-card.green strong {
          color: #247a4e !important;
        }

        .gt-theme-light .stat-card.red {
          background:
            linear-gradient(
              180deg,
              #ffffff,
              #f8e9eb
            ) !important;
          border-color: #dfb3b9 !important;
        }

        .gt-theme-light .stat-card.red strong {
          color: #b33f4c !important;
        }

        .gt-theme-light .stat-card.green span {
          color: #247a4e !important;
        }

        .gt-theme-light .stat-card.red span {
          color: #b33f4c !important;
        }

        .gt-theme-light .stat-card.active span,
        .gt-theme-light .stat-card.active strong {
          color: #2f7f86 !important;
        }

        .gt-theme-light .stat-card.rate span,
        .gt-theme-light .stat-card.rate strong {
          color: #8a6810 !important;
        }

        .gt-theme-light .market-strip {
          background:
            linear-gradient(
              90deg,
              #e8f4f2,
              #f1f3d8
            ) !important;
          border-color: #a9cfca !important;
        }

        .gt-theme-light .market-strip-label {
          color: #456164 !important;
        }

        .gt-theme-light .market-strip-value {
          color: #247a4e !important;
        }

        .gt-theme-light
        .market-strip-value.negative {
          color: #b33f4c !important;
        }

        .gt-theme-light
        .market-strip-value.neutral {
          color: #826719 !important;
        }

        .gt-theme-light .market-strip-meta {
          color: #304f52 !important;
        }

        .gt-theme-light .market-strip-time {
          color: #667d80 !important;
        }

        .gt-theme-light .summary-card,
        .gt-theme-light .open-trades-card,
        .gt-theme-light .session-card,
        .gt-theme-light .dashboard-grid > .member-live-card {
          background:
            linear-gradient(
              180deg,
              #ffffff,
              #f2f6f6
            ) !important;
          border-color: #b7d6d3 !important;
          box-shadow:
            0 10px 24px
            rgba(31,111,107,.075);
          color: #173033 !important;
        }

        .gt-theme-light .summary-card.latest {
          border-color: #78bdb8 !important;
          background:
            linear-gradient(
              180deg,
              #ffffff,
              #edf7f5
            ) !important;
        }

        .gt-theme-light .summary-card-head h3,
        .gt-theme-light .session-card h3 {
          color: #1f6f6b !important;
        }

        .gt-theme-light .view-all {
          color: #1f6f6b !important;
        }

        .gt-theme-light .mini-row {
          border-bottom-color: #d4e2e1 !important;
        }

        .gt-theme-light .mini-symbol {
          color: #173033 !important;
        }

        .gt-theme-light .mini-value {
          color: #425f62 !important;
        }

        .gt-theme-light .empty-mini {
          color: #667d80 !important;
        }

        .gt-theme-light .latest-symbol {
          color: #247a4e !important;
        }

        .gt-theme-light .latest-action {
          color: #173033 !important;
        }

        .gt-theme-light .latest-time {
          background: #eaf3f2 !important;
          border-color: #c0d8d5 !important;
          color: #36575a !important;
        }

        .gt-theme-light .latest-note {
          background: #eef1d2 !important;
          border-color: #d6dc9d !important;
          color: #5b5f27 !important;
        }

        .gt-theme-light
        .dashboard-grid
        .member-live-image-button {
          background: #e7efee !important;
          box-shadow:
            0 8px 20px
            rgba(31,111,107,.14) !important;
        }

        .gt-theme-light
        .dashboard-grid
        .member-live-title {
          color: #173033 !important;
        }

        .gt-theme-light
        .dashboard-grid
        .member-live-date {
          color: #1f6f6b !important;
        }

        .gt-theme-light
        .dashboard-grid
        .member-live-body {
          color: #4c6669 !important;
        }

        .gt-theme-light
        .dashboard-grid
        .member-live-kind,
        .gt-theme-light
        .dashboard-grid
        .member-live-code {
          color: #36575a !important;
          background: #eaf3f2 !important;
          border-color: #bfd8d5 !important;
        }

        .gt-theme-light .open-trades-table {
          background: #ffffff !important;
        }

        .gt-theme-light .open-trades-table th {
          background: #f7faf9 !important;
          border-top-color: #d7e6e4 !important;
          border-bottom-color: #c7d9d6 !important;
        }

        .gt-theme-light .open-trades-table th:nth-child(1) {
          color: #2f7f86 !important;
        }

        .gt-theme-light .open-trades-table th:nth-child(2) {
          color: #247a4e !important;
        }

        .gt-theme-light .open-trades-table th:nth-child(3) {
          color: #b33f4c !important;
        }

        .gt-theme-light .open-trades-table th:nth-child(4) {
          color: #8a6810 !important;
        }

        .gt-theme-light .open-trades-table th:nth-child(5) {
          color: #69538f !important;
        }

        .home-target-hit {
          color: #69e58c;
          font-weight: 1000;
        }

        .gt-theme-light .home-target-hit {
          color: #0f7a3d !important;
          background: #dcf5e5;
          border-radius: 6px;
          padding: 1px 6px;
        }

        .gt-theme-light .open-trades-table td {
          color: #173033 !important;
          border-bottom-color: #d6e3e2 !important;
          background: #ffffff !important;
        }

        .gt-theme-light
        .open-trades-table
        tbody tr:nth-child(even) td {
          background: #f1f6f5 !important;
        }

        .gt-theme-light
        .open-trades-table
        tbody tr:hover td {
          background: #e4f1ef !important;
        }

        .gt-theme-light .trade-call {
          color: #247a4e !important;
        }

        .gt-theme-light .trade-put {
          color: #b33f4c !important;
        }

        .gt-theme-light .session-title {
          color: #173033 !important;
        }

        .gt-theme-light .session-date {
          color: #1f6f6b !important;
        }

        .gt-theme-light .session-body {
          color: #4c6669 !important;
        }

        .gt-theme-light .session-code {
          background: #eaf3f2 !important;
          border-color: #bfd8d5 !important;
          color: #36575a !important;
        }

        .gt-theme-light .session-link {
          background: #dcefed !important;
          border-color: #8ac4c0 !important;
          color: #1f6f6b !important;
        }

        .gt-theme-light .session-link:hover {
          background: #cfe7e4 !important;
          border-color: #5eaaa5 !important;
        }

        .gt-theme-light .session-tag {
          color: #5b5f27 !important;
          background: #eef1d2 !important;
          border-color: #d6dc9d !important;
        }

        .gt-theme-light .latest-time {
          color: #2f555a !important;
        }

        .gt-theme-light .latest-note {
          color: #4f5421 !important;
        }

        .gt-theme-light .market-strip-time {
          color: #3f5a5e !important;
          font-size: 13px !important;
          line-height: 1.5 !important;
          font-weight: 800 !important;
        }

        .gt-theme-light .market-strip-label {
          color: #2f555a !important;
          font-size: 15px !important;
          line-height: 1.5 !important;
          font-weight: 900 !important;
        }

        .gt-theme-light .empty-mini {
          color: #526a6e !important;
        }

        .gt-theme-light
        .dashboard-grid
        .member-live-body {
          color: #3f5f63 !important;
        }


        /* =========================================
           LIGHT THEME — RICHER DASHBOARD BANNERS
           ========================================= */

        .favorites-card,
        .watch-card,
        .latest-card,
        .dashboard-grid > .member-live-card {
          height: auto !important;
          min-height: 0 !important;
          box-sizing: border-box;
        }

        .gt-theme-light .favorites-card,
        .gt-theme-light .watch-card,
        .gt-theme-light .latest-card,
        .gt-theme-light .dashboard-grid > .member-live-card {
          position: relative;
          overflow: hidden;
          background: #ffffff !important;
          box-shadow:
            0 12px 28px rgba(47,127,134,.10) !important;
        }

        .gt-theme-light .favorites-card {
          border-color: #c6c95f !important;
        }

        .gt-theme-light .watch-card {
          border-color: #78acd4 !important;
        }

        .gt-theme-light .latest-card {
          border-color: #55aaa7 !important;
        }

        .gt-theme-light
        .dashboard-grid > .member-live-card {
          border-color: #ca86a2 !important;
          background:
            linear-gradient(
              180deg,
              #dfa8bd 0px,
              #c97f9b 54px,
              #ffffff 54px,
              #ffffff 100%
            ) !important;
          box-shadow:
            0 12px 28px rgba(126,72,94,.12) !important;
        }

        .gt-theme-light .favorites-card .summary-card-head,
        .gt-theme-light .watch-card .summary-card-head,
        .gt-theme-light .latest-card .summary-card-head {
          margin: -15px -15px 12px !important;
          padding: 13px 15px !important;
          min-height: 48px;
          border-bottom: 1px solid rgba(23,52,58,.12);
        }

        .gt-theme-light .favorites-card .summary-card-head {
          background:
            linear-gradient(
              135deg,
              #eee9b6 0%,
              #ddd58c 100%
            ) !important;
        }

        .gt-theme-light .watch-card .summary-card-head {
          background:
            linear-gradient(
              135deg,
              #a9cee8 0%,
              #7db3da 100%
            ) !important;
        }

        .gt-theme-light .latest-card .summary-card-head {
          background:
            linear-gradient(
              135deg,
              #8fd2ce 0%,
              #60b7b2 100%
            ) !important;
        }

        .gt-theme-light .favorites-card .summary-card-head h3,
        .gt-theme-light .watch-card .summary-card-head h3,
        .gt-theme-light .latest-card .summary-card-head h3 {
          color: #17343a !important;
          font-size: 18px !important;
          font-weight: 900 !important;
        }

        .gt-theme-light .favorites-card .view-all,
        .gt-theme-light .watch-card .view-all,
        .gt-theme-light .latest-card .view-all {
          color: #274d52 !important;
          font-size: 13px !important;
          font-weight: 900 !important;
        }

        .gt-theme-light .favorites-card .mini-row,
        .gt-theme-light .watch-card .mini-row {
          margin-inline: -2px;
          padding: 11px 7px;
        }

        .gt-theme-light .favorites-card .mini-row:hover {
          background: #f5f2d9 !important;
          border-radius: 9px;
        }

        .gt-theme-light .watch-card .mini-row:hover {
          background: #e4f0f8 !important;
          border-radius: 9px;
        }

        .gt-theme-light .latest-card .latest-time {
          background: #d6eeec !important;
          border-color: #8fc9c5 !important;
          color: #28555a !important;
        }

        .gt-theme-light .latest-card .latest-note {
          background: #ecefb8 !important;
          border-color: #c9cf67 !important;
          color: #4f551b !important;
        }

        /* Live meeting gets its own pink/fuchsia pastel banner */
        .gt-theme-light
        .dashboard-grid > .member-live-card
        .member-live-title {
          color: #3d2630 !important;
          font-size: 17px !important;
          line-height: 1.45 !important;
          font-weight: 900 !important;
        }

        .gt-theme-light
        .dashboard-grid > .member-live-card
        .member-live-date {
          color: #7a3f58 !important;
          font-size: 14px !important;
          font-weight: 900 !important;
        }

        .gt-theme-light
        .dashboard-grid > .member-live-card
        .member-live-kind,
        .gt-theme-light
        .dashboard-grid > .member-live-card
        .member-live-code {
          background: #f1dce4 !important;
          border-color: #cf9cb0 !important;
          color: #654152 !important;
        }

        .gt-theme-light
        .dashboard-grid > .member-live-card
        .member-live-join,
        .gt-theme-light
        .dashboard-grid > .member-live-card
        .member-live-enter,
        .gt-theme-light
        .dashboard-grid > .member-live-card
        .member-live-link {
          background:
            linear-gradient(
              180deg,
              #c96f8f,
              #a95372
            ) !important;
          color: #ffffff !important;
          border-color: #a95372 !important;
          font-weight: 900 !important;
        }

        .gt-theme-light
        .dashboard-grid > .member-live-card
        .member-live-join:hover,
        .gt-theme-light
        .dashboard-grid > .member-live-card
        .member-live-enter:hover,
        .gt-theme-light
        .dashboard-grid > .member-live-card
        .member-live-link:hover {
          background:
            linear-gradient(
              180deg,
              #b95f7f,
              #91415f
            ) !important;
        }


        /* Open trades — visible Tiffany/blue banner */
        .gt-theme-light .open-trades-card {
          overflow: hidden;
          border-color: #6fb7ba !important;
          background: #ffffff !important;
          box-shadow:
            0 12px 28px rgba(47,127,134,.09) !important;
        }

        .gt-theme-light
        .open-trades-card
        > .summary-card-head {
          margin: -15px -15px 12px !important;
          padding: 13px 15px !important;
          min-height: 50px;
          background:
            linear-gradient(
              135deg,
              #9fd7d9 0%,
              #69bcc0 100%
            ) !important;
          border-bottom:
            1px solid rgba(23,52,58,.14) !important;
        }

        .gt-theme-light
        .open-trades-card
        > .summary-card-head h3 {
          color: #17343a !important;
          font-size: 18px !important;
          font-weight: 900 !important;
        }

        .gt-theme-light
        .open-trades-card
        > .summary-card-head .view-all {
          color: #244b51 !important;
          font-size: 13px !important;
          font-weight: 900 !important;
        }

        /* Keep the live meeting bottom content inside the card */
        .gt-theme-light
        .dashboard-grid > .member-live-card
        .member-live-kind,
        .gt-theme-light
        .dashboard-grid > .member-live-card
        .member-live-code {
          margin-top: 7px !important;
        }

        .gt-theme-light
        .dashboard-grid > .member-live-card
        .member-live-join,
        .gt-theme-light
        .dashboard-grid > .member-live-card
        .member-live-enter,
        .gt-theme-light
        .dashboard-grid > .member-live-card
        .member-live-link {
          min-height: 38px !important;
          margin-top: 7px !important;
          margin-bottom: 0 !important;
        }

        @media (max-width:1180px) {
          .dashboard-grid {
            grid-template-columns: repeat(2,minmax(0,1fr));
          }
        }

        /* iPad / iPad Air:
           إبقاء بطاقات الإحصائيات الخمس في صف واحد */
        @media (min-width:761px) and (max-width:1180px) {
          .stats-grid {
            grid-template-columns:
              repeat(5,minmax(0,1fr));
            gap: 7px;
          }

          .stat-card {
            min-width: 0;
            padding: 10px 7px;
          }

          .stat-card span {
            font-size: 10px;
            line-height: 1.35;
          }

          .stat-card strong {
            font-size: 21px;
          }

          .stat-card small {
            font-size: 8px;
            line-height: 1.35;
          }
        }

        @media (max-width:760px) {
          .home-dashboard {
            padding: 12px;
          }

          .stats-grid {
            grid-template-columns: repeat(2,minmax(0,1fr));
          }

          .dashboard-grid {
            grid-template-columns: 1fr;
          }

          .summary-card,
          .favorites-card,
          .watch-card,
          .latest-card,
          .dashboard-grid > .member-live-card {
            height: auto !important;
            min-height: 0 !important;
          }

          .dashboard-grid
          .member-live-image-button {
            position: static !important;
            width: 130px !important;
            height: 90px !important;
            margin-top: 10px !important;
            margin-right: auto !important;
            margin-left: 0 !important;
          }

          .dashboard-grid
          .member-live-kind,
          .dashboard-grid
          .member-live-code {
            max-width: 100% !important;
            margin-left: 0 !important;
          }

          .dashboard-grid
          .member-live-join,
          .dashboard-grid
          .member-live-enter,
          .dashboard-grid
          .member-live-link {
            max-width: 100% !important;
            margin-left: 0 !important;
            align-self: stretch !important;
          }
        }

        .telegram-join-card {
          display: flex;
          align-items: center;
          gap: 14px;
          margin: 14px 0;
          padding: 16px 18px;
          border-radius: 18px;
          border: 1px solid rgba(64, 170, 230, 0.55);
          background: linear-gradient(135deg, rgba(42, 171, 238, 0.16), rgba(42, 171, 238, 0.05));
          color: inherit;
          text-decoration: none;
          box-shadow: 0 0 24px rgba(42, 171, 238, 0.12);
          transition: transform 0.12s ease, filter 0.18s ease;
        }

        .telegram-join-card:hover {
          filter: brightness(1.1);
          transform: translateY(-1px);
        }

        .telegram-join-icon {
          font-size: 30px;
        }

        .telegram-join-text {
          display: grid;
          gap: 4px;
          flex: 1;
        }

        .telegram-join-text strong {
          font-size: 17px;
          color: #9fdcff;
        }

        .telegram-join-text small {
          font-size: 13px;
          opacity: 0.85;
          line-height: 1.7;
        }

        .telegram-join-button {
          flex-shrink: 0;
          padding: 10px 16px;
          border-radius: 12px;
          background: #2aabee;
          color: #fff;
          font-weight: 900;
        }
      `}</style>

      <section className="page home-dashboard">
        <UpcomingCourseBanner academyHref="/dashboard/academy" />

        <div className="home-title-row">
          <div>
            <h1>الرئيسية</h1>
            <p>ملخص بسيط لأهم ما يهمك اليوم.</p>
          </div>

          <span className="member-active">
            <span className="member-dot" />
            مرحبًا {firstName} • عضو نشط
          </span>
        </div>

        {profile.telegram_access_enabled &&
        profile.telegram_invite_link &&
        !profile.telegram_joined_at ? (
          <a
            href={profile.telegram_invite_link}
            target="_blank"
            rel="noopener noreferrer"
            className="telegram-join-card"
          >
            <span className="telegram-join-icon">📲</span>
            <span className="telegram-join-text">
              <strong>الانضمام لقناة التنبيهات على تليجرام</strong>
              <small>
                رابطك الخاص لمرة واحدة — تصلك فيه العقود والتنبيهات أولًا بأول
                {telegramEndLabel
                  ? ` (صلاحية القناة مرتبطة باشتراكك، وتنتهي مع انتهائه في ${telegramEndLabel})`
                  : ""}
                .
              </small>
            </span>
            <span className="telegram-join-button">انضمام ←</span>
          </a>
        ) : null}

        {profile.telegram_access_enabled &&
        profile.telegram_invite_link &&
        !profile.telegram_joined_at ? (
          <TelegramJoinPopup
            link={profile.telegram_invite_link}
            endLabel={telegramEndLabel}
          />
        ) : null}

        <IncompleteRegistration userId={user.id} />

        <DashboardAlert
          initialAlerts={
            visiblePlatformAlerts
          }
          href="/dashboard/alerts"
          hrefLabel="عرض التنبيهات"
        />

        {marketDirectionVisible && (
          <div className="market-strip">
            <div className="market-strip-main">
              <span className="market-strip-label">
                اتجاه السوق
              </span>

              <strong
                className={`market-strip-value ${
                  marketDirection === "negative"
                    ? "negative"
                    : marketDirection === "neutral"
                      ? "neutral"
                      : ""
                }`}
              >
                {marketDirectionLabel}
              </strong>

              <span className="market-strip-meta">
                {marketMomentumTypeLabel} •{" "}
                {marketMomentumStrengthLabel}
              </span>
            </div>

            <span className="market-strip-time">
              آخر تحديث:{" "}
              {marketDirectionUpdatedLabel}
            </span>
          </div>
        )}

        <div className="stats-grid">
          <div className="stat-card green">
            <span>صفقات رابحة</span>
            <StatSplit stock={homeStats.stock.winning} option={homeStats.option.winning} color="#69e58c" />
            <small>مغلقة</small>
          </div>

          <div className="stat-card red">
            <span>صفقات خاسرة</span>
            <StatSplit stock={homeStats.stock.losing} option={homeStats.option.losing} color="#ff6f7b" />
            <small>مغلقة</small>
          </div>

          <div className="stat-card">
            <span>صفقات قائمة</span>
            <StatSplit stock={homeStats.stock.open} option={homeStats.option.open} />
            <small>لا تزال مفتوحة</small>
          </div>

          <div className="stat-card">
            <span>صفقات مغلقة</span>
            <StatSplit stock={homeStats.stock.closed} option={homeStats.option.closed} />
            <small>كل الصفقات المغلقة</small>
          </div>

          <div className="stat-card">
            <span>نسبة النجاح</span>
            <StatSplit stock={homeStats.stock.successRate} option={homeStats.option.successRate} suffix="%" />
            <small>للصفقات المغلقة</small>
          </div>
        </div>

        <p className="gt-win-rule-note">ℹ️ {WIN_RULE_NOTE}</p>

        <div className="dashboard-grid">
          <AgendaCard />

          <div className="summary-card watch-card">
            <div className="summary-card-head">
              <h3>👀 قائمة المراقبة</h3>
              <a
                className="view-all"
                href="/dashboard#watchlist"
              >
                عرض الكل
              </a>
            </div>

            {watchPreview.length === 0 ? (
              <div className="empty-mini">
                لا توجد شركات تحت المراقبة حاليًا.
              </div>
            ) : (
              watchPreview.map((item) => (
                <div
                  className="mini-row"
                  key={item.id}
                >
                  <span className="mini-symbol trainee-watch-symbol">
                    {item.symbol}
                  </span>

                  <span
                    className={`mini-value trainee-watch-bias ${
                      item.option_bias === "call"
                        ? "trade-call"
                        : item.option_bias === "put"
                          ? "trade-put"
                          : ""
                    }`}
                  >
                    {item.option_bias === "call"
                      ? "CALL"
                      : item.option_bias === "put"
                        ? "PUT"
                        : "تحت المراقبة"}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="summary-card latest latest-card">
            <div className="summary-card-head">
              <h3>🕘 آخر تحديث</h3>
            </div>

            {latestDashboardTrade ? (
              <>
                <div className="latest-symbol">
                  {latestDashboardTrade.symbol}
                  {latestDashboardTrade.option_type
                    ? ` — ${latestDashboardTrade.option_type.toUpperCase()}`
                    : ""}
                </div>

                <div className="latest-action">
                  {latestDashboardActionLabel}
                </div>

                <div className="latest-time">
                  <span aria-hidden="true">🗓️</span>
                  <span>
                    {latestDashboardUpdateLabel}
                  </span>
                </div>

                <div className="latest-note">
                  {latestDashboardUpdateNote ||
                    "تم تحديث بيانات الصفقة مؤخرًا."}
                </div>
              </>
            ) : (
              <div className="empty-mini">
                لا توجد تحديثات حاليًا.
              </div>
            )}
          </div>

          <DashboardLiveMeeting
            initialItems={liveMeetingsWithImages}
          />
        </div>

        <div className="bottom-dashboard-grid">
          <div className="open-trades-card">
            <div className="summary-card-head">
              <h3>الصفقات المفتوحة</h3>
              <a
                className="view-all"
                href="/dashboard#trades"
              >
                عرض الكل
              </a>
            </div>

            {openPreview.length === 0 ? (
              <div className="empty-mini">
                لا توجد صفقات مفتوحة حاليًا.
              </div>
            ) : (
              <table className="open-trades-table">
                <thead>
                  <tr>
                    <th>الشركة</th>
                    <th>النوع</th>
                    <th>الدخول</th>
                    <th>الوقف</th>
                    <th>🎯 أهداف الشارت</th>
                    <th>💰 أهداف العقد</th>
                    <th>الحالة</th>
                  </tr>
                </thead>

                <tbody>
                  {openPreview.map((trade) => (
                    <tr key={trade.id}>
                      <td>
                        <span
                          className={
                            trade.option_type === "put"
                              ? "trade-put"
                              : "trade-call"
                          }
                        >
                          {trade.symbol}
                        </span>
                      </td>

                      <td>
                        <span className="home-type-stack">
                          <span
                            className={`home-asset-badge ${trade.asset_type === "option" ? "option" : "stock"}`}
                          >
                            {trade.asset_type === "option" ? "📜 أوبشن" : "📈 سهم"}
                          </span>
                          {trade.asset_type === "option" && trade.option_type ? (
                            <span
                              className={`home-option-side ${trade.option_type === "put" ? "put" : "call"}`}
                            >
                              {trade.option_type.toUpperCase()}
                            </span>
                          ) : null}
                        </span>
                      </td>

                      <td>
                        {trade.entry_price ?? "—"}
                      </td>

                      <td>
                        {trade.stop_loss ?? "—"}
                      </td>

                      <td>
                        {[
                          { value: trade.chart_target_1, hit: trade.chart_target_1_hit_at },
                          { value: trade.chart_target_2, hit: trade.chart_target_2_hit_at },
                          { value: trade.chart_target_3, hit: trade.chart_target_3_hit_at },
                          { value: trade.chart_target_4, hit: trade.chart_target_4_hit_at },
                          { value: trade.chart_target_5, hit: trade.chart_target_5_hit_at },
                          { value: trade.chart_target_6, hit: trade.chart_target_6_hit_at },
                        ]
                          .filter(
                            (target) =>
                              target.value !== null &&
                              target.value !== undefined
                          )
                          .map((target, index, targets) => (
                            <span key={index}>
                              <span
                                className={
                                  target.hit
                                    ? "home-target-hit"
                                    : undefined
                                }
                              >
                                {target.value}
                              </span>
                              {index < targets.length - 1
                                ? " | "
                                : ""}
                            </span>
                          ))}
                      </td>

                      <td>
                        {trade.asset_type !== "option" ? (
                          <span className="home-stock-dash" title="سهم — لا توجد أهداف عقد">— —</span>
                        ) : null}
                        {[
                          { value: trade.contract_target_1, hit: trade.contract_target_1_hit_at },
                          { value: trade.contract_target_2, hit: trade.contract_target_2_hit_at },
                          { value: trade.contract_target_3, hit: trade.contract_target_3_hit_at },
                          { value: trade.contract_target_4, hit: trade.contract_target_4_hit_at },
                          { value: trade.contract_target_5, hit: trade.contract_target_5_hit_at },
                          { value: trade.contract_target_6, hit: trade.contract_target_6_hit_at },
                        ]
                          .filter(
                            (target) =>
                              trade.asset_type === "option" &&
                              target.value !== null &&
                              target.value !== undefined
                          )
                          .map((target, index, targets) => (
                            <span key={index}>
                              <span
                                className={
                                  target.hit
                                    ? "home-target-hit"
                                    : undefined
                                }
                              >
                                ${target.value}
                              </span>
                              {index < targets.length - 1
                                ? " | "
                                : ""}
                            </span>
                          ))}
                      </td>

                      <td>
                        {(() => {
                          const achieved =
                            achievedTargetStatuses(trade);

                          if (!achieved.chart && !achieved.contract) {
                            return statusLabel(trade.status);
                          }

                          return (
                            <div
                              style={{
                                display: "grid",
                                gap: 4,
                                lineHeight: 1.5,
                              }}
                            >
                              <span>
                                {achieved.chart ||
                                  "لم يتحقق هدف للشارت"}
                              </span>
                              {trade.asset_type === "option" ? (
                                <span>
                                  {achieved.contract ||
                                    "لم يتحقق هدف للعقد"}
                                </span>
                              ) : null}
                            </div>
                          );
                        })()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

        </div>
      </section>
    </AppShell>
  );
}
