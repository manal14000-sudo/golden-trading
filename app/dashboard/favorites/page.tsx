import { revalidatePath } from "next/cache";
import { filterByAssetAccess, loadAssetAccess } from "@/lib/membership/access";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

type FavoriteRow = {
  id: string;
  item_type: "zone" | "watchlist" | "trade";
  item_id: string;
  created_at: string;
};

type Zone = {
  id: string;
  symbol: string;
  company_name: string | null;
  zone_type: "support" | "resistance";
  option_bias: "call" | "put" | null;
  price_from: number | null;
  price_to: number | null;
  timeframe: string | null;
  importance: "low" | "medium" | "high";
  status: "active" | "inactive";
  is_visible: boolean;
  entry_signal_status:
    | "waiting"
    | "ready"
    | "entered"
    | "blocked"
    | "archived";
  entry_signal_note: string | null;
  notes: string | null;
  chart_image_path: string | null;
};

type Trade = {
  id: number;
  symbol: string;
  company_name: string | null;
  asset_type: string | null;
  trading_style: string | null;
  option_type: string | null;
  strike_price: number | null;
  expiration_date: string | null;
  entry_price: number | null;
  entry_zone: string | null;
  chart_target_1: number | null;
  chart_target_2: number | null;
  chart_target_3: number | null;
  chart_target_4: number | null;
  chart_target_5: number | null;
  chart_target_6: number | null;
  contract_target_1: number | null;
  contract_target_2: number | null;
  contract_target_3: number | null;
  contract_target_4: number | null;
  contract_target_5: number | null;
  contract_target_6: number | null;
  stop_loss: number | null;
  status: string | null;
  notes: string | null;
  chart_image_path: string | null;
  contract_image_path: string | null;
  expected_success_rate: number | null;
  expected_profit: string | null;
  send_to_site: boolean | null;
  created_at: string | null;
};

type TradeNote = {
  id: string | number;
  trade_id: string | number;
  note: string;
  created_at: string;
};

type WatchlistItem = {
  id: string;
  symbol: string;
  company_name: string | null;
  watch_status:
    | "watching"
    | "near_support"
    | "near_resistance"
    | "waiting_confirmation"
    | "ready_entry"
    | "paused";
  important_level: string | null;
  option_bias: "call" | "put" | null;
  note: string | null;
  is_visible: boolean;
  created_at: string | null;
};

function zoneTypeLabel(
  type: Zone["zone_type"]
) {
  return type === "resistance"
    ? "مقاومة"
    : "دعم";
}

function optionBiasLabel(
  value: Zone["option_bias"]
) {
  switch (value) {
    case "call":
      return "CALL";
    case "put":
      return "PUT";
    default:
      return "غير محدد";
  }
}

function optionBiasClass(
  value: Zone["option_bias"]
) {
  switch (value) {
    case "call":
      return "call";
    case "put":
      return "put";
    default:
      return "unset";
  }
}

function timeframeLabel(
  timeframe: string | null
) {
  switch (timeframe) {
    case "1m":
      return "1 دقيقة";
    case "5m":
      return "5 دقائق";
    case "15m":
      return "15 دقيقة";
    case "30m":
      return "30 دقيقة";
    case "1h":
      return "ساعة";
    case "4h":
      return "4 ساعات";
    case "weekly":
      return "أسبوعي";
    case "monthly":
      return "شهري";
    default:
      return "يومي";
  }
}

function importanceLabel(
  value: Zone["importance"]
) {
  switch (value) {
    case "high":
      return "عالية";
    case "low":
      return "منخفضة";
    default:
      return "متوسطة";
  }
}

function entrySignalLabel(
  value: Zone["entry_signal_status"]
) {
  switch (value) {
    case "ready":
      return "صالحة للدخول";
    case "entered":
      return "تم الدخول";
    case "blocked":
      return "ممنوع الدخول";
    case "archived":
      return "منتهية / مؤرشفة";
    default:
      return "انتظار / مراقبة";
  }
}

function watchStatusLabel(
  status: WatchlistItem["watch_status"]
) {
  switch (status) {
    case "near_support":
      return "قرب الدعم";
    case "near_resistance":
      return "قرب المقاومة";
    case "waiting_confirmation":
      return "انتظار تأكيد";
    case "ready_entry":
      return "جاهزة للدخول";
    case "paused":
      return "موقوفة";
    default:
      return "تحت المراقبة";
  }
}

function watchStatusEmoji(
  status: WatchlistItem["watch_status"]
) {
  switch (status) {
    case "near_support":
      return "🟢";
    case "near_resistance":
      return "🔴";
    case "waiting_confirmation":
      return "🟡";
    case "ready_entry":
      return "✅";
    case "paused":
      return "⏸";
    default:
      return "◉";
  }
}

function watchOptionBiasLabel(
  value: WatchlistItem["option_bias"]
) {
  if (value === "call") return "CALL";
  if (value === "put") return "PUT";
  return "غير محدد";
}

function watchOptionBiasClass(
  value: WatchlistItem["option_bias"]
) {
  if (value === "call") return "call";
  if (value === "put") return "put";
  return "unset";
}

function formatDate(
  value: string | null
) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "ar-SA-u-ca-gregory",
    {
      timeZone: "Asia/Riyadh",
      year: "numeric",
      month: "short",
      day: "numeric",
    }
  ).format(date);
}

function priceText(
  from: number | null,
  to: number | null
) {
  if (
    from === null ||
    from === undefined
  ) {
    return "—";
  }

  if (
    to === null ||
    to === undefined ||
    Number(to) === Number(from)
  ) {
    return String(from);
  }

  return `${from} - ${to}`;
}

export default async function TraineeFavoritesPage() {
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
    redirect("/dashboard/favorites");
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
    data: favoriteRowsData,
    error: favoritesError,
  } = await supabase
    .from("favorites")
    .select(`
      id,
      item_type,
      item_id,
      created_at
    `)
    .eq("user_id", user.id)
    .order("created_at", {
      ascending: false,
    });

  if (favoritesError) {
    throw new Error(
      "تعذر قراءة المفضلة: " +
        favoritesError.message
    );
  }

  const favoriteRows =
    (favoriteRowsData || []) as FavoriteRow[];

  const zoneFavoriteIds =
    favoriteRows
      .filter(
        (row) =>
          row.item_type === "zone"
      )
      .map((row) => row.item_id);

  let zones: Zone[] = [];

  if (zoneFavoriteIds.length > 0) {
    const {
      data: zonesData,
      error: zonesError,
    } = await supabase
      .from("market_zones")
      .select(`
        id,
        symbol,
        company_name,
        zone_type,
        option_bias,
        price_from,
        price_to,
        timeframe,
        importance,
        status,
        is_visible,
        entry_signal_status,
        entry_signal_note,
        notes,
        chart_image_path
      `)
      .in("id", zoneFavoriteIds)
      .eq("status", "active")
      .eq("is_visible", true);

    if (zonesError) {
      throw new Error(
        "تعذر قراءة المناطق المفضلة: " +
          zonesError.message
      );
    }

    zones =
      (zonesData || []) as Zone[];

    const orderMap = new Map(
      zoneFavoriteIds.map(
        (id, index) => [id, index]
      )
    );

    zones.sort(
      (a, b) =>
        (orderMap.get(a.id) ?? 9999) -
        (orderMap.get(b.id) ?? 9999)
    );
  }

  const watchlistFavoriteIds =
    favoriteRows
      .filter(
        (row) =>
          row.item_type === "watchlist"
      )
      .map((row) => row.item_id);

  let watchlistItems: WatchlistItem[] = [];

  if (watchlistFavoriteIds.length > 0) {
    const {
      data: watchlistData,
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
        created_at,
        asset_type
      `)
      .in("id", watchlistFavoriteIds)
      .eq("is_visible", true);

    if (watchlistError) {
      throw new Error(
        "تعذر قراءة المراقبة المفضلة: " +
          watchlistError.message
      );
    }

    // صلاحيات العضويات: المراقبة المفضلة حسب نوع العضوية
    watchlistItems = filterByAssetAccess(
      (watchlistData || []) as WatchlistItem[],
      await loadAssetAccess(supabase, user.id),
      (item) => (item as { asset_type?: string | null }).asset_type || "option"
    );

    const watchOrderMap = new Map(
      watchlistFavoriteIds.map(
        (id, index) => [id, index]
      )
    );

    watchlistItems.sort(
      (a, b) =>
        (watchOrderMap.get(a.id) ?? 9999) -
        (watchOrderMap.get(b.id) ?? 9999)
    );
  }

  const tradeFavoriteIds =
    favoriteRows
      .filter(
        (row) => row.item_type === "trade"
      )
      .map((row) => row.item_id);

  let trades: Trade[] = [];

  if (tradeFavoriteIds.length > 0) {
    const {
      data: tradesData,
      error: tradesError,
    } = await supabase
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
        chart_image_path,
        contract_image_path,
        expected_success_rate,
        expected_profit,
        send_to_site,
        created_at
      `)
      .in("id", tradeFavoriteIds)
      .eq("send_to_site", true);

    if (tradesError) {
      throw new Error(
        "تعذر قراءة الصفقات المفضلة: " +
          tradesError.message
      );
    }

    // صلاحيات العضويات: الصفقات المفضلة حسب نوع العضوية
    trades = filterByAssetAccess(
      (tradesData || []) as Trade[],
      await loadAssetAccess(supabase, user.id),
      (trade) => trade.asset_type
    );

    const tradeOrderMap = new Map(
      tradeFavoriteIds.map(
        (id, index) => [String(id), index]
      )
    );

    trades.sort(
      (a, b) =>
        (tradeOrderMap.get(String(a.id)) ?? 9999) -
        (tradeOrderMap.get(String(b.id)) ?? 9999)
    );
  }

  const tradeNotesByTradeId =
    new Map<string, TradeNote[]>();

  if (tradeFavoriteIds.length > 0) {
    const {
      data: tradeNotesData,
      error: tradeNotesError,
    } = await supabase
      .from("trade_notes")
      .select(
        "id, trade_id, note, created_at"
      )
      .in("trade_id", tradeFavoriteIds)
      .order("created_at", {
        ascending: false,
      });

    if (tradeNotesError) {
      console.error(
        "FAVORITES TRADE NOTES READ ERROR:",
        tradeNotesError
      );
    } else {
      for (const note of tradeNotesData || []) {
        const key = String(note.trade_id);
        const current =
          tradeNotesByTradeId.get(key) || [];

        current.push(note as TradeNote);

        tradeNotesByTradeId.set(
          key,
          current
        );
      }
    }
  }

  const chartPaths = Array.from(
    new Set(
      [
        ...zones.map(
          (zone) => zone.chart_image_path
        ),
        ...trades.flatMap((trade) => [
          trade.chart_image_path,
          trade.contract_image_path,
        ]),
      ].filter(
        (path): path is string =>
          Boolean(path)
      )
    )
  );

  const signedUrlMap =
    new Map<string, string>();

  if (chartPaths.length > 0) {
    const {
      data: signedData,
      error: signedError,
    } = await supabase.storage
      .from("trade-charts")
      .createSignedUrls(
        chartPaths,
        60 * 60
      );

    if (
      !signedError &&
      signedData
    ) {
      signedData.forEach(
        (item, index) => {
          const originalPath =
            chartPaths[index];

          if (
            originalPath &&
            item?.signedUrl
          ) {
            signedUrlMap.set(
              originalPath,
              item.signedUrl
            );
          }
        }
      );
    }
  }

  async function removeFavorite(
    formData: FormData
  ) {
    "use server";

    const actionSupabase =
      await createClient();

    const {
      data: { user: actionUser },
      error: actionUserError,
    } = await actionSupabase.auth.getUser();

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
      .select(
        "role, membership_status, subscription_status"
      )
      .eq("id", actionUser.id)
      .maybeSingle();

    if (
      actionProfileError ||
      !actionProfile ||
      actionProfile.role !== "trainee" ||
      actionProfile.membership_status !== "approved" ||
      actionProfile.subscription_status !== "active"
    ) {
      throw new Error(
        "ليس لديك صلاحية تعديل هذه المفضلة."
      );
    }

    const itemType = String(
      formData.get("item_type") || ""
    );

    const itemId = String(
      formData.get("item_id") || ""
    );

    if (
      !["zone", "watchlist", "trade"].includes(
        itemType
      ) ||
      !itemId
    ) {
      throw new Error(
        "بيانات المفضلة غير صالحة."
      );
    }

    const {
      error,
    } = await actionSupabase
      .from("favorites")
      .delete()
      .eq("user_id", actionUser.id)
      .eq("item_type", itemType)
      .eq("item_id", itemId);

    if (error) {
      throw new Error(
        "تعذر إزالة العنصر من المفضلة: " +
          error.message
      );
    }

    revalidatePath(
      "/dashboard/favorites"
    );
    revalidatePath(
      "/dashboard/zones"
    );
    revalidatePath(
      "/dashboard/watchlist"
    );
    revalidatePath(
      "/dashboard/trading"
    );
  }

  const zoneCount =
    favoriteRows.filter(
      (row) =>
        row.item_type === "zone"
    ).length;

  const watchlistCount =
    favoriteRows.filter(
      (row) =>
        row.item_type === "watchlist"
    ).length;

  const tradeCount =
    favoriteRows.filter(
      (row) =>
        row.item_type === "trade"
    ).length;

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "عضو"
      }
      role="trainee"
    >
      <section className="favorites-page">
        <style>{`
          .favorites-page {
            width: 100%;
            box-sizing: border-box;
            padding: 26px;
          }

          .favorites-hero {
            margin-bottom: 18px;
          }

          .favorites-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(
              28px,
              3vw,
              40px
            );
          }

          .favorites-hero p {
            margin: 8px 0 0;
            color: #aeb1b8;
            line-height: 1.8;
          }

          .favorites-kpis {
            display: grid;
            grid-template-columns:
              repeat(
                3,
                minmax(0, 1fr)
              );
            gap: 12px;
            margin-bottom: 18px;
          }

          .favorite-kpi {
            padding: 16px;
            border-radius: 14px;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .18
              );
            background:
              rgba(
                255,
                255,
                255,
                .02
              );
          }

          .favorite-kpi span {
            display: block;
            color: #9ea2aa;
            font-size: 15px;
            font-weight: 900;
            line-height: 1.55;
            margin-bottom: 7px;
          }

          .favorite-kpi strong {
            color: #fff;
            font-size: 27px;
          }

          .favorite-kpi.zones strong {
            color: #f4d35e;
          }

          .favorite-kpi.watchlist strong {
            color: #69e58c;
          }

          .favorite-kpi.trades strong {
            color: #78b7ff;
          }

          .favorite-section {
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .22
              );
            background:
              rgba(
                255,
                255,
                255,
                .018
              );
            border-radius: 16px;
            padding: 18px;
            margin-bottom: 18px;
          }

          .favorite-section-title {
            margin: 0 0 14px;
            color: #f4d35e;
            font-size: 20px;
          }

          .favorite-grid {
            display: grid;
            grid-template-columns:
              repeat(
                4,
                minmax(0, 1fr)
              );
            gap: 12px;
          }

          .favorite-card {
            min-width: 0;
            overflow: hidden;
            border-radius: 14px;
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
                  20,
                  22,
                  26,
                  .98
                ),
                rgba(
                  10,
                  12,
                  16,
                  .98
                )
              );
            box-shadow:
              0 10px 24px
              rgba(
                0,
                0,
                0,
                .16
              );
          }

          .favorite-card-head {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 10px;
            padding: 12px;
            border-bottom:
              1px solid
              rgba(
                255,
                255,
                255,
                .06
              );
          }

          .favorite-symbol {
            color: #fff;
            font-size: 23px;
            font-weight: 900;
          }

          .favorite-company {
            margin-top: 4px;
            color: #f0f1f4;
            font-size: 13px;
            font-weight: 800;
          }

          .favorite-remove {
            width: 38px;
            height: 38px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex: 0 0 38px;
            border-radius: 10px;
            border:
              1px solid
              rgba(
                244,
                211,
                94,
                .34
              );
            background:
              rgba(
                244,
                211,
                94,
                .10
              );
            color: #f4d35e;
            font-size: 24px;
            cursor: pointer;
          }

          .favorite-badges {
            display: flex;
            gap: 6px;
            flex-wrap: wrap;
            padding: 12px 12px 10px;
          }

          .favorite-badge {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 5px 8px;
            border-radius: 999px;
            font-size: 10px;
            font-weight: 900;
          }

          .favorite-badge.support {
            color: #69e58c;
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
                .08
              );
          }

          .favorite-badge.resistance {
            color: #ff8a8a;
            border:
              1px solid
              rgba(
                255,
                138,
                138,
                .30
              );
            background:
              rgba(
                255,
                138,
                138,
                .08
              );
          }

          .favorite-badge.status {
            color: #78b7ff;
            border:
              1px solid
              rgba(
                120,
                183,
                255,
                .30
              );
            background:
              rgba(
                120,
                183,
                255,
                .08
              );
          }

          .favorite-zone-banner {
            margin: 0 12px 10px;
            padding: 12px 13px;
            border-radius: 11px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            border: 1px solid transparent;
            font-weight: 1000;
          }

          .favorite-zone-banner.support {
            background:
              linear-gradient(
                135deg,
                rgba(24,116,60,.78),
                rgba(34,92,54,.46)
              );
            border-color: rgba(105,229,140,.48);
            color: #b7ffd0;
          }

          .favorite-zone-banner.resistance {
            background:
              linear-gradient(
                135deg,
                rgba(132,36,43,.82),
                rgba(86,28,33,.52)
              );
            border-color: rgba(255,138,138,.52);
            color: #ffd0d0;
          }

          .favorite-zone-banner strong {
            font-size: 17px;
            font-weight: 1000;
          }

          .favorite-option-bias {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 104px;
            min-height: 48px;
            padding: 7px 14px;
            border-radius: 999px;
            font-size: 12px;
            font-weight: 1000;
            line-height: 1.45;
            text-align: center;
            white-space: normal;
            border: 1px solid transparent;
          }

          .favorite-option-bias.call {
            color: #a8ffd0;
            background: rgba(42,175,100,.13);
            border-color: rgba(86,229,151,.42);
          }

          .favorite-option-bias.put {
            color: #ffc0c5;
            background: rgba(205,67,80,.13);
            border-color: rgba(255,112,126,.42);
          }

          .favorite-option-bias.unset {
            color: #c8ccd3;
            background: rgba(170,174,181,.08);
            border-color: rgba(170,174,181,.22);
          }

          .favorite-body {
            padding: 0 12px 12px;
          }

          .favorite-summary {
            display: grid;
            grid-template-columns:
              repeat(
                2,
                minmax(0, 1fr)
              );
            gap: 7px;
            margin-bottom: 9px;
          }

          .favorite-summary-box {
            padding: 8px;
            border-radius: 9px;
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

          .favorite-summary-box span {
            display: block;
            color: #c3c6cc;
            font-size: 12px;
            margin-bottom: 3px;
            font-weight: 800;
          }

          .favorite-summary-box strong {
            color: #fff;
            font-size: 16px;
            font-weight: 900;
          }

          .favorite-note {
            margin: 0 0 9px;
            padding: 8px 9px;
            border-radius: 10px;
            color: #fff;
            background:
              rgba(
                255,
                255,
                255,
                .025
              );
            border:
              1px solid
              rgba(
                255,
                255,
                255,
                .055
              );
            line-height: 1.5;
            font-size: 14px;
            font-weight: 800;
          }

          .favorite-trade-update {
            margin: 0 0 9px;
            padding: 9px 10px;
            border-radius: 10px;
            border: 1px solid rgba(216,170,25,.20);
            background: rgba(216,170,25,.055);
          }

          .favorite-trade-update-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            margin-bottom: 6px;
          }

          .favorite-trade-update-head strong {
            color: #d7b85a;
            font-size: 11px;
            font-weight: 1000;
          }

          .favorite-trade-update-head time {
            color: #969ba5;
            font-size: 9px;
            font-weight: 800;
            white-space: nowrap;
          }

          .favorite-trade-update-text {
            max-height: 92px;
            overflow-y: auto;
            overflow-x: hidden;
            padding-inline-end: 5px;
            color: #f1f2f4;
            font-size: 12px;
            line-height: 1.7;
            font-weight: 800;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
            scrollbar-width: thin;
            scrollbar-color:
              rgba(185,154,85,.68)
              rgba(255,255,255,.04);
          }

          .favorite-trade-update-text::-webkit-scrollbar {
            width: 6px;
          }

          .favorite-trade-update-text::-webkit-scrollbar-track {
            background: rgba(255,255,255,.035);
            border-radius: 999px;
          }

          .favorite-trade-update-text::-webkit-scrollbar-thumb {
            background: rgba(185,154,85,.68);
            border-radius: 999px;
          }

          .favorite-trade-update-text::-webkit-scrollbar-thumb:hover {
            background: rgba(215,188,114,.88);
          }

          .favorite-trade-update-history {
            margin: 0 0 9px;
            border-radius: 10px;
            overflow: hidden;
            border: 1px solid rgba(255,255,255,.065);
            background: rgba(255,255,255,.018);
          }

          .favorite-trade-update-history > summary {
            list-style: none;
            cursor: pointer;
            padding: 9px 10px;
            color: #c9ccd2;
            font-size: 11px;
            font-weight: 900;
            background: rgba(255,255,255,.018);
          }

          .favorite-trade-update-history > summary::-webkit-details-marker {
            display: none;
          }

          .favorite-trade-update-history > summary:hover {
            color: #f4d35e;
            background: rgba(216,170,25,.055);
          }

          .favorite-trade-update-history-list {
            display: grid;
            gap: 7px;
            padding: 9px 10px 10px;
            max-height: 220px;
            overflow-y: auto;
            overflow-x: hidden;
          }

          .favorite-trade-update-history-item {
            padding: 8px 9px;
            border-radius: 8px;
            border: 1px solid rgba(255,255,255,.055);
            background: rgba(255,255,255,.022);
          }

          .favorite-trade-update-history-item time {
            display: block;
            margin-bottom: 5px;
            color: #8f949d;
            font-size: 9px;
            font-weight: 900;
          }

          .favorite-trade-update-history-item p {
            margin: 0;
            color: #e7e9ec;
            font-size: 11px;
            line-height: 1.7;
            font-weight: 800;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
          }

          .favorite-trade-update-original-label {
            display: inline-block;
            margin-bottom: 5px;
            color: #b8bcc4;
            font-size: 9px;
            font-weight: 900;
          }

          .favorite-watch-status {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 5px 8px;
            border-radius: 999px;
            border: 1px solid rgba(244,211,94,.24);
            background: rgba(244,211,94,.06);
            color: #f4d35e;
            font-size: 11px;
            font-weight: 900;
          }

          .favorite-watch-signal {
            margin: 0 12px 10px;
            padding: 11px 12px;
            border-radius: 11px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            border: 1px solid rgba(255,255,255,.10);
            font-weight: 1000;
          }

          .favorite-watch-signal.support {
            color: #b7ffd0;
            background: linear-gradient(135deg,rgba(24,116,60,.72),rgba(34,92,54,.38));
            border-color: rgba(105,229,140,.42);
          }

          .favorite-watch-signal.resistance {
            color: #ffd0d0;
            background: linear-gradient(135deg,rgba(132,36,43,.78),rgba(86,28,33,.44));
            border-color: rgba(255,138,138,.46);
          }

          .favorite-watch-signal.neutral {
            color: #ffe996;
            background: rgba(216,170,25,.07);
            border-color: rgba(244,211,94,.24);
          }

          .favorite-watch-option {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 104px;
            min-height: 48px;
            padding: 7px 14px;
            border-radius: 999px;
            font-size: 12px;
            font-weight: 1000;
            line-height: 1.45;
            text-align: center;
            white-space: normal;
            border: 1px solid transparent;
          }

          .favorite-watch-option.call {
            color: #a8ffd0;
            background: rgba(42,175,100,.14);
            border-color: rgba(86,229,151,.42);
          }

          .favorite-watch-option.put {
            color: #ffc0c5;
            background: rgba(205,67,80,.14);
            border-color: rgba(255,112,126,.42);
          }

          .favorite-watch-option.unset {
            color: #c8ccd3;
            background: rgba(170,174,181,.08);
            border-color: rgba(170,174,181,.22);
          }

          .favorite-watch-level {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            padding: 9px 10px;
            margin-bottom: 9px;
            border-radius: 9px;
            border: 1px solid rgba(216,170,25,.14);
            background: rgba(216,170,25,.025);
          }

          .favorite-watch-level span {
            color: #c3c6cc;
            font-size: 12px;
            font-weight: 800;
          }

          .favorite-watch-level strong {
            color: #fff;
            font-size: 16px;
            font-weight: 900;
          }

          .favorite-meta {
            margin-top: 8px;
            color: #8f939c;
            font-size: 10px;
            font-weight: 700;
          }

          .favorite-chart {
            min-height: 100px;
            max-height: 150px;
            border-radius: 10px;
            overflow: hidden;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .18
              );
            background: #080a0e;
            display: flex;
            align-items: center;
            justify-content: center;
          }

          .favorite-chart img {
            width: 100%;
            height: 100%;
            max-height: 150px;
            object-fit: contain;
            display: block;
          }

          .favorite-no-image {
            color: #777c85;
            font-size: 11px;
            padding: 18px;
            text-align: center;
          }

          .favorite-empty {
            padding: 30px 16px;
            text-align: center;
            color: #aeb1b8;
            line-height: 1.8;
          }

          .favorite-coming {
            padding: 22px;
            border-radius: 12px;
            border:
              1px dashed
              rgba(
                216,
                170,
                25,
                .20
              );
            color: #8f939c;
            text-align: center;
          }


          /* =========================================
             LIGHT THEME — FAVORITES
             Colors only. Existing font sizes, card sizes,
             spacing and responsive behavior stay unchanged.
             ========================================= */

          .gt-shell.gt-theme-light .favorites-page {
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light .favorites-hero h2 {
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .favorites-hero p {
            color: #385b60 !important;
          }

          /* KPI boxes */
          .gt-shell.gt-theme-light .favorite-kpi {
            text-align: center !important;
            border-color: rgba(79,191,195,.20) !important;
            box-shadow: 0 8px 20px rgba(47,127,134,.06) !important;
          }

          .gt-shell.gt-theme-light .favorite-kpi span,
          .gt-shell.gt-theme-light .favorite-kpi strong {
            text-align: center !important;
          }

          .gt-shell.gt-theme-light .favorite-kpi span {
            color: #526d72 !important;
          }

          .gt-shell.gt-theme-light .favorite-kpi.zones {
            background:
              linear-gradient(
                180deg,
                #d8eff1,
                #bfe1e4
              ) !important;
            border-color: rgba(47,127,134,.30) !important;
          }

          .gt-shell.gt-theme-light .favorite-kpi.zones strong {
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .favorite-kpi.watchlist {
            background:
              linear-gradient(
                180deg,
                #e7def3,
                #cec0e4
              ) !important;
            border-color: rgba(138,115,184,.30) !important;
          }

          .gt-shell.gt-theme-light .favorite-kpi.watchlist strong {
            color: #725b9c !important;
          }

          .gt-shell.gt-theme-light .favorite-kpi.trades {
            background:
              linear-gradient(
                180deg,
                #f2ecc8,
                #e4d997
              ) !important;
            border-color: rgba(169,173,67,.30) !important;
          }

          .gt-shell.gt-theme-light .favorite-kpi.trades strong {
            color: #7f7621 !important;
          }

          /* Sections */
          .gt-shell.gt-theme-light .favorite-section {
            border-color: rgba(79,191,195,.22) !important;
            background: #f8fbfb !important;
            box-shadow: 0 10px 24px rgba(47,127,134,.06) !important;
          }

          .gt-shell.gt-theme-light .favorite-section-title {
            color: #2f7f86 !important;
          }

          /* Cards */
          .gt-shell.gt-theme-light .favorite-card {
            border-color: rgba(79,191,195,.22) !important;
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #f7faf9
              ) !important;
            box-shadow: 0 10px 24px rgba(47,127,134,.07) !important;
          }

          /* Strong, coordinated company banners.
             The heading text area is explicitly transparent so the
             AppShell generic light rules cannot create white boxes. */
          .gt-shell.gt-theme-light
          .gt-page-content
          .favorites-page
          .favorite-card-head {
            border-bottom-color: rgba(47,127,134,.22) !important;
            box-shadow: none !important;
          }

          /* Zones: vivid Tiffany */
          .gt-shell.gt-theme-light
          .gt-page-content
          .favorites-page
          .favorite-zones-section
          .favorite-card-head {
            background:
              linear-gradient(
                135deg,
                #66c4c8,
                #3b9ea6
              ) !important;
          }

          /* Watchlist: clear blue — coordinated with yellow/green statuses */
          .gt-shell.gt-theme-light
          .gt-page-content
          .favorites-page
          .favorite-watchlist-section
          .favorite-card-head {
            background:
              linear-gradient(
                135deg,
                #72afe2,
                #4f8fc9
              ) !important;
            border-bottom-color: rgba(55,111,164,.30) !important;
          }

          /* Trades: teal-blue, keeping the page visually unified */
          .gt-shell.gt-theme-light
          .gt-page-content
          .favorites-page
          .favorite-trades-section
          .favorite-card-head {
            background:
              linear-gradient(
                135deg,
                #69b8bd,
                #438f98
              ) !important;
            border-bottom-color: rgba(47,110,118,.30) !important;
          }

          .gt-shell.gt-theme-light
          .gt-page-content
          .favorites-page
          .favorite-card-heading-text,
          .gt-shell.gt-theme-light
          .gt-page-content
          .favorites-page
          .favorite-card-heading-text *,
          .gt-shell.gt-theme-light
          .gt-page-content
          .favorites-page
          .favorite-card-head > div,
          .gt-shell.gt-theme-light
          .gt-page-content
          .favorites-page
          .favorite-symbol,
          .gt-shell.gt-theme-light
          .gt-page-content
          .favorites-page
          .favorite-company {
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            box-shadow: none !important;
            border: 0 !important;
          }

          .gt-shell.gt-theme-light
          .gt-page-content
          .favorites-page
          .favorite-symbol {
            color: #103b43 !important;
            font-weight: 1000 !important;
            text-shadow: none !important;
          }

          .gt-shell.gt-theme-light
          .gt-page-content
          .favorites-page
          .favorite-company {
            color: #174a52 !important;
            font-weight: 900 !important;
          }

          /* Favorite star stays gold */
          .gt-shell.gt-theme-light .favorite-remove {
            border-color: rgba(163,120,8,.66) !important;
            background:
              linear-gradient(
                180deg,
                rgba(244,211,94,.46),
                rgba(205,159,35,.28)
              ) !important;
            color: #6a5000 !important;
            box-shadow: inset 0 0 10px rgba(255,235,142,.18) !important;
          }

          /* Badges */
          .gt-shell.gt-theme-light .favorite-badge.support {
            color: #165d39 !important;
            border-color: #65b884 !important;
            background: #cfead9 !important;
            box-shadow: 0 2px 7px rgba(50,135,82,.10) !important;
          }

          .gt-shell.gt-theme-light .favorite-badge.resistance {
            color: #913743 !important;
            border-color: #d8949e !important;
            background: #f4dfe3 !important;
          }

          .gt-shell.gt-theme-light .favorite-badge.status {
            color: #2d5f8f !important;
            border-color: #7da9d2 !important;
            background: #d5e7f7 !important;
            box-shadow: 0 2px 7px rgba(65,118,169,.10) !important;
          }

          /* Zone semantic banners: KEEP green support / red resistance */
          .gt-shell.gt-theme-light .favorite-zone-banner.support {
            background:
              linear-gradient(
                135deg,
                #9fd7b4,
                #62b584
              ) !important;
            border-color: rgba(72,157,104,.52) !important;
            color: #174f35 !important;
          }

          .gt-shell.gt-theme-light .favorite-zone-banner.resistance {
            background:
              linear-gradient(
                135deg,
                #edb2ba,
                #d87584
              ) !important;
            border-color: rgba(190,78,91,.50) !important;
            color: #7e2f3a !important;
          }

          .gt-shell.gt-theme-light .favorite-option-bias.call,
          .gt-shell.gt-theme-light .favorite-watch-option.call {
            color: #1f633f !important;
            background: #dcefe4 !important;
            border-color: #82bd98 !important;
          }

          .gt-shell.gt-theme-light .favorite-option-bias.put,
          .gt-shell.gt-theme-light .favorite-watch-option.put {
            color: #913743 !important;
            background: #f4dfe3 !important;
            border-color: #d8949e !important;
          }

          .gt-shell.gt-theme-light .favorite-option-bias.unset,
          .gt-shell.gt-theme-light .favorite-watch-option.unset {
            color: #53656a !important;
            background: #e8eef0 !important;
            border-color: #b8c6c9 !important;
          }

          /* Summary / notes */
          .gt-shell.gt-theme-light .favorite-summary-box,
          .gt-shell.gt-theme-light .favorite-watch-level {
            border-color: rgba(79,191,195,.22) !important;
            background: #eef6f6 !important;
          }

          .gt-shell.gt-theme-light .favorite-summary-box span,
          .gt-shell.gt-theme-light .favorite-watch-level span {
            color: #526d72 !important;
          }

          .gt-shell.gt-theme-light .favorite-summary-box strong,
          .gt-shell.gt-theme-light .favorite-watch-level strong {
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light .favorite-note {
            color: #294b50 !important;
            background: #f5f8f8 !important;
            border-color: rgba(79,191,195,.18) !important;
          }

          .gt-shell.gt-theme-light .favorite-trade-update {
            background: #f5f1df !important;
            border-color: #d9c98f !important;
          }

          .gt-shell.gt-theme-light
          .favorite-trade-update-head strong {
            color: #765f18 !important;
          }

          .gt-shell.gt-theme-light
          .favorite-trade-update-head time {
            color: #6d7379 !important;
          }

          .gt-shell.gt-theme-light
          .favorite-trade-update-text {
            color: #3f4530 !important;
            scrollbar-color:
              rgba(142,113,35,.56)
              rgba(60,70,65,.08);
          }

          /* Watchlist status */
          .gt-shell.gt-theme-light .favorite-watch-status {
            color: #5f4a08 !important;
            border-color: #c9b95e !important;
            background: #eee7b7 !important;
          }

          .gt-shell.gt-theme-light .favorite-watch-signal.support {
            color: #174f35 !important;
            background: linear-gradient(135deg,#9fd7b4,#62b584) !important;
            border-color: rgba(72,157,104,.52) !important;
          }

          .gt-shell.gt-theme-light .favorite-watch-signal.resistance {
            color: #7e2f3a !important;
            background: linear-gradient(135deg,#edb2ba,#d87584) !important;
            border-color: rgba(190,78,91,.50) !important;
          }

          .gt-shell.gt-theme-light .favorite-watch-signal.neutral {
            color: #5f4a08 !important;
            background: #eee7b7 !important;
            border-color: #c9b95e !important;
          }

          .gt-shell.gt-theme-light .favorite-meta {
            color: #61767a !important;
          }

          .gt-shell.gt-theme-light .favorite-chart {
            border-color: rgba(79,191,195,.22) !important;
            background: #eef3f4 !important;
          }

          .gt-shell.gt-theme-light .favorite-no-image {
            color: #64777c !important;
          }

          .gt-shell.gt-theme-light .favorite-empty {
            color: #5a7176 !important;
          }

          .gt-shell.gt-theme-light .favorite-coming {
            border-color: rgba(79,191,195,.26) !important;
            color: #61767a !important;
            background: #f5f9f9 !important;
          }

          @media (
            max-width: 1400px
          ) {
            .favorite-grid {
              grid-template-columns:
                repeat(
                  3,
                  minmax(0, 1fr)
                );
            }
          }

          @media (
            max-width: 1150px
          ) {
            .favorite-grid,
            .favorites-kpis {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0, 1fr)
                );
            }
          }

          @media (
            max-width: 760px
          ) {
            .favorites-page {
              padding: 14px;
            }

            .favorite-grid,
            .favorites-kpis {
              grid-template-columns: 1fr;
            }
          }
        `}</style>

        <div className="favorites-hero">
          <h2>⭐ المفضلة</h2>

          <p>
            كل العناصر التي تم حفظها للرجوع إليها بسرعة في مكان واحد.
          </p>
        </div>

        <div className="favorites-kpis">
          <div className="favorite-kpi zones">
            <span>المناطق المفضلة</span>
            <strong>{zoneCount}</strong>
          </div>

          <div className="favorite-kpi watchlist">
            <span>المراقبة المفضلة</span>
            <strong>{watchlistCount}</strong>
          </div>

          <div className="favorite-kpi trades">
            <span>الصفقات المفضلة</span>
            <strong>{tradeCount}</strong>
          </div>
        </div>

        <div className="favorite-section favorite-zones-section">
          <h3 className="favorite-section-title">
            📍 المناطق المفضلة
          </h3>

          {zones.length === 0 ? (
            <div className="favorite-empty">
              لا توجد مناطق في المفضلة حتى الآن.
            </div>
          ) : (
            <div className="favorite-grid">
              {zones.map((zone) => {
                const signedUrl =
                  zone.chart_image_path
                    ? signedUrlMap.get(
                        zone.chart_image_path
                      )
                    : undefined;

                return (
                  <article
                    key={zone.id}
                    className="favorite-card"
                  >
                    <div className="favorite-card-head">
                      <div className="favorite-card-heading-text">
                        <div className="favorite-symbol">
                          {zone.symbol}
                        </div>

                        {zone.company_name ? (
                          <div className="favorite-company">
                            {zone.company_name}
                          </div>
                        ) : null}
                      </div>

                      <form action={removeFavorite}>
                        <input
                          type="hidden"
                          name="item_type"
                          value="zone"
                        />
                        <input
                          type="hidden"
                          name="item_id"
                          value={zone.id}
                        />
                        <button
                          type="submit"
                          className="favorite-remove"
                          title="إزالة من المفضلة"
                          aria-label="إزالة من المفضلة"
                        >
                          ★
                        </button>
                      </form>
                    </div>

                    <div className="favorite-badges">
                      <span
                        className={`favorite-badge ${zone.zone_type}`}
                      >
                        {zone.zone_type === "resistance"
                          ? "🔴 مقاومة"
                          : "🟢 دعم"}
                      </span>

                      <span className="favorite-badge status">
                        {entrySignalLabel(
                          zone.entry_signal_status
                        )}
                      </span>
                    </div>

                    <div
                      className={`favorite-zone-banner ${zone.zone_type}`}
                    >
                      <strong>
                        {zone.zone_type === "resistance"
                          ? "🔴 منطقة مقاومة"
                          : "🟢 منطقة دعم"}
                      </strong>

                      <span
                        className={`favorite-option-bias ${optionBiasClass(
                          zone.option_bias
                        )}`}
                      >
                        مناسب {optionBiasLabel(zone.option_bias)}
                      </span>
                    </div>

                    <div className="favorite-body">
                      <div className="favorite-summary">
                        <div className="favorite-summary-box">
                          <span>المنطقة السعرية</span>
                          <strong>
                            {priceText(
                              zone.price_from,
                              zone.price_to
                            )}
                          </strong>
                        </div>

                        <div className="favorite-summary-box">
                          <span>الفريم</span>
                          <strong>
                            {timeframeLabel(
                              zone.timeframe
                            )}
                          </strong>
                        </div>

                        <div className="favorite-summary-box">
                          <span>الأهمية</span>
                          <strong>
                            {importanceLabel(
                              zone.importance
                            )}
                          </strong>
                        </div>

                        <div className="favorite-summary-box">
                          <span>النوع</span>
                          <strong>
                            {zoneTypeLabel(
                              zone.zone_type
                            )}
                          </strong>
                        </div>

                        <div className="favorite-summary-box">
                          <span>مناسب للعقد</span>
                          <strong>
                            {optionBiasLabel(
                              zone.option_bias
                            )}
                          </strong>
                        </div>
                      </div>

                      <p className="favorite-note">
                        {zone.entry_signal_note ||
                          zone.notes ||
                          "لا توجد ملاحظات."}
                      </p>

                      <div className="favorite-chart">
                        {signedUrl ? (
                          <img
                            src={signedUrl}
                            alt={`شارت ${zone.symbol}`}
                          />
                        ) : (
                          <div className="favorite-no-image">
                            لا توجد صورة شارت لهذه المنطقة.
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div className="favorite-section favorite-watchlist-section">
          <h3 className="favorite-section-title">
            ◉ المراقبة المفضلة
          </h3>

          {watchlistItems.length === 0 ? (
            <div className="favorite-empty">
              لا توجد شركات من قائمة المراقبة في المفضلة حتى الآن.
            </div>
          ) : (
            <div className="favorite-grid">
              {watchlistItems.map((item) => (
                <article
                  key={item.id}
                  className="favorite-card"
                >
                  <div className="favorite-card-head">
                    <div className="favorite-card-heading-text">
                      <div className="favorite-symbol">
                        {item.symbol}
                      </div>

                      <div className="favorite-company">
                        {item.company_name || "بدون اسم"}
                      </div>
                    </div>

                    <form action={removeFavorite}>
                      <input
                        type="hidden"
                        name="item_type"
                        value="watchlist"
                      />
                      <input
                        type="hidden"
                        name="item_id"
                        value={item.id}
                      />
                      <button
                        type="submit"
                        className="favorite-remove"
                        title="إزالة من المفضلة"
                        aria-label="إزالة من المفضلة"
                      >
                        ★
                      </button>
                    </form>
                  </div>

                  <div className="favorite-badges">
                    <span className="favorite-watch-status">
                      <span>
                        {watchStatusEmoji(
                          item.watch_status
                        )}
                      </span>
                      {watchStatusLabel(
                        item.watch_status
                      )}
                    </span>

                    <span className="favorite-badge status">
                      {item.is_visible
                        ? "👁 ظاهرة"
                        : "🙈 مخفية"}
                    </span>
                  </div>

                  <div
                    className={`favorite-watch-signal ${
                      item.watch_status === "near_support"
                        ? "support"
                        : item.watch_status === "near_resistance"
                          ? "resistance"
                          : "neutral"
                    }`}
                  >
                    <strong>
                      {item.watch_status === "near_support"
                        ? "🟢 قرب منطقة الدعم"
                        : item.watch_status === "near_resistance"
                          ? "🔴 قرب منطقة المقاومة"
                          : `${watchStatusEmoji(item.watch_status)} ${watchStatusLabel(item.watch_status)}`}
                    </strong>

                    <span
                      className={`favorite-watch-option ${watchOptionBiasClass(
                        item.option_bias
                      )}`}
                    >
                      مناسب {watchOptionBiasLabel(item.option_bias)}
                    </span>
                  </div>

                  <div className="favorite-body">
                    <div className="favorite-watch-level">
                      <span>المستوى المهم</span>
                      <strong>
                        {item.important_level || "—"}
                      </strong>
                    </div>

                    <div className="favorite-watch-level">
                      <span>مناسب للعقد</span>
                      <strong>
                        {watchOptionBiasLabel(
                          item.option_bias
                        )}
                      </strong>
                    </div>

                    <p className="favorite-note">
                      {item.note ||
                        "لا توجد ملاحظات."}
                    </p>

                    <div className="favorite-meta">
                      أضيفت: {formatDate(item.created_at)}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="favorite-section favorite-trades-section">
          <h3 className="favorite-section-title">
            🚀 الصفقات المفضلة
          </h3>

          {trades.length === 0 ? (
            <div className="favorite-empty">
              لا توجد صفقات في المفضلة حتى الآن.
            </div>
          ) : (
            <div className="favorite-grid">
              {trades.map((trade) => {
                const chartUrl = trade.chart_image_path
                  ? signedUrlMap.get(trade.chart_image_path)
                  : undefined;

                const tradeUpdates =
                  tradeNotesByTradeId.get(
                    String(trade.id)
                  ) || [];

                const latestTradeNote =
                  tradeUpdates[0] || null;

                const olderTradeUpdates =
                  tradeUpdates.slice(1);

                const previousUpdatesCount =
                  olderTradeUpdates.length +
                  (trade.notes ? 1 : 0);

                return (
                  <article
                    key={trade.id}
                    className="favorite-card"
                  >
                    <div className="favorite-card-head">
                      <div className="favorite-card-heading-text">
                        <div className="favorite-symbol">
                          {trade.symbol}
                        </div>
                        <div className="favorite-company">
                          {trade.company_name || "بدون اسم"}
                        </div>
                      </div>

                      <form action={removeFavorite}>
                        <input
                          type="hidden"
                          name="item_type"
                          value="trade"
                        />
                        <input
                          type="hidden"
                          name="item_id"
                          value={String(trade.id)}
                        />
                        <button
                          type="submit"
                          className="favorite-remove"
                          title="إزالة من المفضلة"
                          aria-label="إزالة من المفضلة"
                        >
                          ★
                        </button>
                      </form>
                    </div>

                    <div className="favorite-badges">
                      <span className="favorite-badge status">
                        {trade.asset_type === "option"
                          ? "عقد أوبشن"
                          : "سهم"}
                      </span>
                      {trade.option_type ? (
                        <span className="favorite-badge status">
                          {trade.option_type.toUpperCase()}
                        </span>
                      ) : null}
                      {trade.status ? (
                        <span className="favorite-badge status">
                          {trade.status}
                        </span>
                      ) : null}
                    </div>

                    <div className="favorite-body">
                      <div className="favorite-summary">
                        <div className="favorite-summary-box">
                          <span>سعر الدخول</span>
                          <strong>{trade.entry_price ?? "—"}</strong>
                        </div>
                        <div className="favorite-summary-box">
                          <span>منطقة الدخول</span>
                          <strong>{trade.entry_zone || "—"}</strong>
                        </div>
                        <div className="favorite-summary-box">
                          <span>🎯 أهداف الشارت</span>
                          <strong>
                            {[
                              trade.chart_target_1,
                              trade.chart_target_2,
                              trade.chart_target_3,
                              trade.chart_target_4,
                              trade.chart_target_5,
                              trade.chart_target_6,
                            ]
                              .filter(
                                (value) =>
                                  value !== null &&
                                  value !== undefined
                              )
                              .join(" | ") || "—"}
                          </strong>
                        </div>
                        <div className="favorite-summary-box">
                          <span>💰 أهداف العقد</span>
                          <strong>
                            {[
                              trade.contract_target_1,
                              trade.contract_target_2,
                              trade.contract_target_3,
                              trade.contract_target_4,
                              trade.contract_target_5,
                              trade.contract_target_6,
                            ]
                              .filter(
                                (value) =>
                                  value !== null &&
                                  value !== undefined
                              )
                              .join(" | ") || "—"}
                          </strong>
                        </div>
                        <div className="favorite-summary-box">
                          <span>وقف الخسارة</span>
                          <strong>{trade.stop_loss ?? "—"}</strong>
                        </div>
                      </div>

                      {trade.option_type || trade.strike_price ? (
                        <div className="favorite-watch-level">
                          <span>العقد</span>
                          <strong>
                            {trade.option_type
                              ? trade.option_type.toUpperCase()
                              : "—"}
                            {trade.strike_price !== null
                              ? ` • ${trade.strike_price}`
                              : ""}
                          </strong>
                        </div>
                      ) : null}

                      {latestTradeNote ? (
                        <div className="favorite-trade-update">
                          <div className="favorite-trade-update-head">
                            <strong>
                              🕘 آخر تحديث للصفقة
                            </strong>
                            <time
                              dateTime={
                                latestTradeNote.created_at
                              }
                            >
                              {formatDate(
                                latestTradeNote.created_at
                              )}
                            </time>
                          </div>

                          <div className="favorite-trade-update-text">
                            {latestTradeNote.note}
                          </div>
                        </div>
                      ) : null}

                      {previousUpdatesCount > 0 ? (
                        <details className="favorite-trade-update-history">
                          <summary>
                            ▾ عرض التحديثات السابقة ({previousUpdatesCount})
                          </summary>

                          <div className="favorite-trade-update-history-list">
                            {olderTradeUpdates.map((note) => (
                              <div
                                key={note.id}
                                className="favorite-trade-update-history-item"
                              >
                                <time>
                                  {formatDate(note.created_at)}
                                </time>
                                <p>{note.note}</p>
                              </div>
                            ))}

                            {trade.notes ? (
                              <div className="favorite-trade-update-history-item">
                                <span className="favorite-trade-update-original-label">
                                  الملاحظة الأصلية عند نشر الصفقة
                                </span>
                                <time>
                                  {formatDate(trade.created_at)}
                                </time>
                                <p>{trade.notes}</p>
                              </div>
                            ) : null}
                          </div>
                        </details>
                      ) : null}

                      {!latestTradeNote && trade.notes ? (
                        <p className="favorite-note">
                          {trade.notes}
                        </p>
                      ) : null}

                      <div className="favorite-meta">
                        أضيفت: {formatDate(trade.created_at)}
                      </div>

                      <div className="favorite-chart">
                        {chartUrl ? (
                          <img
                            src={chartUrl}
                            alt={`شارت ${trade.symbol}`}
                          />
                        ) : (
                          <div className="favorite-no-image">
                            لا توجد صورة شارت لهذه الصفقة.
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </AppShell>
  );
}
