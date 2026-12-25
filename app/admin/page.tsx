import Link from "next/link";
import { UpcomingCourseBanner } from "@/components/upcoming-course-banner";
import { StatSplit } from "@/components/stat-split";
import { loadHomeTradeStats } from "@/lib/trading/home-stats";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { DashboardAlert } from "@/components/dashboard-alert";
import { TestPushButton } from "@/components/test-push-button";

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
      "خطأ قراءة ملف الإدارة: " +
        profileError.message
    );
  }

  if (!profile) {
    throw new Error(
      "لم يتم العثور على ملف الإدارة."
    );
  }

  if (profile.role !== "admin") {
    redirect("/dashboard");
  }

  const [
    {
      data: latestPlatformAlerts,
      error: latestPlatformAlertsError,
    },
    {
      data: trades,
      error: tradesError,
    },
    {
      data: tradeNotes,
      error: tradeNotesError,
    },
    {
      data: liveMeetingRows,
      error: liveMeetingError,
    },
    {
      data: watchlistItems,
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
        "id, symbol, alert_type, title, message, price, status, publish_to_platform, published_at, created_at"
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
      .limit(20),

    supabase
      .from("trade_notes")
      .select("id, trade_id, note, created_at")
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
        created_at
      `)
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
      .select(
        "setting_key, setting_value"
      )
      .in("setting_key", [
        "market_direction",
        "market_momentum_type",
        "market_momentum_strength",
        "market_direction_visible",
        "market_direction_updated_at",
      ]),
  ]);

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

  if (tradeNotesError) {
    throw new Error(
      "تعذر قراءة تحديثات الصفقات: " +
        tradeNotesError.message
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

  // استبعاد تنبيهات البنر التي سبق أن أغلقها هذا المستخدم.
  // هذا يمنع رجوع البنر في الصفحة الرئيسية بعد إغلاق التطبيق وفتحه من جديد.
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
      (
        marketSettingsRows || []
      ).map((item) => [
        item.setting_key,
        item.setting_value,
      ])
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

  function achievedTargetStatuses(
    trade: any
  ) {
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
          ? `تم تحقيق الهدف ${chartTarget} للشارت`
          : null,
      contract:
        contractTarget > 0
          ? `تم تحقيق الهدف ${contractTarget} للعقد`
          : null,
    };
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

  function statusClass(
    status: string | null
  ) {
    if (
      status === "target1" ||
      status === "target2" ||
      status === "target3"
    ) {
      return "success";
    }

    if (status === "stopped") {
      return "danger";
    }

    if (
      status === "entered" ||
      status === "open"
    ) {
      return "active";
    }

    return "neutral";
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

  // عدد الأعضاء (المتدربين والمتدربات) في المنصة
  const [{ count: membersTotal }, { count: membersPending }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "trainee"),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "trainee")
      .eq("membership_status", "pending"),
  ]);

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

  const latestFormalTradeUpdate =
    (tradeNotes || []).find((note) =>
      (trades || []).some(
        (trade) =>
          String(trade.id) ===
          String(note.trade_id)
      )
    ) || null;

  const latestFormalTrade =
    latestFormalTradeUpdate
      ? trades?.find(
          (trade) =>
            String(trade.id) ===
            String(latestFormalTradeUpdate.trade_id)
        ) || null
      : null;

  const latestUpdatedTrade =
    trades && trades.length > 0
      ? trades[0]
      : null;

  const latestUpdatedTradeAt =
    latestUpdatedTrade?.updated_at ||
    latestUpdatedTrade?.created_at ||
    null;

  const latestFormalTradeUpdateAt =
    latestFormalTradeUpdate?.created_at || null;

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

  const latestUpdatedTradeTime =
    latestUpdatedTradeAt
      ? new Date(latestUpdatedTradeAt).getTime()
      : 0;

  const latestFormalTradeUpdateTime =
    latestFormalTradeUpdateAt
      ? new Date(latestFormalTradeUpdateAt).getTime()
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
      latestFormalTradeUpdateTime &&
    latestDashboardAlertTime >=
      latestUpdatedTradeTime
      ? "alert"
      : latestTargetEvent &&
          latestTargetEventTime >=
            latestFormalTradeUpdateTime &&
          latestTargetEventTime >=
            latestUpdatedTradeTime
        ? "target"
        : latestFormalTrade &&
            latestFormalTradeUpdateTime >=
              latestUpdatedTradeTime
          ? "note"
          : "trade";

  const latestTrade =
    latestEventType === "alert"
      ? latestTradeFromAlert
      : latestEventType === "target"
        ? latestTargetEvent?.trade || null
        : latestEventType === "note"
          ? latestFormalTrade
          : latestUpdatedTrade;

  const latestTradeUpdatedAt =
    latestEventType === "alert"
      ? latestDashboardAlertAt
      : latestEventType === "target"
        ? latestTargetEvent?.at || null
        : latestEventType === "note"
          ? latestFormalTradeUpdateAt
          : latestUpdatedTradeAt;

  const latestTradeActionLabel =
    latestEventType === "alert"
      ? dashboardAlertLabel(
          latestDashboardAlert?.alert_type
        )
      : latestEventType === "target"
        ? latestTargetEvent?.label ||
          "تم تحقيق هدف"
        : statusLabel(
            latestTrade?.status || null
          );

  const latestTradeUpdatedLabel =
    formatTradeUpdateDate(latestTradeUpdatedAt);

  const latestTradeUpdateNote =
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
          ? latestFormalTradeUpdate?.note ||
            ""
          : latestUpdatedTrade?.notes ||
            "تم تحديث بيانات الصفقة مؤخرًا.";

  function liveKindLabel(
    value: string | null | undefined
  ) {
    const map: Record<string, string> = {
      trade_review: "مراجعة صفقات",
      educational: "لقاء تعليمي",
      course: "دورة",
      workshop: "ورشة",
      qa: "أسئلة وأجوبة",
      other: "لقاء مباشر",
    };

    return map[value || ""] || "لقاء مباشر";
  }

  function formatLiveDate(
    value: string | null | undefined
  ) {
    if (!value) {
      return "لم يتم تحديد الموعد";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "لم يتم تحديد الموعد";
    }

    return new Intl.DateTimeFormat(
      "ar-SA-u-ca-gregory",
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

  const liveNowMeeting =
    (liveMeetingRows || []).find(
      (item) => item.live_state === "live"
    ) || null;

  const upcomingMeeting =
    (liveMeetingRows || []).find((item) => {
      const state =
        item.live_state || "scheduled";

      if (state !== "scheduled") {
        return false;
      }

      if (!item.scheduled_at) {
        return true;
      }

      return (
        new Date(item.scheduled_at).getTime() >=
        Date.now()
      );
    }) ||
    (liveMeetingRows || []).find(
      (item) =>
        (item.live_state || "scheduled") ===
        "scheduled"
    ) ||
    null;

  const dashboardMeeting =
    liveNowMeeting || upcomingMeeting;

  const dashboardMeetingState =
    dashboardMeeting?.live_state ||
    "scheduled";

  const dashboardMeetingDateLabel =
    dashboardMeeting
      ? formatLiveDate(
          dashboardMeeting.scheduled_at
        )
      : "";

  let dashboardMeetingImageUrl:
    string | null = null;

  if (dashboardMeeting?.live_image_path) {
    const {
      data: signedImageData,
      error: signedImageError,
    } = await supabase.storage
      .from("academy-files")
      .createSignedUrl(
        dashboardMeeting.live_image_path,
        60 * 60
      );

    if (!signedImageError) {
      dashboardMeetingImageUrl =
        signedImageData?.signedUrl || null;
    }
  }

  async function updateDashboardLiveState(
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

    if (actionUserError || !actionUser) {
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
        "ليس لديك صلاحية إدارة اللقاءات."
      );
    }

    const itemId = String(
      formData.get("item_id") || ""
    ).trim();

    const nextState = String(
      formData.get("next_state") || ""
    ).trim();

    if (
      !itemId ||
      !["live", "ended"].includes(nextState)
    ) {
      throw new Error(
        "بيانات تحديث اللقاء غير مكتملة."
      );
    }

    const nowIso =
      new Date().toISOString();

    const payload =
      nextState === "live"
        ? {
            live_state: "live",
            live_started_at: nowIso,
            live_ended_at: null,
            status: "published",
          }
        : {
            live_state: "ended",
            live_ended_at: nowIso,
            status: "published",
          };

    const { error } =
      await actionSupabase
        .from("academy_content_items")
        .update(payload)
        .eq("id", itemId);

    if (error) {
      throw new Error(
        "تعذر تحديث حالة اللقاء: " +
          error.message
      );
    }

    revalidatePath("/admin");
    revalidatePath("/admin/academy");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/academy");
  }

  const favoriteWatchlistIds =
    new Set(
      (favoriteRows || [])
        .filter(
          (item) =>
            item.item_type ===
            "watchlist"
        )
        .map((item) =>
          String(item.item_id)
        )
    );

  const favoritePreview =
    (watchlistItems || [])
      .filter((item) =>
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
          trade.status ===
            "entered" ||
          trade.status === "open" ||
          trade.status === "target1" ||
          trade.status === "target2" ||
          trade.status === "target3" ||
          trade.status ===
            "average_adjustment"
      )
      .slice(0, 8) || [];

  const firstName =
    (
      profile.full_name ||
      user.email ||
      "المدربة"
    )
      .trim()
      .split(" ")[0];

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "الإدارة"
      }
      role="admin"
    >
      <section className="admin-dashboard">
        <style>{`
          .admin-dashboard {
            display: grid;
            gap: 18px;
            padding: 24px;
            width: 100%;
            box-sizing: border-box;
          }

          .admin-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            gap: 16px;
            flex-wrap: wrap;
          }

          .admin-header h1 {
            margin: 0;
            color: #f4d35e;
            font-size:
              clamp(30px, 3vw, 40px);
            font-weight: 1000;
          }

          .admin-header p {
            margin: 7px 0 0;
            color: #b9bdc5;
            font-size: 15px;
            line-height: 1.8;
          }

          .admin-welcome {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 8px 13px;
            border-radius: 999px;
            color: #a9f3c4;
            background:
              linear-gradient(
                180deg,
                #14311f,
                #10271a
              );
            border:
              1px solid #2a6943;
            font-size: 13px;
            font-weight: 1000;
          }

          .admin-welcome-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #72e7a0;
            box-shadow:
              0 0 12px
              rgba(114,231,160,.55);
          }

          .admin-stats {
            display: grid;
            grid-template-columns:
              repeat(
                6,
                minmax(0, 1fr)
              );
            gap: 10px;
          }

          .admin-stat.members {
            text-decoration: none;
            color: inherit;
            border-color: rgba(216, 170, 25, .45);
            background: rgba(216, 170, 25, .07);
          }

          .admin-stat.members strong {
            color: #f4d35e;
          }

          .admin-type-stack {
            display: inline-flex;
            flex-direction: column;
            align-items: center;
            gap: 4px;
          }

          .admin-type-stack .admin-asset-badge {
            margin-top: 0;
          }

          .admin-option-side {
            display: block;
            width: 100%;
            text-align: center;
            font-size: 12px;
            font-weight: 1000;
            letter-spacing: 1px;
            padding: 1px 0;
            border-radius: 999px;
          }

          .admin-option-side.call {
            color: #69e58c;
            background: rgba(105, 229, 140, .10);
          }

          .admin-option-side.put {
            color: #ff6b6b;
            background: rgba(255, 107, 107, .10);
          }

          .admin-asset-badge {
            display: block;
            width: fit-content;
            margin-top: 4px;
            padding: 2px 8px;
            border-radius: 999px;
            font-size: 11.5px;
            font-weight: 900;
            white-space: nowrap;
          }

          .admin-asset-badge.stock {
            background: rgba(85, 205, 140, .14);
            color: #7fe3a8;
          }

          .admin-asset-badge.option {
            background: rgba(216, 170, 25, .14);
            color: #f4d35e;
          }

          .admin-stock-dash {
            color: #ffffff;
            font-weight: 1000;
            letter-spacing: 3px;
          }

          .admin-stat {
            text-align: center;
            min-height: 104px;
            padding: 14px 15px;
            box-sizing: border-box;
            border-radius: 16px;
            border:
              1px solid
              rgba(216,170,25,.20);
            background:
              radial-gradient(
                circle at 85% 10%,
                rgba(216,170,25,.075),
                transparent 36%
              ),
              linear-gradient(
                180deg,
                #17191f,
                #101217
              );
            box-shadow:
              0 10px 25px
              rgba(0,0,0,.16);
          }

          .admin-stat span {
            display: block;
            color: #c5c9d0;
            font-size: 12px;
            font-weight: 900;
            margin-bottom: 8px;
          }

          .admin-stat strong {
            display: block;
            color: #f4d35e;
            font-size: 27px;
            line-height: 1.05;
            font-weight: 1000;
          }

          .admin-stat small {
            display: block;
            margin-top: 6px;
            color: #aeb3bc;
            font-size: 10px;
            font-weight: 800;
          }

          .admin-stat.green strong {
            color: #69e58c;
          }

          .admin-stat.red strong,
          .admin-stat.market-negative strong {
            color: #ff6f7b;
          }

          .admin-stat.market-neutral strong {
            color: #f4d35e;
          }

          .admin-market-updated {
            margin-top: 7px;
            color: #a7acb5;
            font-size: 10px;
            line-height: 1.5;
          }

          .admin-market-strip {
            display: grid;
            grid-template-columns:
              auto minmax(0,1fr) auto;
            align-items: center;
            gap: 12px;
            min-height: 58px;
            padding: 10px 14px;
            border-radius: 13px;
            border:
              1px solid rgba(216,170,25,.22);
            background:
              linear-gradient(
                90deg,
                rgba(216,170,25,.055),
                rgba(255,255,255,.018)
              );
          }

          .admin-market-strip-title {
            color: #d7b34b;
            font-size: 12px;
            font-weight: 1000;
            white-space: nowrap;
          }

          .admin-market-strip-main {
            display: flex;
            align-items: center;
            gap: 10px;
            flex-wrap: wrap;
            min-width: 0;
          }

          .admin-market-direction {
            font-size: 18px;
            font-weight: 1000;
            color: #69e58c;
          }

          .admin-market-direction.negative {
            color: #ff6f7b;
          }

          .admin-market-direction.neutral {
            color: #f4d35e;
          }

          .admin-market-momentum {
            color: #d8dbe0;
            font-size: 12px;
            font-weight: 900;
          }

          .admin-market-time {
            color: #9ea4ae;
            font-size: 10px;
            font-weight: 800;
            text-align: left;
            line-height: 1.5;
          }

          .admin-quick-actions {
            display: grid;
            grid-template-columns:
              repeat(
                3,
                minmax(0, 1fr)
              );
            gap: 10px;
          }

          .admin-quick-link {
            min-height: 54px;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            padding: 9px 12px;
            box-sizing: border-box;
            border-radius: 12px;
            border:
              1px solid
              rgba(216,170,25,.28);
            background:
              rgba(216,170,25,.06);
            color: #f4d35e;
            text-decoration: none;
            font-size: 14px;
            font-weight: 1000;
            transition:
              transform .14s ease,
              background .18s ease,
              border-color .18s ease;
          }

          .admin-quick-link:hover {
            transform:
              translateY(-1px);
            background:
              rgba(216,170,25,.12);
            border-color:
              rgba(244,211,94,.65);
          }

          .admin-summary-grid {
            display: grid;
            grid-template-columns:
              repeat(
                4,
                minmax(0, 1fr)
              );
            gap: 12px;
            align-items: stretch;
          }

          .admin-summary-card,
          .admin-open-card {
            border-radius: 17px;
            border:
              1px solid
              rgba(216,170,25,.20);
            background:
              radial-gradient(
                circle at 88% 8%,
                rgba(216,170,25,.055),
                transparent 32%
              ),
              linear-gradient(
                180deg,
                #17191f,
                #0e1014
              );
            box-shadow:
              0 12px 30px
              rgba(0,0,0,.18);
          }

          .admin-summary-card {
            min-height: 280px;
            height: auto;
            padding: 15px;
            overflow: hidden;
            display: flex;
            flex-direction: column;
          }

          .admin-summary-card.latest {
            border-color:
              rgba(244,211,94,.55);
          }

          .admin-summary-card.latest,
          .admin-summary-card.zoom {
            min-height: 310px;
          }

          .admin-summary-head {
            display: flex;
            justify-content:
              space-between;
            align-items: center;
            gap: 10px;
            margin-bottom: 9px;
            padding-bottom: 8px;
            border-bottom:
              1px solid
              rgba(255,255,255,.055);
          }

          .admin-summary-head h3 {
            margin: 0;
            color: #f4d35e;
            font-size: 19px;
            font-weight: 1000;
          }

          .admin-view-all {
            color: #f4d35e;
            text-decoration: none;
            font-size: 12px;
            font-weight: 1000;
            padding: 5px 8px;
            border-radius: 8px;
          }

          .admin-view-all:hover {
            background:
              rgba(216,170,25,.09);
          }

          .admin-mini-row {
            display: flex;
            align-items: center;
            justify-content:
              space-between;
            gap: 10px;
            padding: 9px 2px;
            border-bottom:
              1px solid #272a30;
          }

          .admin-mini-row:last-child {
            border-bottom: 0;
          }

          .admin-mini-symbol {
            color: #ffffff;
            font-size: 20px;
            line-height: 1.25;
            font-weight: 1000;
            letter-spacing: .2px;
          }

          .admin-mini-value {
            color: #eef0f3;
            font-size: 13px;
            font-weight: 900;
            text-align: left;
            line-height: 1.5;
          }


          .admin-watch-symbol {
            font-size: 20px !important;
            font-weight: 1000 !important;
            line-height: 1.25 !important;
          }

          .admin-watch-bias {
            font-size: 18px !important;
            font-weight: 1000 !important;
            line-height: 1.2 !important;
            letter-spacing: 0.2px !important;
          }

          .admin-watch-bias.trade-call {
            color: #4ade80 !important;
          }

          .admin-watch-bias.trade-put {
            color: #ff5c6c !important;
          }

          .admin-empty {
            color: #b2b6be;
            font-size: 13px;
            padding: 20px 0;
            text-align: center;
          }

          .admin-latest-symbol {
            color: #69e58c;
            font-size: 22px;
            font-weight: 1000;
            margin-top: 4px;
          }

          .admin-latest-status {
            margin-top: 7px;
            color: #ffffff;
            font-size: 14px;
            font-weight: 1000;
          }

          .admin-latest-time {
            margin-top: 7px;
            display: inline-flex;
            align-items: flex-start;
            gap: 7px;
            padding: 7px 10px;
            border-radius: 9px;
            border: 1px solid rgba(255,255,255,.08);
            background: rgba(255,255,255,.035);
            color: #d8dbe0;
            font-size: 12px;
            font-weight: 900;
            line-height: 1.6;
            max-width: 100%;
            box-sizing: border-box;
            white-space: normal;
            overflow-wrap: anywhere;
          }

          .admin-latest-note {
            margin-top: 8px;
            height: 190px;
            padding: 8px 10px;
            box-sizing: border-box;
            overflow-y: auto;
            overflow-x: hidden;
            border-radius: 10px;
            background:
              rgba(216,170,25,.08);
            color: #eed98a;
            border:
              1px solid
              rgba(216,170,25,.20);
            font-size: 13px;
            font-weight: 800;
            line-height: 1.7;
            overflow-wrap: anywhere;
            word-break: break-word;
            scrollbar-width: thin;
            scrollbar-color:
              rgba(185,154,85,.72)
              rgba(255,255,255,.045);
          }

          .admin-latest-note::-webkit-scrollbar {
            width: 7px;
          }

          .admin-latest-note::-webkit-scrollbar-track {
            background: rgba(255,255,255,.035);
            border-radius: 999px;
          }

          .admin-latest-note::-webkit-scrollbar-thumb {
            background: rgba(185,154,85,.72);
            border-radius: 999px;
          }

          .admin-latest-note::-webkit-scrollbar-thumb:hover {
            background: rgba(215,188,114,.90);
          }

          .admin-open-card {
            padding: 18px;
          }

          .admin-open-table-wrap {
            overflow-x: auto;
          }

          .admin-open-table {
            width: 100%;
            min-width: 900px;
            border-collapse: collapse;
            margin-top: 5px;
          }

          .admin-open-table th,
          .admin-open-table td {
            padding: 12px 10px;
            text-align: right;
            border-bottom:
              1px solid #292c31;
            font-size: 13px;
          }

          .admin-open-table th {
            color: #f4d35e;
            font-weight: 1000;
            font-size: 14px;
            background: rgba(216,170,25,.06);
            border-bottom: 1px solid rgba(244,211,94,.34);
          }

          .admin-open-table td {
            color: #ffffff;
            font-weight: 850;
          }

          .admin-open-table td strong {
            color: #ffffff;
            font-size: 14px;
          }

          .trade-call {
            color: #69e58c !important;
            font-weight: 1000 !important;
          }

          .trade-put {
            color: #ff6f7b !important;
            font-weight: 1000 !important;
          }

          .admin-alert-banner {
            display: grid;
            grid-template-columns: auto minmax(0, 1fr) auto;
            align-items: center;
            gap: 12px;
            min-height: 58px;
            padding: 11px 14px;
            box-sizing: border-box;
            border-radius: 13px;
            border: 1px solid rgba(255, 92, 92, .48);
            background:
              linear-gradient(
                90deg,
                rgba(78, 24, 24, .90),
                rgba(46, 19, 19, .88)
              );
            box-shadow:
              0 10px 24px rgba(0,0,0,.16),
              inset 0 0 20px rgba(255,75,75,.025);
          }

          .admin-alert-title {
            color: #ff777f;
            font-size: 15px;
            font-weight: 1000;
            white-space: nowrap;
          }

          .admin-alert-message {
            color: #f3e5e5;
            font-size: 13px;
            font-weight: 850;
            line-height: 1.7;
          }

          .admin-alert-link {
            color: #f4d35e;
            text-decoration: none;
            font-size: 12px;
            font-weight: 1000;
            white-space: nowrap;
            padding: 7px 10px;
            border-radius: 8px;
            border: 1px solid rgba(244,211,94,.28);
            background: rgba(216,170,25,.055);
          }

          .admin-alert-link:hover {
            background: rgba(216,170,25,.12);
            border-color: rgba(244,211,94,.58);
          }

          .admin-summary-card.zoom {
            border-color: rgba(216,170,25,.34);
          }

          .admin-summary-card.zoom.is-live {
            border-color: rgba(255,92,102,.68);
            background:
              radial-gradient(
                circle at 88% 8%,
                rgba(180,35,45,.18),
                transparent 35%
              ),
              linear-gradient(
                180deg,
                #1b1518,
                #100f13
              );
            box-shadow:
              0 12px 30px rgba(0,0,0,.18),
              0 0 28px rgba(180,35,45,.12);
          }

          .admin-live-compact-row {
            display: flex;
            align-items: flex-start;
            gap: 10px;
            min-width: 0;
          }

          .admin-live-compact-main {
            min-width: 0;
            flex: 1;
          }

          .admin-live-status {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            margin-top: 12px;
            padding: 6px 10px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 1000;
          }

          .admin-live-status.scheduled {
            color: #f4d35e;
            border: 1px solid rgba(244,211,94,.32);
            background: rgba(216,170,25,.07);
          }

          .admin-live-status.live {
            color: #fff;
            border: 1px solid rgba(255,110,120,.7);
            background: #a92f38;
            box-shadow:
              0 0 0 0 rgba(255,78,89,.42);
            animation:
              adminLivePulse 1.45s ease-out infinite;
          }

          @keyframes adminLivePulse {
            0% {
              box-shadow:
                0 0 0 0 rgba(255,78,89,.42);
            }
            70% {
              box-shadow:
                0 0 0 9px rgba(255,78,89,0);
            }
            100% {
              box-shadow:
                0 0 0 0 rgba(255,78,89,0);
            }
          }

          .admin-live-action {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 34px;
            padding: 6px 10px;
            border-radius: 9px;
            cursor: pointer;
            font-size: 12px;
            font-weight: 1000;
            transition:
              transform .12s ease,
              filter .18s ease;
          }

          .admin-live-action:hover {
            transform: translateY(-1px);
            filter: brightness(1.12);
          }

          .admin-live-action.start {
            border: 1px solid #ff737b;
            background: #a92f38;
            color: #fff;
          }

          .admin-live-action.end {
            border: 1px solid rgba(255,110,120,.48);
            background: rgba(130,25,32,.24);
            color: #ff9da4;
          }

          .admin-live-image-link {
            display: inline-flex;
            width: 78px;
            height: 58px;
            margin-top: 8px;
            border-radius: 9px;
            overflow: hidden;
            border:
              1px solid rgba(244,211,94,.30);
            background: #090a0d;
            cursor: zoom-in;
            flex: 0 0 auto;
          }

          .admin-live-image {
            display: block;
            width: 100%;
            height: 100%;
            object-fit: cover;
            transition:
              transform .18s ease,
              filter .18s ease;
          }

          .admin-live-image-link:hover
          .admin-live-image {
            transform: scale(1.01);
            filter: brightness(1.06);
          }

          .admin-live-image-hint {
            display: none;
          }

          .admin-zoom-title {
            margin-top: 2px;
            color: #ffffff;
            font-size: 15px;
            line-height: 1.45;
            font-weight: 1000;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .admin-zoom-date {
            color: #f4d35e;
            font-size: 14px;
            line-height: 1.5;
            font-weight: 1000;
            margin-top: 7px;
          }

          .admin-zoom-note {
            margin-top: 7px;
            color: #d9dce2;
            font-size: 11px;
            line-height: 1.55;
            font-weight: 800;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
          }

          .admin-zoom-code {
            margin-top: 7px;
            padding: 6px 8px;
            border-radius: 9px;
            border: 1px solid rgba(255,255,255,.08);
            background: rgba(255,255,255,.035);
            color: #e5e7eb;
            font-size: 12px;
            font-weight: 900;
            line-height: 1.6;
          }

          .admin-zoom-actions {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
            margin-top: 10px;
          }

          .admin-summary-card.zoom
          .admin-zoom-actions {
            margin-top: auto;
            padding-top: 10px;
          }

          .admin-zoom-link {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 34px;
            padding: 6px 10px;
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

          .admin-zoom-link:hover {
            transform: translateY(-1px);
            background: rgba(216,170,25,.16);
            border-color: rgba(244,211,94,.75);
          }

          .admin-zoom-badge {
            display: inline-flex;
            margin-top: 7px;
            padding: 6px 9px;
            border-radius: 999px;
            color: #a9f3c4;
            border: 1px solid #2a6943;
            background: #10271a;
            font-size: 11px;
            font-weight: 1000;
          }

          .admin-mobile-trades {
            display: none;
          }

          .admin-mobile-trade {
            padding: 14px 0;
            border-bottom:
              1px solid #292c31;
          }

          .admin-mobile-trade:last-child {
            border-bottom: 0;
          }

          .admin-mobile-trade-head {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 10px;
            margin-bottom: 11px;
          }

          .admin-mobile-trade-symbol {
            color: #ffffff;
            font-size: 16px;
            font-weight: 1000;
          }

          .admin-status-badge {
            display: inline-flex;
            align-items: center;
            padding: 5px 9px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 1000;
            border:
              1px solid #3a3f47;
            color: #dfe3e9;
            background: #171a20;
          }

          .admin-status-badge.success {
            color: #84e9a8;
            border-color: #2d6943;
            background: #12351f;
          }

          .admin-status-badge.danger {
            color: #ff9ca3;
            border-color: #6a3438;
            background: #351619;
          }

          .admin-status-badge.active {
            color: #ffe07a;
            border-color: #77611d;
            background: #34290d;
          }

          .admin-mobile-trade-grid {
            display: grid;
            grid-template-columns:
              repeat(
                2,
                minmax(0, 1fr)
              );
            gap: 9px;
          }

          .admin-mobile-field {
            padding: 9px 10px;
            border-radius: 9px;
            background: #0c0e12;
            border:
              1px solid #292d34;
          }

          .admin-mobile-field span {
            display: block;
            color: #9da3ad;
            font-size: 10px;
            margin-bottom: 4px;
          }

          .admin-mobile-field strong {
            color: #ffffff;
            font-size: 13px;
            line-height: 1.5;
          }


          /* حجم CALL / PUT داخل قائمة المراقبة فقط */
          .admin-mini-value.admin-watch-bias,
          .admin-mini-value.admin-watch-bias.trade-call,
          .admin-mini-value.admin-watch-bias.trade-put {
            font-size: 18px !important;
            font-weight: 1000 !important;
            line-height: 1.25;
          }

          .admin-mini-value.admin-watch-bias.trade-call {
            color: #69e58c !important;
          }

          .admin-mini-value.admin-watch-bias.trade-put {
            color: #ff6f7b !important;
          }

          @media (max-width: 1280px) {
            .admin-summary-grid {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0,1fr)
                );
            }

            .admin-summary-card,
            .admin-summary-card.latest,
            .admin-summary-card.zoom {
              height: auto;
              min-height: 300px;
            }
          }

          @media (max-width: 1200px) {
            .admin-stats {
              grid-template-columns:
                repeat(
                  3,
                  minmax(0, 1fr)
                );
            }

          }

          @media (max-width: 980px) {
            .admin-summary-grid {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0,1fr)
                );
            }

            .admin-quick-actions {
              grid-template-columns: 1fr;
            }
          }

          .admin-watch-bias {
            font-size: 18px;
            font-weight: 1000;
            line-height: 1.2;
            letter-spacing: 0.2px;
          }

          .admin-watch-bias.trade-call {
            color: #4ade80;
          }

          .admin-watch-bias.trade-put {
            color: #ff5c6c;
          }

          @media (max-width: 860px) {
            .admin-stats {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0,1fr)
                );
            }

            .admin-market-strip {
              grid-template-columns: 1fr;
              align-items: start;
            }

            .admin-market-time {
              text-align: right;
            }
          }


          /* =========================================
             iPad / iPad Air — الصفحة الرئيسية فقط
             إصلاح القص مع الحفاظ على ترتيب البوكسات كما هو
             ========================================= */
          @media (min-width: 701px) and (max-width: 1180px) {
            .admin-dashboard {
              width: 100%;
              max-width: 100%;
              min-width: 0;
              padding: 14px;
              gap: 14px;
              overflow-x: hidden;
              box-sizing: border-box;
            }

            .admin-dashboard > * {
              min-width: 0;
              max-width: 100%;
              box-sizing: border-box;
            }

            .admin-header,
            .admin-header > *,
            .admin-stats,
            .admin-stat,
            .admin-market-strip,
            .admin-market-strip-main,
            .admin-quick-actions,
            .admin-quick-link,
            .admin-summary-grid,
            .admin-summary-card,
            .admin-open-card,
            .admin-summary-head,
            .admin-mini-row,
            .admin-live-compact-row,
            .admin-live-compact-main,
            .admin-zoom-actions {
              min-width: 0;
              max-width: 100%;
              box-sizing: border-box;
            }

            .admin-header h1 {
              font-size: clamp(28px, 3vw, 36px);
            }

            .admin-stats {
              grid-template-columns:
                repeat(3, minmax(0, 1fr)) !important;
              gap: 7px;
            }

            .admin-stat {
              min-width: 0;
              padding: 10px 7px;
            }

            .admin-stat span {
              font-size: 10px;
              line-height: 1.35;
            }

            .admin-stat strong {
              font-size: 21px;
            }

            .admin-stat small {
              font-size: 8px;
              line-height: 1.35;
            }

            .admin-market-strip {
              gap: 8px;
              padding: 9px 10px;
            }

            .admin-market-strip-title,
            .admin-market-momentum,
            .admin-market-time {
              white-space: normal;
              overflow-wrap: anywhere;
            }

            .admin-quick-link {
              padding-inline: 8px;
              font-size: 13px;
              white-space: normal;
              text-align: center;
            }

            .admin-summary-card {
              padding: 13px;
            }

            .admin-summary-head {
              flex-wrap: wrap;
            }

            .admin-summary-head h3 {
              font-size: 17px;
            }

            .admin-mini-symbol,
            .admin-mini-value,
            .admin-latest-time,
            .admin-latest-note,
            .admin-zoom-title,
            .admin-zoom-note,
            .admin-zoom-code {
              min-width: 0;
              max-width: 100%;
              overflow-wrap: anywhere;
            }

            .admin-open-card {
              overflow: hidden;
            }

            .admin-open-table-wrap {
              width: 100%;
              max-width: 100%;
              min-width: 0;
              overflow-x: auto;
              -webkit-overflow-scrolling: touch;
            }

            .admin-open-table {
              min-width: 760px;
            }

            .admin-alert-banner {
              min-width: 0;
              max-width: 100%;
            }

            .admin-alert-message {
              min-width: 0;
              overflow-wrap: anywhere;
            }
          }

          @media (max-width: 700px) {
            .admin-summary-grid {
              grid-template-columns: 1fr;
            }

            .admin-latest-note {
              height: 165px;
            }

            .admin-summary-card,
            .admin-summary-card.latest,
            .admin-summary-card.zoom {
              height: auto;
              min-height: 0;
            }

            .admin-summary-card {
              padding: 14px;
            }

            .admin-live-compact-row {
              flex-direction: column;
              align-items: stretch;
            }

            .admin-live-image-link {
              width: 100%;
              height: 150px;
            }

            .admin-summary-card.zoom
            .admin-zoom-actions {
              margin-top: 10px;
              padding-top: 0;
            }

            .admin-alert-banner {
              grid-template-columns: 1fr;
              align-items: start;
            }

            .admin-alert-link {
              width: fit-content;
            }

            .admin-dashboard {
              padding: 14px;
              gap: 14px;
            }

            .admin-stats {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0,1fr)
                );
            }

            .admin-stat {
              min-height: 102px;
              padding: 14px;
            }

            .admin-stat strong {
              font-size: 24px;
            }

            .admin-open-table-wrap {
              display: none;
            }

            .admin-mobile-trades {
              display: block;
            }
          }

          @media (max-width: 440px) {
            .admin-stats {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0,1fr)
                );
            }

            .admin-mobile-trade-grid {
              grid-template-columns: 1fr;
            }
          }
        `}</style>

        <UpcomingCourseBanner academyHref="/admin/academy" />

        <div className="admin-header">
          <div>
            <h1>الرئيسية</h1>

            <p>
              ملخص سريع لأهم ما يحدث
              في منصة التداول الذهبي.
            </p>
          </div>

          <span className="admin-welcome">
            <span className="admin-welcome-dot" />
            مرحبًا {firstName} • مدربة
          </span>
        </div>

        <DashboardAlert
          initialAlerts={
            visiblePlatformAlerts
          }
          href="/admin/manage-alerts"
          hrefLabel="عرض التنبيهات"
        />

        {marketDirectionVisible ? (
          <div className="admin-market-strip">
            <div className="admin-market-strip-title">
              اتجاه السوق
            </div>

            <div className="admin-market-strip-main">
              <span
                className={`admin-market-direction ${
                  marketDirection === "negative"
                    ? "negative"
                    : marketDirection === "neutral"
                      ? "neutral"
                      : ""
                }`}
              >
                {marketDirectionLabel}
              </span>

              <span className="admin-market-momentum">
                {marketMomentumTypeLabel}{" "}
                {marketMomentumStrengthLabel}
              </span>
            </div>

            <div className="admin-market-time">
              آخر تحديث:{" "}
              {marketDirectionUpdatedLabel}
            </div>
          </div>
        ) : null}

        <div className="admin-stats">
          <Link href="/admin/members" className="admin-stat members">
            <span>👥 عدد الأعضاء</span>
            <strong>{membersTotal ?? 0}</strong>
            <small>
              {membersPending
                ? `${membersPending} بانتظار الاعتماد`
                : "إجمالي المسجلين"}
            </small>
          </Link>

          <div className="admin-stat green">
            <span>صفقات رابحة</span>
            <StatSplit stock={homeStats.stock.winning} option={homeStats.option.winning} color="#69e58c" />
            <small>حققت هدفًا أو أُغلقت بربح</small>
          </div>

          <div className="admin-stat red">
            <span>صفقات خاسرة</span>
            <StatSplit stock={homeStats.stock.losing} option={homeStats.option.losing} color="#ff6f7b" />
            <small>أُغلقت بخسارة بلا هدف</small>
          </div>

          <div className="admin-stat">
            <span>صفقات قائمة</span>
            <StatSplit stock={homeStats.stock.open} option={homeStats.option.open} />
            <small>لا تزال مفتوحة</small>
          </div>

          <div className="admin-stat">
            <span>صفقات مغلقة</span>
            <StatSplit stock={homeStats.stock.closed} option={homeStats.option.closed} />
            <small>كل الصفقات المغلقة</small>
          </div>

          <div className="admin-stat">
            <span>نسبة النجاح</span>
            <StatSplit stock={homeStats.stock.successRate} option={homeStats.option.successRate} suffix="%" />
            <small>للصفقات المغلقة</small>
          </div>
        </div>

        <div className="admin-quick-actions">
          <Link
            href="/admin/manage-trades"
            className="admin-quick-link"
          >
            🚀 إدارة الصفقات
          </Link>

          <Link
            href="/admin/manage-alerts"
            className="admin-quick-link"
          >
            🔔 إرسال التنبيهات
          </Link>

          <Link
            href="/admin/tradingview-tools"
            className="admin-quick-link"
          >
            🧩 TradingView
          </Link>
        </div>

        <TestPushButton />

        <div className="admin-summary-grid">
          <div className="admin-summary-card">
            <div className="admin-summary-head">
              <h3>
                ⭐ المفضلة
              </h3>

              <Link
                className="admin-view-all"
                href="/admin/favorites"
              >
                عرض الكل
              </Link>
            </div>

            {favoritePreview.length ===
            0 ? (
              <div className="admin-empty">
                لا توجد عناصر مفضلة
                حاليًا.
              </div>
            ) : (
              favoritePreview.map(
                (item) => (
                  <div
                    className="admin-mini-row"
                    key={item.id}
                  >
                    <span className="admin-mini-symbol">
                      {item.symbol}
                    </span>

                    <span
                      className={`admin-mini-value admin-watch-bias ${
                        item.option_bias === "call"
                          ? "trade-call"
                          : item.option_bias === "put"
                            ? "trade-put"
                            : ""
                      }`}
                      style={{
                        fontSize: "20px",
                        fontWeight: 1000,
                        lineHeight: 1.25,
                        color:
                          item.option_bias === "call"
                            ? "#4ade80"
                            : item.option_bias === "put"
                              ? "#ff5c6c"
                              : undefined,
                      }}
                    >
                      {item.option_bias ===
                      "call"
                        ? "CALL"
                        : item.option_bias ===
                            "put"
                          ? "PUT"
                          : "👀 مراقبة"}
                    </span>
                  </div>
                )
              )
            )}
          </div>

          <div className="admin-summary-card">
            <div className="admin-summary-head">
              <h3>
                👀 قائمة المراقبة
              </h3>

              <Link
                className="admin-view-all"
                href="/admin/manage-watchlist"
              >
                عرض الكل
              </Link>
            </div>

            {watchPreview.length ===
            0 ? (
              <div className="admin-empty">
                لا توجد شركات تحت
                المراقبة حاليًا.
              </div>
            ) : (
              watchPreview.map(
                (item) => (
                  <div
                    className="admin-mini-row"
                    key={item.id}
                  >
                    <span className="admin-mini-symbol admin-watch-symbol">
                      {item.symbol}
                    </span>

                    <span
                      className={`admin-mini-value admin-watch-bias ${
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
                          : "مراقبة"}
                    </span>
                  </div>
                )
              )
            )}
          </div>

          <div className="admin-summary-card latest">
            <div className="admin-summary-head">
              <h3>
                🕘 آخر تحديث
              </h3>
            </div>

            {latestTrade ? (
              <>
                <div
                  className={`admin-latest-symbol ${
                    latestTrade.option_type === "call"
                      ? "trade-call"
                      : latestTrade.option_type === "put"
                        ? "trade-put"
                        : ""
                  }`}
                >
                  {
                    latestTrade.symbol
                  }

                  {latestTrade.option_type
                    ? ` — ${latestTrade.option_type.toUpperCase()}`
                    : ""}
                </div>

                <div className="admin-latest-status">
                  {latestTradeActionLabel}
                </div>

                <div className="admin-latest-time">
                  <span aria-hidden="true">🗓️</span>
                  <span>
                    {latestTradeUpdatedLabel}
                  </span>
                </div>

                <div className="admin-latest-note">
                  {latestTradeUpdateNote}
                </div>
              </>
            ) : (
              <div className="admin-empty">
                لا توجد تحديثات حاليًا.
              </div>
            )}
          </div>

          <div
            id="academy"
            className={`admin-summary-card zoom ${
              dashboardMeetingState === "live"
                ? "is-live"
                : ""
            }`}
          >
            <div className="admin-summary-head">
              <h3>
                📡 اللقاءات المباشرة
              </h3>

              <Link
                className="admin-view-all"
                href="/admin/academy"
              >
                إدارة
              </Link>
            </div>

            {dashboardMeeting ? (
              <>
                <div className="admin-zoom-title">
                  {dashboardMeeting.title ||
                    "لقاء مباشر"}
                </div>

                <span
                  className={`admin-live-status ${
                    dashboardMeetingState ===
                    "live"
                      ? "live"
                      : "scheduled"
                  }`}
                >
                  {dashboardMeetingState ===
                  "live"
                    ? "🔴 مباشر الآن"
                    : "📅 لقاء قادم"}
                </span>

                <div className="admin-zoom-date">
                  {dashboardMeetingDateLabel}
                </div>

                <div className="admin-live-compact-row">
                  <div className="admin-live-compact-main">
                    <div className="admin-zoom-note">
                      {dashboardMeeting.description ||
                        liveKindLabel(
                          dashboardMeeting.live_kind
                        )}
                    </div>

                    <div className="admin-zoom-code">
                      🏷️ نوع اللقاء:{" "}
                      {liveKindLabel(
                        dashboardMeeting.live_kind
                      )}
                    </div>
                  </div>

                  {dashboardMeetingImageUrl ? (
                    <a
                      className="admin-live-image-link"
                      href={dashboardMeetingImageUrl}
                      target="_blank"
                      rel="noreferrer"
                      title="عرض الصورة بحجم كبير"
                    >
                      <img
                        className="admin-live-image"
                        src={dashboardMeetingImageUrl}
                        alt={`أهداف ${dashboardMeeting.title || "اللقاء"}`}
                      />
                    </a>
                  ) : null}
                </div>

                {dashboardMeeting.meeting_code ? (
                  <div className="admin-zoom-code">
                    🔐 كود / كلمة المرور:{" "}
                    {
                      dashboardMeeting.meeting_code
                    }
                  </div>
                ) : null}

                <div className="admin-zoom-actions">
                  {dashboardMeetingState ===
                  "scheduled" ? (
                    <form
                      action={
                        updateDashboardLiveState
                      }
                    >
                      <input
                        type="hidden"
                        name="item_id"
                        value={
                          dashboardMeeting.id
                        }
                      />
                      <input
                        type="hidden"
                        name="next_state"
                        value="live"
                      />
                      <button
                        type="submit"
                        className="admin-live-action start"
                      >
                        🔴 تفعيل اللقاء الآن
                      </button>
                    </form>
                  ) : null}

                  {dashboardMeetingState ===
                  "live" ? (
                    <form
                      action={
                        updateDashboardLiveState
                      }
                    >
                      <input
                        type="hidden"
                        name="item_id"
                        value={
                          dashboardMeeting.id
                        }
                      />
                      <input
                        type="hidden"
                        name="next_state"
                        value="ended"
                      />
                      <button
                        type="submit"
                        className="admin-live-action end"
                      >
                        ⛔ إنهاء اللقاء
                      </button>
                    </form>
                  ) : null}

                  {dashboardMeeting.external_url ? (
                    <a
                      className="admin-zoom-link"
                      href={
                        dashboardMeeting.external_url
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      🔗 فتح رابط اللقاء
                    </a>
                  ) : null}

                  <Link
                    className="admin-zoom-link"
                    href="/admin/academy"
                  >
                    🎓 إدارة الأكاديمية
                  </Link>
                </div>

                <span className="admin-zoom-badge">
                  ✅ مرتبطة بالأكاديمية
                </span>
              </>
            ) : (
              <>
                <div className="admin-zoom-date">
                  لا يوجد لقاء قادم حاليًا
                </div>

                <div className="admin-zoom-note">
                  عند جدولة لقاء من الأكاديمية
                  سيظهر هنا تلقائيًا، ويمكنك
                  تفعيله مباشرة من الرئيسية.
                </div>

                <Link
                  className="admin-zoom-link"
                  href="/admin/academy"
                >
                  📅 جدولة لقاء
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="admin-open-card">
          <div className="admin-summary-head">
            <h3>
              🚀 الصفقات المفتوحة
            </h3>

            <Link
              className="admin-view-all"
              href="/admin/manage-trades"
            >
              عرض الكل
            </Link>
          </div>

          {openPreview.length === 0 ? (
            <div className="admin-empty">
              لا توجد صفقات مفتوحة
              حاليًا.
            </div>
          ) : (
            <>
              <div className="admin-open-table-wrap">
                <table className="admin-open-table">
                  <thead>
                    <tr>
                      <th>
                        الشركة
                      </th>

                      <th>
                        النوع
                      </th>

                      <th>
                        الدخول
                      </th>

                      <th>
                        الوقف
                      </th>

                      <th>
                        🎯 أهداف الشارت
                      </th>

                      <th>
                        💰 أهداف العقد
                      </th>

                      <th>
                        الحالة
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {openPreview.map(
                      (trade) => (
                        <tr key={trade.id}>
                          <td>
                            <strong
                              className={
                                trade.option_type === "call"
                                  ? "trade-call"
                                  : trade.option_type === "put"
                                    ? "trade-put"
                                    : ""
                              }
                            >
                              {
                                trade.symbol
                              }

                            </strong>
                          </td>

                          <td>
                            <span className="admin-type-stack">
                              <span
                                className={`admin-asset-badge ${trade.asset_type === "option" ? "option" : "stock"}`}
                              >
                                {trade.asset_type === "option" ? "📜 أوبشن" : "📈 سهم"}
                              </span>
                              {trade.asset_type === "option" && trade.option_type ? (
                                <span
                                  className={`admin-option-side ${trade.option_type === "put" ? "put" : "call"}`}
                                >
                                  {trade.option_type.toUpperCase()}
                                </span>
                              ) : null}
                            </span>
                          </td>

                          <td>
                            {trade.entry_price ??
                              "—"}
                          </td>

                          <td>
                            {trade.stop_loss ??
                              "—"}
                          </td>

                          <td>
                            {([1, 2, 3, 4, 5, 6] as const)
                              .filter((index) => {
                                const value = trade[`chart_target_${index}`];
                                return value !== null && value !== undefined;
                              })
                              .map((index, itemIndex, items) => (
                                <span key={`chart-${trade.id}-${index}`}>
                                  <span
                                    style={{
                                      color: trade[`chart_target_${index}_hit_at`]
                                        ? "#69e58c"
                                        : "#ffffff",
                                      fontWeight: 1000,
                                    }}
                                  >
                                    {trade[`chart_target_${index}`]}
                                  </span>
                                  {itemIndex < items.length - 1 ? " | " : ""}
                                </span>
                              ))}
                          </td>

                          <td>
                            {trade.asset_type !== "option" ? (
                              <span className="admin-stock-dash" title="سهم — لا توجد أهداف عقد">— —</span>
                            ) : null}
                            {([1, 2, 3, 4, 5, 6] as const)
                              .filter((index) => {
                                const value = trade[`contract_target_${index}`];
                                return (
                                  trade.asset_type === "option" &&
                                  value !== null &&
                                  value !== undefined
                                );
                              })
                              .map((index, itemIndex, items) => (
                                <span key={`contract-${trade.id}-${index}`}>
                                  <span
                                    style={{
                                      color: trade[`contract_target_${index}_hit_at`]
                                        ? "#69e58c"
                                        : "#ffffff",
                                      fontWeight: 1000,
                                    }}
                                  >
                                    ${trade[`contract_target_${index}`]}
                                  </span>
                                  {itemIndex < items.length - 1 ? " | " : ""}
                                </span>
                              ))}
                          </td>

                          <td>
                            {(() => {
                              const achieved =
                                achievedTargetStatuses(
                                  trade
                                );

                              if (
                                !achieved.chart &&
                                !achieved.contract
                              ) {
                                return statusLabel(
                                  trade.status
                                );
                              }

                              return (
                                <div
                                  style={{
                                    display: "grid",
                                    gap: 4,
                                  }}
                                >
                                  <span>
                                    {achieved.chart ||
                                      "لم يتحقق هدف للشارت"}
                                  </span>
                                  <span>
                                    {trade.asset_type === "option"
                                      ? achieved.contract ||
                                        "لم يتحقق هدف للعقد"
                                      : null}
                                  </span>
                                </div>
                              );
                            })()}
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>

              <div className="admin-mobile-trades">
                {openPreview.map(
                  (trade) => (
                    <div
                      key={trade.id}
                      className="admin-mobile-trade"
                    >
                      <div className="admin-mobile-trade-head">
                        <div
                          className={`admin-mobile-trade-symbol ${
                            trade.option_type === "call"
                              ? "trade-call"
                              : trade.option_type === "put"
                                ? "trade-put"
                                : ""
                          }`}
                        >
                          {trade.symbol}
                          {trade.option_type
                            ? ` - ${trade.option_type.toUpperCase()}`
                            : ""}
                        </div>

                        <span
                          className={`admin-status-badge ${statusClass(
                            trade.status
                          )}`}
                        >
                          {(() => {
                            const achieved =
                              achievedTargetStatuses(
                                trade
                              );

                            if (
                              !achieved.chart &&
                              !achieved.contract
                            ) {
                              return statusLabel(
                                trade.status
                              );
                            }

                            return (
                              <span
                                style={{
                                  display: "grid",
                                  gap: 2,
                                }}
                              >
                                <span>
                                  {achieved.chart ||
                                    "لم يتحقق هدف للشارت"}
                                </span>
                                <span>
                                  {achieved.contract ||
                                    "لم يتحقق هدف للعقد"}
                                </span>
                              </span>
                            );
                          })()}
                        </span>
                      </div>

                      <div className="admin-mobile-trade-grid">
                        <div className="admin-mobile-field">
                          <span>
                            الدخول
                          </span>
                          <strong>
                            {trade.entry_price ??
                              "—"}
                          </strong>
                        </div>

                        <div className="admin-mobile-field">
                          <span>
                            الوقف
                          </span>
                          <strong>
                            {trade.stop_loss ??
                              "—"}
                          </strong>
                        </div>

                        <div className="admin-mobile-field">
                          <span>🎯 أهداف الشارت</span>
                          <strong>
                            {([1, 2, 3, 4, 5, 6] as const)
                              .filter((index) => {
                                const value = trade[`chart_target_${index}`];
                                return value !== null && value !== undefined;
                              })
                              .map((index, itemIndex, items) => (
                                <span key={`chart-${trade.id}-${index}`}>
                                  <span
                                    style={{
                                      color: trade[`chart_target_${index}_hit_at`]
                                        ? "#69e58c"
                                        : "#ffffff",
                                      fontWeight: 1000,
                                    }}
                                  >
                                    {trade[`chart_target_${index}`]}
                                  </span>
                                  {itemIndex < items.length - 1 ? " | " : ""}
                                </span>
                              ))}
                          </strong>
                        </div>

                        <div className="admin-mobile-field">
                          <span>💰 أهداف العقد</span>
                          <strong>
                            {trade.asset_type !== "option" ? (
                              <span className="admin-stock-dash">— —</span>
                            ) : null}
                            {([1, 2, 3, 4, 5, 6] as const)
                              .filter((index) => {
                                const value = trade[`contract_target_${index}`];
                                return (
                                  trade.asset_type === "option" &&
                                  value !== null &&
                                  value !== undefined
                                );
                              })
                              .map((index, itemIndex, items) => (
                                <span key={`contract-${trade.id}-${index}`}>
                                  <span
                                    style={{
                                      color: trade[`contract_target_${index}_hit_at`]
                                        ? "#69e58c"
                                        : "#ffffff",
                                      fontWeight: 1000,
                                    }}
                                  >
                                    ${trade[`contract_target_${index}`]}
                                  </span>
                                  {itemIndex < items.length - 1 ? " | " : ""}
                                </span>
                              ))}
                          </strong>
                        </div>

                        <div className="admin-mobile-field">
                          <span>
                            النوع
                          </span>
                          <strong>
                            {trade.asset_type ===
                            "option"
                              ? "أوبشن"
                              : "سهم"}
                          </strong>
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </AppShell>
  );
}
