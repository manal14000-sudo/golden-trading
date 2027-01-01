import { WIN_RULE_NOTE } from "@/lib/trading/home-stats";
import { ContractCodeBadge } from "@/components/contract-code-badge";
import { US_CLOSED } from "@/lib/market-calendar";
import {
  ENTRY_INVALID_LABEL,
  ENTRY_VALID_LABEL,
  isEntryInvalid,
} from "@/lib/trading/entry-validity";
import { formatExpectedProfit } from "@/lib/format/percent";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { EarningsSoon } from "@/components/earnings-soon";
import {
  CardDetailsToggle,
  CompactViewToggle,
} from "@/components/compact-trade-cards";
import { COMPACT_CARDS_CSS } from "@/lib/ui/compact-cards-css";
import { StatSplit } from "@/components/stat-split";
import { loadSectionClosedStats } from "@/lib/trading/section-stats";
import { SCALP_CARD_CSS } from "@/lib/ui/scalp-card-css";
import {
  resolveClosedPeriod,
  type ClosedIndexRow,
} from "@/lib/trading/closed-periods";

type Trade = {
  id: string;
  symbol: string;
  company_name: string | null;
  asset_type: string | null;
  trading_style: string | null;
  option_type: string | null;
  strike_price: number | null;
  expiration_date: string | null;
  risk_level: string | null;
  entry_price: number | null;
  entry_zone: string | null;
  support_levels?: string | null;
  resistance_levels?: string | null;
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

  chart_target_1_hit_at: string | null;
  chart_target_2_hit_at: string | null;
  chart_target_3_hit_at: string | null;
  chart_target_4_hit_at: string | null;
  chart_target_5_hit_at: string | null;
  chart_target_6_hit_at: string | null;

  contract_target_1_hit_at: string | null;
  contract_target_2_hit_at: string | null;
  contract_target_3_hit_at: string | null;
  contract_target_4_hit_at: string | null;
  contract_target_5_hit_at: string | null;
  contract_target_6_hit_at: string | null;
  stop_loss: number | null;
  status: string | null;
  entry_status: string | null;
  entry_valid_until?: string | null;
  notes: string | null;
  company_logo_path: string | null;
  chart_image_path: string | null;
  contract_image_path: string | null;
  expected_success_rate: number | null;
  expected_profit: string | null;
  option_entry_price: number | null;
  actual_exit_price: number | null;
  realized_return_percent: number | null;
  realized_profit_loss: number | null;
  quantity: number | null;
  close_reason: string | null;
  closed_at: string | null;
  send_to_site: boolean | null;
  created_at: string | null;
};

type TradeNote = {
  id: string | number;
  trade_id: string | number;
  note: string;
  created_at: string;
};

type TradeAlert = {
  id: string | number;
  trade_id?: string | number | null;
  symbol: string | null;
  alert_type: string | null;
  title: string | null;
  message: string | null;
  price: number | null;
  published_at: string | null;
  created_at: string | null;
};

type TradeTimelineUpdate = {
  id: string;
  source: "note" | "alert";
  title: string;
  text: string;
  created_at: string;
  alert_type?: string | null;
};

const CARD_ALERT_TYPES = [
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
] as const;

function tradeAlertTypeLabel(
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
      return "🟢 منطقة دعم";
    case "resistance_zone":
      return "🔴 منطقة مقاومة";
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

function tradeAlertToneClass(
  value: string | null | undefined
) {
  switch (value) {
    case "entry":
    case "support_zone":
    case "positive_return":
      return "positive";

    case "exit":
    case "stop_loss":
    case "resistance_zone":
    case "negative_start":
      return "danger";

    case "average_adjustment":
    case "watch":
      return "warning";

    default:
      return "neutral";
  }
}

function updateTimeValue(
  value: string | null | undefined
) {
  if (!value) {
    return 0;
  }

  const time = new Date(value).getTime();

  return Number.isNaN(time)
    ? 0
    : time;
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
      return status || "—";
  }
}

function tradingStyleLabel(value: string | null) {
  switch (value) {
    case "weekly":
      return "مضاربة أسبوعية";
    case "swing":
      return "مضاربة شهرية";
    case "investment":
      return "استثمار";
    default:
      return "مضاربة لحظية";
  }
}

function formatDate(value: string | null) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatExpiry(value: string | null) {
  if (!value) return "—";
  const parts = value.split("-");
  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day}-${month}-${year}`;
  }
  return value;
}

function riskLabel(
  value: string | null
) {
  switch (value) {
    case "low":
      return "🟢 منخفضة";
    case "high":
      return "🔴 عالية";
    case "medium":
    default:
      return "🟡 متوسطة";
  }
}

function riskClass(
  value: string | null
) {
  switch (value) {
    case "low":
      return "risk-low";
    case "high":
      return "risk-high";
    case "medium":
    default:
      return "risk-medium";
  }
}

function riyadhDateKey() {
  const parts =
    new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone: "Asia/Riyadh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }
    ).formatToParts(new Date());

  const map =
    new Map(
      parts.map((part) => [
        part.type,
        part.value,
      ])
    );

  return `${map.get("year")}-${map.get("month")}-${map.get("day")}`;
}

function parseDateOnly(
  value: string
) {
  const [year, month, day] =
    value
      .slice(0, 10)
      .split("-")
      .map(Number);

  if (!year || !month || !day) {
    return null;
  }

  return new Date(
    Date.UTC(
      year,
      month - 1,
      day
    )
  );
}

function tradingDaysRemaining(
  expirationDate: string | null
) {
  if (!expirationDate) {
    return null;
  }

  const today =
    parseDateOnly(
      riyadhDateKey()
    );

  const expiry =
    parseDateOnly(
      expirationDate
    );

  if (!today || !expiry) {
    return null;
  }

  if (
    expiry.getTime() <
    today.getTime()
  ) {
    return -1;
  }

  if (
    expiry.getTime() ===
    today.getTime()
  ) {
    return 0;
  }

  let count = 0;
  const cursor =
    new Date(today);

  cursor.setUTCDate(
    cursor.getUTCDate() + 1
  );

  while (
    cursor.getTime() <=
    expiry.getTime()
  ) {
    const day =
      cursor.getUTCDay();

    // Monday-Friday only.
    if (
      day !== 0 &&
      day !== 6 &&
      // أيام إغلاق السوق الأمريكي (الإجازات الرسمية) لا تُحتسب من أيام التداول
      !US_CLOSED[cursor.toISOString().slice(0, 10)]
    ) {
      count += 1;
    }

    cursor.setUTCDate(
      cursor.getUTCDate() + 1
    );
  }

  return count;
}

function tradingDaysLabel(
  expirationDate: string | null
) {
  const days =
    tradingDaysRemaining(
      expirationDate
    );

  if (days === null) {
    return "—";
  }

  if (days < 0) {
    return "انتهى العقد";
  }

  if (days === 0) {
    return "⚠️ ينتهي اليوم";
  }

  if (days === 1) {
    return "⏳ متبقي يوم تداول واحد";
  }

  if (days === 2) {
    return "⏳ متبقي يومان تداول";
  }

  return `⏳ متبقي ${days} أيام تداول`;
}

function tradingDaysClass(
  expirationDate: string | null
) {
  const days =
    tradingDaysRemaining(
      expirationDate
    );

  if (
    days === null ||
    days < 0
  ) {
    return "expiry-muted";
  }

  if (days <= 1) {
    return "expiry-danger";
  }

  if (days <= 3) {
    return "expiry-warning";
  }

  if (days <= 5) {
    return "expiry-caution";
  }

  return "expiry-safe";
}

function closeReasonLabel(value: string | null) {
  switch (value) {
    case "target":
      return "تحقق هدف";
    case "stop_loss":
      return "وقف خسارة";
    case "plan_end":
      return "انتهاء الخطة";
    case "manual_exit":
      return "خروج يدوي";
    default:
      return "—";
  }
}


const tradeAccentTones = [
  "tone-emerald",
  "tone-sky",
  "tone-violet",
  "tone-rose",
  "tone-teal",
  "tone-copper",
  "tone-indigo",
  "tone-olive",
  "tone-wine",
  "tone-amber",
];

function normalizeTradeSymbol(
  symbol: string
) {
  return (symbol || "")
    .trim()
    .toUpperCase();
}


function priceWithDollar(
  value: number | null | undefined
) {
  if (value === null || value === undefined) {
    return <>—</>;
  }

  return (
    <bdi
      dir="ltr"
      className="currency-amount"
    >
      <span className="currency-dollar">$</span>
      {value}
    </bdi>
  );
}

function rangeWithDollar(
  value: string | null | undefined
) {
  if (!value || !value.trim()) {
    return <>—</>;
  }

  const numbers =
    value.match(/\d+(?:\.\d+)?/g) || [];

  if (numbers.length === 0) {
    return <>{value}</>;
  }

  return (
    <span className="currency-range">
      {numbers.map((number, index) => (
        <span
          key={`${number}-${index}`}
          className="currency-range-part"
        >
          {index > 0 ? (
            <span className="currency-separator">
              {" - "}
            </span>
          ) : null}

          <bdi
            dir="ltr"
            className="currency-amount"
          >
            <span className="currency-dollar">$</span>
            {number}
          </bdi>
        </span>
      ))}
    </span>
  );
}

type TargetAchievement = {
  kind: "chart" | "contract";
  index: number;
  hitAt: string;
};

function latestTargetAchievementByKind(
  trade: Trade,
  kind: "chart" | "contract"
): TargetAchievement | null {
  const hits: TargetAchievement[] = [];

  for (let index = 1; index <= 6; index++) {
    const key =
      `${kind}_target_${index}_hit_at` as keyof Trade;

    const hitAt = trade[key];

    if (
      typeof hitAt === "string" &&
      hitAt
    ) {
      hits.push({
        kind,
        index,
        hitAt,
      });
    }
  }

  if (hits.length === 0) {
    return null;
  }

  hits.sort(
    (a, b) =>
      new Date(b.hitAt).getTime() -
      new Date(a.hitAt).getTime()
  );

  return hits[0];
}

function targetAchievementLabel(
  achievement: TargetAchievement
) {
  return achievement.kind === "contract"
    ? `💰 تحقق هدف العقد ${achievement.index}`
    : `🎯 تحقق هدف الشارت ${achievement.index}`;
}


const TRADE_SELECT_FIELDS = `
        id,
        symbol,
        company_name,
        asset_type,
        trading_style,
        option_type,
        strike_price,
        expiration_date,
        risk_level,
        entry_price,
        entry_zone,
        support_levels,
        resistance_levels,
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
        entry_status,
        entry_valid_until,
        notes,
        company_logo_path,
        chart_image_path,
        contract_image_path,
        expected_success_rate,
        expected_profit,
        option_entry_price,
        actual_exit_price,
        realized_return_percent,
        realized_profit_loss,
        quantity,
        close_reason,
        closed_at,
        send_to_site,
        created_at
      `;

export async function TraineeTradingView({
  searchParams,
  assetType = "option",
}: {
  assetType?: "option" | "stock";
  searchParams?: Promise<{
    filter?: string;
    period?: string;
  }>;
}) {
  const resolvedSearchParams =
    (await searchParams) || {};

  // قسم الأوبشن أو قسم الأسهم: نفس الصفحة، والصفقات حسب نوعها
  const isStockSection = assetType === "stock";
  const basePath = isStockSection
    ? "/dashboard/stocks"
    : "/dashboard/trading";
  const sectionIcon = isStockSection ? "📈" : "📜";
  const sectionTitle = isStockSection ? "الأسهم" : "الأوبشن";
  const sectionOperator = isStockSection ? "neq" : "eq";

  const supabase = await createClient();

  const closedStats = await loadSectionClosedStats(
    supabase,
    sectionOperator
  );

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
    .select("full_name, role, subscription_status, membership_status")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(
      "خطأ قراءة ملف المستخدم: " + profileError.message
    );
  }

  if (!profile) {
    throw new Error("لم يتم العثور على ملف المستخدم.");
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
      data: tradesData,
      error: tradesError,
    },
    {
      data: favoriteRows,
      error: favoritesError,
    },
    {
      data: closedIndexData,
      error: closedIndexError,
    },
  ] = await Promise.all([
    supabase
      .from("trades")
      .select(TRADE_SELECT_FIELDS)
      .eq("send_to_site", true)
      .is("deleted_at", null)
      .filter("asset_type", sectionOperator, "option")
      .order("created_at", {
        ascending: false,
      })
      .limit(50),

    supabase
      .from("favorites")
      .select("item_id")
      .eq("user_id", user.id)
      .eq("item_type", "trade"),

    supabase
      .from("trades")
      .select("id, closed_at, created_at")
      .eq("send_to_site", true)
      .is("deleted_at", null)
      .filter("asset_type", sectionOperator, "option")
      .in("status", ["stopped", "closed"])
      .limit(5000),
  ]);

  if (tradesError) {
    throw new Error(
      "تعذر قراءة الصفقات: " +
        tradesError.message
    );
  }

  if (favoritesError) {
    throw new Error(
      "تعذر قراءة المفضلة: " +
        favoritesError.message
    );
  }

  if (closedIndexError) {
    throw new Error(
      "تعذر قراءة الصفقات المغلقة: " +
        closedIndexError.message
    );
  }

  const baseTrades =
    (tradesData || []) as Trade[];

  // الصفقات المغلقة تُعرض حسب الفترة المختارة (أسبوع / شهر ...)
  const closedPeriod =
    resolveClosedPeriod(
      (closedIndexData ||
        []) as ClosedIndexRow[],
      resolvedSearchParams.period,
      Date.now()
    );

  const wantsClosedView =
    String(
      resolvedSearchParams.filter || ""
    ).trim() === "closed";

  let periodClosedTrades: Trade[] = [];

  if (
    wantsClosedView &&
    closedPeriod.ids.length > 0
  ) {
    const {
      data: periodData,
      error: periodError,
    } = await supabase
      .from("trades")
      .select(TRADE_SELECT_FIELDS)
      .in("id", closedPeriod.ids)
      .eq("send_to_site", true)
      .is("deleted_at", null)
      .filter("asset_type", sectionOperator, "option");

    if (periodError) {
      throw new Error(
        "تعذر قراءة الصفقات المغلقة: " +
          periodError.message
      );
    }

    const orderById = new Map(
      closedPeriod.ids.map(
        (id, index) => [String(id), index]
      )
    );

    periodClosedTrades = (
      (periodData || []) as unknown as Trade[]
    ).sort(
      (a, b) =>
        (orderById.get(String(a.id)) ?? 0) -
        (orderById.get(String(b.id)) ?? 0)
    );
  }

  const baseTradeIds = new Set(
    baseTrades.map((trade) =>
      String(trade.id)
    )
  );

  const trades = [
    ...baseTrades,
    ...periodClosedTrades.filter(
      (trade) =>
        !baseTradeIds.has(String(trade.id))
    ),
  ];

  const tradeToneBySymbol =
    new Map<string, string>();

  for (const trade of trades) {
    const symbol =
      normalizeTradeSymbol(
        trade.symbol
      );

    if (
      !tradeToneBySymbol.has(symbol)
    ) {
      tradeToneBySymbol.set(
        symbol,
        tradeAccentTones[
          tradeToneBySymbol.size %
            tradeAccentTones.length
        ]
      );
    }
  }

  const tradeIds =
    trades.map((trade) =>
      String(trade.id)
    );

  const tradeNotesPromise =
    tradeIds.length > 0
      ? supabase
          .from("trade_notes")
          .select(
            "id, trade_id, note, created_at"
          )
          .in("trade_id", tradeIds)
          .order("created_at", {
            ascending: false,
          })
      : {
          data: [],
          error: null,
        };

  const tradeSymbols =
    Array.from(
      new Set(
        trades
          .map((trade) =>
            normalizeTradeSymbol(
              trade.symbol
            )
          )
          .filter(Boolean)
      )
    );

  const tradeAlertsPromise =
    tradeSymbols.length > 0
      ? supabase
          .from("alerts")
          .select(`
            id,
            symbol,
            trade_id,
            alert_type,
            title,
            message,
            price,
            published_at,
            created_at
          `)
          .eq("status", "published")
          .eq(
            "publish_to_platform",
            true
          )
          .in(
            "symbol",
            tradeSymbols
          )
          .in(
            "alert_type",
            [...CARD_ALERT_TYPES]
          )
          .order("published_at", {
            ascending: false,
            nullsFirst: false,
          })
          .order("created_at", {
            ascending: false,
          })
          .limit(500)
      : {
          data: [],
          error: null,
        };

  const paths = Array.from(
    new Set(
      trades
        .flatMap((trade) => [
          trade.company_logo_path,
          trade.chart_image_path,
          trade.contract_image_path,
        ])
        .filter(
          (path): path is string =>
            Boolean(path)
        )
    )
  );

  // الملاحظات والتنبيهات وروابط الصور تُقرأ معًا بالتوازي لتسريع فتح الصفحة
  const signedUrlsPromise =
    paths.length > 0
      ? supabase.storage
          .from("trade-charts")
          .createSignedUrls(paths, 60 * 60)
      : { data: null, error: null };

  const [
    { data: tradeNotesData, error: tradeNotesError },
    { data: tradeAlertsData, error: tradeAlertsError },
    { data: signedData, error: signedError },
  ] = await Promise.all([
    tradeNotesPromise,
    tradeAlertsPromise,
    signedUrlsPromise,
  ]);


  if (tradeNotesError) {
    console.error(
      "TRAINEE TRADE NOTES READ ERROR:",
      tradeNotesError
    );
  }

  const notesByTradeId =
    new Map<string, TradeNote[]>();

  for (
    const note of
      (tradeNotesError
        ? []
        : tradeNotesData || [])
  ) {
    const key =
      String(note.trade_id);

    const current =
      notesByTradeId.get(key) || [];

    current.push(
      note as TradeNote
    );

    notesByTradeId.set(
      key,
      current
    );
  }



  if (tradeAlertsError) {
    console.error(
      "TRAINEE TRADE ALERTS READ ERROR:",
      tradeAlertsError
    );
  }

  const alertsBySymbol =
    new Map<string, TradeAlert[]>();

  for (
    const alert of
      (tradeAlertsError
        ? []
        : tradeAlertsData || [])
  ) {
    const key =
      normalizeTradeSymbol(
        String(alert.symbol || "")
      );

    if (!key) {
      continue;
    }

    const current =
      alertsBySymbol.get(key) || [];

    current.push(
      alert as TradeAlert
    );

    alertsBySymbol.set(
      key,
      current
    );
  }


  const signedUrlMap =
    new Map<string, string>();

  if (paths.length > 0) {
    // روابط الصور جاهزة من القراءة المتوازية أعلاه

    if (!signedError && signedData) {
      signedData.forEach((item, index) => {
        const path = paths[index];

        if (path && item?.signedUrl) {
          signedUrlMap.set(
            path,
            item.signedUrl
          );
        }
      });
    }
  }

  const favoriteTradeIds = new Set(
    (favoriteRows || []).map((row) =>
      String(row.item_id)
    )
  );

  async function toggleTradeFavorite(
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
        "ليس لديك صلاحية تعديل المفضلة."
      );
    }

    const tradeId = String(
      formData.get("trade_id") || ""
    ).trim();

    const favoriteAction = String(
      formData.get("favorite_action") || ""
    ).trim();

    if (!tradeId) {
      throw new Error(
        "معرّف الصفقة غير موجود."
      );
    }

    const {
      data: visibleTrade,
      error: tradeReadError,
    } = await actionSupabase
      .from("trades")
      .select("id, send_to_site")
      .eq("id", tradeId)
      .eq("send_to_site", true)
      .is("deleted_at", null)
      .maybeSingle();

    if (
      tradeReadError ||
      !visibleTrade ||
      !visibleTrade.send_to_site
    ) {
      throw new Error(
        "الصفقة غير متاحة حاليًا."
      );
    }

    if (favoriteAction === "remove") {
      const { error } =
        await actionSupabase
          .from("favorites")
          .delete()
          .eq("user_id", actionUser.id)
          .eq("item_type", "trade")
          .eq("item_id", tradeId);

      if (error) {
        throw new Error(
          "تعذر حذف الصفقة من المفضلة: " +
            error.message
        );
      }
    } else {
      const { error } =
        await actionSupabase
          .from("favorites")
          .upsert(
            {
              user_id: actionUser.id,
              item_type: "trade",
              item_id: tradeId,
            },
            {
              onConflict:
                "user_id,item_type,item_id",
              ignoreDuplicates: true,
            }
          );

      if (error) {
        throw new Error(
          "تعذر إضافة الصفقة إلى المفضلة: " +
            error.message
        );
      }
    }

    redirect(basePath);
  }

  const openStatuses = [
    "entered",
    "open",
    "target1",
    "target2",
    "target3",
    "average_adjustment",
  ];

  const openTrades =
    baseTrades.filter((trade) =>
      openStatuses.includes(
        trade.status || ""
      )
    );

  const waitingTrades =
    baseTrades.filter(
      (trade) =>
        trade.status === "waiting"
    );

  const closedTrades =
    periodClosedTrades;

  const activeCount =
    openTrades.length;

  const targetCount =
    baseTrades.filter((trade) =>
      [
        trade.chart_target_1_hit_at,
        trade.chart_target_2_hit_at,
        trade.chart_target_3_hit_at,
        trade.chart_target_4_hit_at,
        trade.chart_target_5_hit_at,
        trade.chart_target_6_hit_at,
        trade.contract_target_1_hit_at,
        trade.contract_target_2_hit_at,
        trade.contract_target_3_hit_at,
        trade.contract_target_4_hit_at,
        trade.contract_target_5_hit_at,
        trade.contract_target_6_hit_at,
      ].some(Boolean)
    ).length;

  const closedCount =
    closedPeriod.totalClosed;

  const requestedFilter =
    String(
      resolvedSearchParams.filter || "open"
    ).trim();

  const tradeFilter =
    ["all", "open", "waiting", "closed"].includes(
      requestedFilter
    )
      ? requestedFilter
      : "all";

  const filteredTrades =
    tradeFilter === "open"
      ? openTrades
      : tradeFilter === "waiting"
        ? waitingTrades
        : tradeFilter === "closed"
          ? closedTrades
          : baseTrades;

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "عضو"
      }
      role="trainee"
    >
      <section className="trading-page">
        <style>{`
          .trading-page {
            width: 100%;
            box-sizing: border-box;
            padding: 18px;
          }

          .trading-hero {
            position: relative;
            overflow: hidden;
            padding: 26px;
            margin-bottom: 18px;
            border-radius: 19px;
            border: 1px solid rgba(216,170,25,.28);
            background:
              radial-gradient(
                circle at 84% 0%,
                rgba(216,170,25,.16),
                transparent 34%
              ),
              linear-gradient(
                180deg,
                #17191e,
                #0e1014
              );
          }

          .trading-hero::after {
            content: "${sectionIcon}";
            position: absolute;
            left: 24px;
            top: 4px;
            font-size: 82px;
            opacity: .05;
            pointer-events: none;
          }

          .trading-hero h1 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(30px,4vw,42px);
            font-weight: 1000;
          }

          .trading-hero p {
            max-width: 850px;
            margin: 9px 0 0;
            color: #c4c7cd;
            font-size: 15px;
            line-height: 1.9;
          }

          .trade-kpis {
            display: grid;
            grid-template-columns:
              repeat(5, minmax(0,1fr));
            gap: 11px;
            margin-bottom: 18px;
          }

          .trade-kpi {
            padding: 15px 17px;
            border-radius: 14px;
            border: 1px solid rgba(255,255,255,.075);
            background:
              linear-gradient(
                180deg,
                rgba(22,24,29,.98),
                rgba(14,16,20,.98)
              );
          }

          .trade-kpi span {
            display: block;
            margin-bottom: 7px;
            color: #9fa4ad;
            font-size: 12px;
            font-weight: 800;
          }

          .trade-kpi strong {
            display: block;
            font-size: 25px;
            font-weight: 1000;
          }

          .trade-kpi.total strong {
            color: #f4d35e;
          }

          .trade-kpi.active strong {
            color: #69e58c;
          }

          .trade-kpi.targets strong {
            color: #78b7ff;
          }

          .trade-kpi.success strong {
            color: #f4d35e;
          }

          .trade-kpi-note {
            display: block;
            margin-top: 6px;
            color: #9fa4ad;
            font-size: 11px;
            font-weight: 800;
          }

          .trade-kpi.closed strong {
            color: #ff8a8a;
          }

          .trade-filter-bar {
            display: grid;
            grid-template-columns:
              repeat(4, minmax(0, 1fr));
            gap: 9px;
            margin-bottom: 18px;
          }

          .trade-filter-button {
            min-height: 48px;
            padding: 10px 14px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 7px;
            box-sizing: border-box;
            border-radius: 13px;
            border: 1px solid rgba(255,255,255,.10);
            background:
              linear-gradient(
                180deg,
                rgba(24,26,31,.98),
                rgba(14,16,20,.98)
              );
            color: #d8dbe1;
            text-decoration: none;
            text-align: center;
            font-size: 13px;
            font-weight: 1000;
            transition:
              transform .14s ease,
              border-color .18s ease,
              background .18s ease,
              color .18s ease,
              box-shadow .18s ease;
          }

          .trade-filter-button:hover {
            transform: translateY(-1px);
            border-color: rgba(244,211,94,.34);
            color: #f4d35e;
          }

          .trade-filter-button.active {
            color: #121316;
            border-color: #f4d35e;
            background:
              linear-gradient(
                180deg,
                #f4d35e,
                #d8aa19
              );
            box-shadow:
              0 8px 22px rgba(216,170,25,.16);
          }

          .trade-filter-count {
            min-width: 25px;
            height: 25px;
            padding: 0 7px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            box-sizing: border-box;
            border-radius: 999px;
            background: rgba(255,255,255,.09);
            color: inherit;
            font-size: 11px;
            font-weight: 1000;
          }

          .trade-filter-button.active
          .trade-filter-count {
            background: rgba(0,0,0,.12);
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-filter-button {
            color: #36575a;
            border-color: #c5d9d7;
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #eef5f4
              );
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-filter-button:hover {
            color: #1f6f6b;
            border-color: #8fc3bf;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-filter-button.active {
            color: #ffffff;
            border-color: #1f6f6b;
            background:
              linear-gradient(
                180deg,
                #2d8580,
                #1f6f6b
              );
          }

          @media (max-width: 650px) {
            .trade-filter-bar {
              grid-template-columns:
                repeat(2, minmax(0, 1fr));
              gap: 8px;
            }

            .trade-filter-button {
              min-height: 44px;
              padding: 9px 8px;
              font-size: 12px;
            }
          }

          .closed-period-panel {
            margin: -6px 0 18px;
            padding: 14px;
            border-radius: 15px;
            border: 1px solid rgba(244,211,94,.18);
            background: rgba(18,20,24,.92);
            display: grid;
            gap: 12px;
          }

          .closed-period-head {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
          }

          .closed-period-head strong {
            color: #f4d35e;
            font-size: 15px;
            font-weight: 1000;
          }

          .closed-period-head span {
            color: #c9ccd3;
            font-size: 13px;
            font-weight: 800;
          }

          .closed-period-group {
            display: grid;
            gap: 7px;
          }

          .closed-period-group-title {
            color: #9aa0aa;
            font-size: 12px;
            font-weight: 900;
          }

          .closed-period-list {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
          }

          .closed-period-option {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            min-height: 38px;
            padding: 7px 13px;
            box-sizing: border-box;
            border-radius: 999px;
            border: 1px solid rgba(255,255,255,.12);
            background: rgba(255,255,255,.04);
            color: #d8dbe1;
            text-decoration: none;
            font-size: 13px;
            font-weight: 900;
            transition:
              border-color .18s ease,
              color .18s ease,
              background .18s ease;
          }

          .closed-period-option span {
            min-width: 22px;
            height: 22px;
            padding: 0 6px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            box-sizing: border-box;
            border-radius: 999px;
            background: rgba(255,255,255,.09);
            font-size: 11px;
          }

          .closed-period-option:hover {
            border-color: rgba(244,211,94,.4);
            color: #f4d35e;
          }

          .closed-period-option.is-current {
            color: #121316;
            border-color: #f4d35e;
            background: linear-gradient(180deg, #f4d35e, #d8aa19);
          }

          .closed-period-option.is-current span {
            background: rgba(0,0,0,.12);
          }

          .gt-shell.gt-theme-light .trading-page .closed-period-panel.closed-period-panel {
            background: #ffffff;
            border-color: #c5d9d7;
          }

          .gt-shell.gt-theme-light .trading-page .closed-period-head.closed-period-head strong {
            color: #1f5f5b;
          }

          .gt-shell.gt-theme-light .trading-page .closed-period-head.closed-period-head span,
          .gt-shell.gt-theme-light .trading-page .closed-period-group .closed-period-group-title {
            color: #3d5557;
          }

          .gt-shell.gt-theme-light .trading-page .closed-period-list .closed-period-option {
            color: #2f5154;
            border-color: #c5d9d7;
            background: #f3f8f7;
          }

          .gt-shell.gt-theme-light .trading-page .closed-period-list .closed-period-option span {
            color: #2f5154;
            background: #e1eeec;
          }

          .gt-shell.gt-theme-light .trading-page .closed-period-list .closed-period-option.is-current,
          .gt-shell.gt-theme-light .trading-page .closed-period-list .closed-period-option.is-current span {
            color: #ffffff;
          }

          .gt-shell.gt-theme-light .trading-page .closed-period-list .closed-period-option.is-current {
            border-color: #1f6f6b;
            background: linear-gradient(180deg, #2d8580, #1f6f6b);
          }

          .gt-shell.gt-theme-light .trading-page .closed-period-list .closed-period-option.is-current span {
            background: rgba(0,0,0,.15);
          }

          .trades-container {
            width: 100%;
            container-type: inline-size;
          }

          .trades-grid {
            display: grid;
            grid-template-columns:
              repeat(3, minmax(320px,1fr));
            gap: 12px;
          }

          .trade-card {
            --trade-accent: #d8aa19;
            --trade-accent-soft: rgba(216,170,25,.14);
            overflow: hidden;
            border-radius: 19px;
            border: 1px solid color-mix(in srgb, var(--trade-accent) 42%, transparent);
            background:
              radial-gradient(
                circle at 82% 0%,
                var(--trade-accent-soft),
                transparent 31%
              ),
              linear-gradient(
                180deg,
                rgba(18,20,24,.995),
                rgba(8,10,14,.995)
              );
            box-shadow:
              0 14px 34px rgba(0,0,0,.24),
              inset 0 1px 0 rgba(255,255,255,.025);
            transition:
              transform .16s ease,
              border-color .18s ease,
              box-shadow .18s ease;
          }

          .trade-card.tone-emerald {
            --trade-accent: #55b98a;
            --trade-accent-soft: rgba(85,185,138,.12);
          }

          .trade-card.tone-sky {
            --trade-accent: #6d9fd3;
            --trade-accent-soft: rgba(109,159,211,.12);
          }

          .trade-card.tone-violet {
            --trade-accent: #9278c8;
            --trade-accent-soft: rgba(146,120,200,.12);
          }

          .trade-card.tone-rose {
            --trade-accent: #c47b8b;
            --trade-accent-soft: rgba(196,123,139,.12);
          }

          .trade-card.tone-teal {
            --trade-accent: #56aaa5;
            --trade-accent-soft: rgba(86,170,165,.12);
          }

          .trade-card.tone-copper {
            --trade-accent: #bd865c;
            --trade-accent-soft: rgba(189,134,92,.12);
          }

          .trade-card.tone-indigo {
            --trade-accent: #737fb8;
            --trade-accent-soft: rgba(115,127,184,.12);
          }

          .trade-card.tone-olive {
            --trade-accent: #8f9e63;
            --trade-accent-soft: rgba(143,158,99,.12);
          }

          .trade-card.tone-wine {
            --trade-accent: #a86b7c;
            --trade-accent-soft: rgba(168,107,124,.12);
          }

          .trade-card.tone-amber {
            --trade-accent: #b99a55;
            --trade-accent-soft: rgba(185,154,85,.12);
          }

          .trade-card:hover {
            transform: translateY(-3px);
            border-color: color-mix(in srgb, var(--trade-accent) 68%, transparent);
            box-shadow:
              0 20px 44px rgba(0,0,0,.30),
              0 0 0 1px color-mix(in srgb, var(--trade-accent) 12%, transparent);
          }

          .trade-head {
            position: relative;
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 12px;
            padding: 8px 14px;
            min-height: 96px;
            box-sizing: border-box;
            border-bottom:
              1px solid color-mix(in srgb, var(--trade-accent) 34%, transparent);
            background:
              linear-gradient(
                180deg,
                color-mix(in srgb, var(--trade-accent) 34%, #15171b),
                color-mix(in srgb, var(--trade-accent) 18%, #101217)
              );
          }

          .trade-head::after {
            content: "";
            position: absolute;
            right: 0;
            left: 0;
            bottom: -1px;
            height: 2px;
            background:
              linear-gradient(
                90deg,
                transparent,
                var(--trade-accent),
                transparent
              );
            opacity: .55;
          }

          .trade-title-wrap {
            min-width: 0;
            flex: 1 1 auto;
            display: flex;
            align-items: center;
            gap: 8px;
            transform: translateX(-6px);
          }

          .trade-avatar {
            width: 42px;
            height: 42px;
            flex: 0 0 42px;
            transform: translateX(-3px);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            border-radius: 13px;
            border:
              1px solid color-mix(in srgb, var(--trade-accent) 60%, transparent);
            background:
              linear-gradient(
                180deg,
                color-mix(in srgb, var(--trade-accent) 22%, #111318),
                rgba(7,9,12,.86)
              );
            color: #fff;
            font-size: 13px;
            font-weight: 1000;
            letter-spacing: .3px;
            direction: ltr;
            box-shadow:
              inset 0 0 18px var(--trade-accent-soft);
          }

          .trade-avatar img {
            width: 100%;
            height: 100%;
            object-fit: contain;
            display: block;
            padding: 4px;
            box-sizing: border-box;
            background: rgba(255,255,255,.94);
          }

          .trade-title-text {
            min-width: 0;
          }

          .trade-symbol {
            color: #fff;
            font-size: 27px;
            font-weight: 1000;
            direction: ltr;
            line-height: 1.05;
            text-shadow:
              0 0 18px var(--trade-accent-soft);
          }

          .trade-company {
            margin-top: 4px;
            color: rgba(255,255,255,.82);
            font-size: 13px;
            font-weight: 800;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }

          .risk-value {
            justify-content: flex-start !important;
            text-align: right;
            direction: rtl;
            padding-right: 12px;
          }

          .trade-head-actions {
            position: relative;
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            justify-content: flex-start;
            gap: 5px;
            flex: 0 0 205px;
            width: 205px;
            min-width: 205px;
            transform: none;
          }

          .trade-head .trade-favorite-button {
            background: rgba(6,8,11,.38);
            border-color: rgba(255,255,255,.18);
            color: rgba(255,255,255,.72);
            backdrop-filter: blur(8px);
          }

          .trade-head .trade-favorite-button:hover,
          .trade-head .trade-favorite-button.active {
            color: #fff;
            border-color:
              color-mix(in srgb, var(--trade-accent) 72%, white 8%);
            background:
              color-mix(in srgb, var(--trade-accent) 20%, rgba(8,10,14,.82));
          }

          .trade-head .status-pill {
            color: #fff;
            background: rgba(6,8,11,.34);
            border-color: rgba(255,255,255,.16);
            backdrop-filter: blur(8px);
          }

          .trade-head-status-stack {
            display: grid;
            grid-template-rows: 36px 36px;
            align-items: stretch;
            gap: 5px;
            min-height: 77px;
            transform: translateX(-10px);
          }

          .trade-head-status-stack
          .status-pill {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 192px;
            min-width: 192px;
            max-width: 192px;
            min-height: 36px;
            padding: 8px 18px;
            border-radius: 999px;
            box-sizing: border-box;
            white-space: nowrap;
            overflow: hidden;
            line-height: 1.1;
            font-size: 14px;
            font-weight: 1000;
            letter-spacing: .1px;
          }

          .trade-head-status-placeholder {
            width: 192px;
            height: 36px;
            min-height: 36px;
            visibility: hidden;
            pointer-events: none;
          }

          .trade-favorite-form {
            position: absolute;
            left: 50%;
            top: 50%;
            transform: translate(-50%, -50%);
            margin: 0;
            width: 38px;
            height: 38px;
            z-index: 2;
          }

          .trade-favorite-button {
            width: 46px;
            height: 46px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border-radius: 10px;
            border: 1px solid rgba(244,211,94,.34);
            background: rgba(216,170,25,.075);
            color: #d9dde5;
            font-size: 30px;
            line-height: 1;
            cursor: pointer;
            transition:
              transform .14s ease,
              color .18s ease,
              background .18s ease,
              border-color .18s ease,
              box-shadow .18s ease;
          }

          .trade-favorite-button:hover {
            transform: translateY(-1px);
            color: #f4d35e;
            border-color: rgba(244,211,94,.62);
            background: rgba(216,170,25,.12);
          }

          .trade-favorite-button:active {
            transform: scale(.95);
          }

          .trade-favorite-button.active {
            color: #ffd84d;
            border-color: rgba(255,216,77,.72);
            background: rgba(216,170,25,.16);
            box-shadow:
              0 0 0 1px rgba(255,216,77,.10),
              0 0 18px rgba(216,170,25,.18);
            text-shadow: 0 0 10px rgba(255,216,77,.34);
          }

          .status-pill {
            flex: 0 0 auto;
            min-width: 112px;
            padding: 7px 12px;
            margin-top: -3px;
            border-radius: 999px;
            text-align: center;
            font-size: 12px;
            font-weight: 1000;
            line-height: 1.2;
            border: 1px solid transparent;
          }

          .status-pill.waiting {
            color: #ffd84d;
            background: rgba(216,170,25,.07);
            border-color: rgba(216,170,25,.23);
          }

          .status-pill.entered,
          .status-pill.open {
            color: #76ee97;
            background: rgba(60,180,90,.09);
            border-color: rgba(80,210,115,.28);
          }

          .status-pill.target1,
          .status-pill.target2,
          .status-pill.target3 {
            color: #f4d35e;
            background: rgba(216,170,25,.10);
            border-color: rgba(244,211,94,.30);
          }

          .status-pill.stopped {
            color: #ff8f8f;
            background: rgba(180,40,40,.11);
            border-color: rgba(255,100,100,.28);
          }

          .status-pill.target-achievement-chart {
            color: #f4d35e;
            background: rgba(216,170,25,.12);
            border-color: rgba(244,211,94,.42);
            min-width: 145px;
          }

          .status-pill.target-achievement-contract {
            color: #6ee7b7;
            background: rgba(54,211,153,.11);
            border-color: rgba(94,234,179,.38);
            min-width: 145px;
          }

          .trade-head-status-stack
          .status-pill.target-achievement-chart,
          .trade-head-status-stack
          .status-pill.target-achievement-contract {
            margin-top: 0;
            min-width: 192px;
            width: 192px;
            max-width: 192px;
            border-radius: 999px;
          }

          .trade-box.target-hit {
            border-color: rgba(105,229,140,.34) !important;
            box-shadow:
              inset 0 0 0 1px rgba(105,229,140,.05),
              0 0 13px rgba(65,190,110,.06);
          }

          .trade-box.target-hit span {
            color: #8ff0aa !important;
          }

          .status-pill.closed {
            color: #c0c3ca;
            background: rgba(140,140,140,.08);
            border-color: rgba(180,180,180,.18);
          }

          .trade-type-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 12px 16px 0;
          }

          .trade-type-row::before {
            content: "";
            width: 4px;
            height: 28px;
            border-radius: 999px;
            background: var(--trade-accent);
            box-shadow:
              0 0 12px var(--trade-accent-soft);
          }

          .trade-type {
            flex: 1;
          }

          .trade-type {
            display: inline-flex;
            gap: 7px;
            align-items: center;
            color: #dfe1e5;
            font-size: 13px;
            font-weight: 900;
          }

          .entry-status-badge {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 6px 11px;
            border-radius: 999px;
            font-size: 12px;
            font-weight: 1000;
            white-space: nowrap;
          }

          .entry-status-badge.valid {
            color: #8fffc0;
            background: rgba(42,175,100,.14);
            border: 1px solid rgba(86,229,151,.42);
          }

          .entry-status-badge.invalid {
            color: #ff9ca6;
            background: rgba(205,67,80,.14);
            border: 1px solid rgba(255,112,126,.42);
          }

          .option-badge {
            min-width: 74px;
            padding: 6px 10px;
            border-radius: 999px;
            text-align: center;
            font-size: 12px;
            font-weight: 1000;
          }

          .option-badge.call {
            color: #a8ffd0;
            background: rgba(42,175,100,.14);
            border: 1px solid rgba(86,229,151,.42);
          }

          .option-badge.put {
            color: #ffc0c5;
            background: rgba(205,67,80,.14);
            border: 1px solid rgba(255,112,126,.42);
          }

          .option-badge.stock {
            color: #ffe996;
            background: rgba(216,170,25,.08);
            border: 1px solid rgba(244,211,94,.28);
          }

          .trade-body {
            padding: 14px 16px 16px;
          }

          .trade-grid {
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0,1fr));
            gap: 8px;
          }

          .chart-targets-grid,
          .contract-targets-grid,
          .trade-expectations-row {
            grid-column: 1 / -1;
            display: grid;
            grid-template-columns:
              repeat(3, minmax(0,1fr));
            gap: 8px;
          }

          .risk-section-title {
            grid-column: 1 / -1;
            margin-top: 0;
            padding: 8px 10px;
            border-radius: 11px;
            display: flex;
            align-items: center;
            justify-content: center;
            box-sizing: border-box;
            text-align: center;
            color: #d7dde8;
            background:
              linear-gradient(
                135deg,
                rgba(105,125,155,.16),
                rgba(216,170,25,.06)
              );
            border: 1px solid rgba(145,165,195,.30);
            box-shadow: 0 0 12px rgba(90,110,145,.07);
          }

          .risk-section-title span {
            display: inline-block !important;
            margin: 0 !important;
            color: #d7dde8 !important;
            font-size: 14px !important;
            font-weight: 1000 !important;
            line-height: 1.35 !important;
            text-align: center !important;
          }

          .trade-expectations-row {
            margin-top: 2px;
          }

          .trade-box {
            padding: 10px 11px;
            border-radius: 11px;
            border:
              1px solid rgba(255,255,255,.065);
            background:
              linear-gradient(
                180deg,
                rgba(255,255,255,.032),
                rgba(255,255,255,.016)
              );
          }

          .trade-box span {
            display: block;
            margin-bottom: 4px;
            color: #b7bbc4;
            font-size: 10px;
            font-weight: 800;
            line-height: 1.35;
          }

          .trade-box strong {
            color: #fff;
            font-size: 15px;
            font-weight: 1000;
          }

          .trade-box strong.expiry-date-value {
            font-size: 13px;
            letter-spacing: -.15px;
          }

          .currency-dollar {
            display: inline !important;
            width: auto !important;
            margin: 0 2px 0 0 !important;
            color: #d8aa19;
            font-weight: 900;
            line-height: inherit !important;
            vertical-align: baseline;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .currency-dollar {
            color: #b98a00 !important;
          }

          .trade-box strong > span {
            display: inline !important;
            width: auto !important;
            margin: 0 !important;
            color: inherit !important;
            font-size: inherit !important;
            font-weight: inherit !important;
            line-height: inherit !important;
          }

          .trade-box strong > span > .currency-dollar {
            display: inline !important;
            margin: 0 2px 0 0 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-box strong > span {
            color: inherit !important;
          }

          .risk-value,
          .expiry-value {
            display: flex !important;
            align-items: center;
            justify-content: center;
            width: 100%;
            min-height: 34px;
            max-width: 100%;
            margin: 0;
            padding: 5px 8px;
            box-sizing: border-box;
            border-radius: 999px;
            font-size: 11px !important;
            font-weight: 1000 !important;
            line-height: 1.45;
            text-align: center;
            white-space: nowrap;
          }

          .risk-value.risk-low {
            color: #86efac !important;
            background: rgba(34,197,94,.10);
            border: 1px solid rgba(74,222,128,.28);
          }

          .risk-value.risk-medium {
            color: #f4d35e !important;
            background: rgba(216,170,25,.10);
            border: 1px solid rgba(244,211,94,.30);
          }

          .risk-value.risk-high {
            color: #ff9ca3 !important;
            background: rgba(185,45,55,.12);
            border: 1px solid rgba(255,110,120,.32);
          }

          .expiry-value.expiry-safe {
            color: #86efac !important;
            background: rgba(34,197,94,.09);
            border: 1px solid rgba(74,222,128,.24);
          }

          .expiry-value.expiry-caution {
            color: #f4d35e !important;
            background: rgba(216,170,25,.09);
            border: 1px solid rgba(244,211,94,.28);
          }

          .expiry-value.expiry-warning {
            color: #ffbf69 !important;
            background: rgba(245,158,11,.10);
            border: 1px solid rgba(251,191,36,.28);
          }

          .expiry-value.expiry-danger {
            color: #ff7a85 !important;
            background: rgba(210,40,55,.18);
            border: 1px solid rgba(255,90,100,.45);
          }

          .expiry-value.expiry-danger {
            animation: expiryPulse 2.6s ease-in-out infinite;
          }

          .gt-shell.gt-theme-light .expiry-value.expiry-danger {
            animation-name: expiryPulseLight;
          }

          @keyframes expiryPulse {
            0%, 100% {
              box-shadow: 0 0 0 0 rgba(255, 60, 75, 0);
              border-color: rgba(255, 90, 100, 0.45);
            }
            50% {
              box-shadow: 0 0 16px 3px rgba(255, 60, 75, 0.5);
              border-color: rgba(255, 85, 95, 0.95);
            }
          }

          @keyframes expiryPulseLight {
            0%, 100% {
              box-shadow: 0 0 0 0 rgba(200, 30, 45, 0);
            }
            50% {
              box-shadow: 0 0 14px 3px rgba(200, 30, 45, 0.38);
              border-color: #d94a5a;
            }
          }

          @media (prefers-reduced-motion: reduce) {
            .expiry-value.expiry-danger {
              animation: none;
            }
          }

          .expiry-value.expiry-muted {
            color: #b8bcc4 !important;
            background: rgba(140,140,140,.08);
            border: 1px solid rgba(180,180,180,.18);
          }

          .gt-shell.gt-theme-light
          .trading-page
          .risk-value.risk-low {
            color: #1f7a45 !important;
            background: #e9f7ef !important;
            border-color: #b9e4ca !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .risk-value.risk-medium {
            color: #8a6d16 !important;
            background: #fff8d9 !important;
            border-color: #eadb99 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .risk-value.risk-high {
            color: #b33f4c !important;
            background: #fff0f1 !important;
            border-color: #efc3c8 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .expiry-value.expiry-safe {
            color: #247a4e !important;
            background: #eaf7f0 !important;
            border-color: #bde4cf !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .expiry-value.expiry-caution {
            color: #8a6d16 !important;
            background: #fff8dc !important;
            border-color: #eadb99 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .expiry-value.expiry-warning {
            color: #a65b12 !important;
            background: #fff3e3 !important;
            border-color: #f0d0a9 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .expiry-value.expiry-danger {
            color: #b33f4c !important;
            background: #fff0f1 !important;
            border-color: #efc3c8 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .expiry-value.expiry-muted {
            color: #697078 !important;
            background: #f3f5f6 !important;
            border-color: #d8dde0 !important;
          }

          .trade-box:has(.risk-value),
          .trade-box:has(.expiry-value) {
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            min-height: 74px;
            box-sizing: border-box;
          }

          .trade-box.stop strong {
            color: #ff8a8a;
          }

          .trade-box.target strong {
            color: #5fd386;
          }

          .target-section-title {
            grid-column: 1 / -1;
            margin-top: 4px;
            padding: 7px 10px;
            border-radius: 11px;
            border: 1px solid color-mix(in srgb, var(--trade-accent) 30%, transparent);
            background: color-mix(in srgb, var(--trade-accent) 8%, rgba(255,255,255,.018));
            color: #f4d35e;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 100%;
            box-sizing: border-box;
            text-align: center;
          }

          .target-section-title.chart-section-title {
            background: linear-gradient(
              135deg,
              rgba(212, 175, 55, 0.20),
              rgba(212, 175, 55, 0.08)
            );
            border-color: rgba(255, 215, 80, 0.58);
            box-shadow: 0 0 12px rgba(212, 175, 55, 0.10);
          }

          .target-section-title.contract-section-title {
            background: linear-gradient(
              135deg,
              rgba(54, 211, 153, 0.18),
              rgba(54, 211, 153, 0.07)
            );
            border-color: rgba(94, 234, 179, 0.52);
            box-shadow: 0 0 12px rgba(54, 211, 153, 0.10);
          }

          .target-section-title.contract-section-title
          > .target-section-title-text {
            color: #6ee7b7 !important;
          }

          .trading-page .trade-card .trade-grid
          .target-section-title > .target-section-title-text {
            display: inline-block !important;
            width: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            color: #f4d35e !important;
            font-size: 16px !important;
            font-weight: 1000 !important;
            line-height: 1.35 !important;
            text-align: center !important;
            white-space: nowrap;
          }

          .trade-box.chart-target strong {
            color: #5fd386;
          }

          .trade-box.contract-target strong {
            color: #78b7ff;
          }

          .trade-result {
            margin-top: 14px;
            padding: 15px;
            border-radius: 14px;
            border:
              1px solid color-mix(in srgb, var(--trade-accent) 38%, transparent);
            background:
              radial-gradient(
                circle at 92% 10%,
                var(--trade-accent-soft),
                transparent 38%
              ),
              linear-gradient(
                180deg,
                rgba(17,19,23,.98),
                rgba(8,10,13,.98)
              );
            box-shadow:
              inset 4px 0 0
              color-mix(in srgb, var(--trade-accent) 82%, white 6%);
          }

          .trade-result-title {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            flex-wrap: wrap;
            margin-bottom: 12px;
            padding-bottom: 10px;
            border-bottom:
              1px solid rgba(255,255,255,.07);
          }

          .trade-result-title strong {
            color: #fff;
            font-size: 15px;
            font-weight: 1000;
          }

          .trade-result-subtitle {
            display: block;
            margin-top: 3px;
            color: #a8acb4;
            font-size: 10px;
            font-weight: 800;
          }

          .realized-return {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 112px;
            padding: 9px 13px;
            border-radius: 12px;
            font-size: 20px;
            font-weight: 1000;
            direction: ltr;
          }

          .realized-return.positive {
            color: #8affaa;
            background: rgba(45,175,85,.12);
            border: 1px solid rgba(105,229,140,.34);
          }

          .realized-return.negative {
            color: #ff9b9b;
            background: rgba(190,50,55,.12);
            border: 1px solid rgba(255,100,100,.34);
          }

          .realized-return.neutral {
            color: #d5d7dc;
            background: rgba(150,150,150,.08);
            border: 1px solid rgba(190,190,190,.20);
          }

          .trade-result-grid {
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0,1fr));
            gap: 8px;
          }

          .trade-result-box {
            padding: 9px 10px;
            border-radius: 10px;
            background: rgba(0,0,0,.16);
            border: 1px solid rgba(255,255,255,.055);
          }

          .trade-result-box span {
            display: block;
            margin-bottom: 4px;
            color: #a8acb4;
            font-size: 11px;
            font-weight: 800;
          }

          .trade-result-box strong {
            color: #fff;
            font-size: 14px;
            font-weight: 1000;
          }

          .trade-result-box.profit strong {
            color: #69e58c;
          }

          .trade-result-box.loss strong {
            color: #ff8a8a;
          }

          .trade-updates {
            margin-top: 12px;
            border-radius: 13px;
            border:
              1px solid
              color-mix(
                in srgb,
                var(--trade-accent) 34%,
                transparent
              );
            overflow: hidden;
            background:
              linear-gradient(
                180deg,
                rgba(255,255,255,.035),
                rgba(255,255,255,.018)
              );
          }

          .trade-update-latest {
            height: 250px;
            padding: 12px 13px;
            display: flex;
            flex-direction: column;
            box-sizing: border-box;
          }

          .trade-update-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            flex-wrap: wrap;
            margin-bottom: 7px;
          }

          .trade-update-head strong {
            color: #f4d35e;
            font-size: 13px;
            font-weight: 1000;
          }

          .trade-update-new-icon {
            color: #ff4d4f !important;
            font-size: 15px;
            font-weight: 1000;
            line-height: 1;
          }

          .trade-update-time {
            color: #9fa4ad;
            font-size: 10px;
            font-weight: 900;
          }

          .trade-update-kind {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: fit-content;
            margin: 0 0 8px;
            padding: 5px 9px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 1000;
            line-height: 1.2;
            border: 1px solid transparent;
          }

          .trade-update-kind.positive {
            color: #8ff0aa;
            background: rgba(60,180,90,.10);
            border-color: rgba(80,210,115,.28);
          }

          .trade-update-kind.danger {
            color: #ff9b9b;
            background: rgba(180,40,40,.10);
            border-color: rgba(255,100,100,.28);
          }

          .trade-update-kind.warning {
            color: #f4d35e;
            background: rgba(216,170,25,.10);
            border-color: rgba(244,211,94,.30);
          }

          .trade-update-kind.neutral {
            color: #d5d8dd;
            background: rgba(140,140,140,.08);
            border-color: rgba(180,180,180,.18);
          }

          .trade-update-alert-title {
            margin-bottom: 6px;
            color: #ffffff;
            font-size: 14px;
            font-weight: 1000;
            line-height: 1.55;
          }

          .trade-update-text {
            flex: 1 1 auto;
            min-height: 0;
            overflow-y: auto;
            overflow-x: hidden;
            padding-inline-end: 7px;
            color: #f3f4f6;
            font-size: 14px;
            line-height: 1.8;
            font-weight: 800;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
            scrollbar-width: thin;
            scrollbar-color:
              color-mix(in srgb, var(--trade-accent) 68%, transparent)
              rgba(255,255,255,.045);
          }

          .trade-update-text::-webkit-scrollbar {
            width: 7px;
          }

          .trade-update-text::-webkit-scrollbar-track {
            background: rgba(255,255,255,.035);
            border-radius: 999px;
          }

          .trade-update-text::-webkit-scrollbar-thumb {
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 64%,
                rgba(255,255,255,.18)
              );
            border-radius: 999px;
          }

          .trade-update-text::-webkit-scrollbar-thumb:hover {
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 82%,
                rgba(255,255,255,.22)
              );
          }

          .trade-update-history {
            border-top:
              1px solid
              rgba(255,255,255,.065);
          }

          .trade-update-history > summary {
            list-style: none;
            cursor: pointer;
            padding: 10px 13px;
            color: #c9ccd2;
            font-size: 12px;
            font-weight: 900;
            background:
              rgba(255,255,255,.018);
          }

          .trade-update-history > summary::-webkit-details-marker {
            display: none;
          }

          .trade-update-history > summary:hover {
            color: #f4d35e;
            background:
              rgba(216,170,25,.055);
          }

          .trade-update-history-list {
            display: grid;
            gap: 8px;
            padding: 10px 12px 12px;
          }

          .trade-update-history-item {
            padding: 9px 10px;
            border-radius: 9px;
            border:
              1px solid
              rgba(255,255,255,.055);
            background:
              rgba(255,255,255,.022);
          }

          .trade-update-history-item time {
            display: block;
            margin-bottom: 5px;
            color: #8f949d;
            font-size: 10px;
            font-weight: 900;
          }

          .trade-update-history-item p {
            margin: 0;
            color: #e7e9ec;
            font-size: 12px;
            line-height: 1.75;
            font-weight: 800;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
          }

          .trade-update-original-label {
            display: inline-block;
            margin-bottom: 5px;
            color: #b8bcc4;
            font-size: 10px;
            font-weight: 900;
          }

          .trade-note {
            margin-top: 10px;
            padding: 10px 11px;
            border-radius: 10px;
            border: 1px solid rgba(255,255,255,.055);
            background: rgba(255,255,255,.025);
            color: #f3f4f6;
            font-size: 14px;
            line-height: 1.75;
            font-weight: 800;
            white-space: pre-wrap;
          }

          .trade-media {
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0,1fr));
            gap: 9px;
            margin-top: 11px;
          }

          /* صفقة السهم: صورة الشارت فقط بعرض كامل */
          .trade-media:has(> .trade-media-box:only-child) {
            grid-template-columns: 1fr;
          }

          .trade-media-box {
            overflow: hidden;
            min-height: 135px;
            border-radius: 11px;
            border: 1px solid rgba(216,170,25,.18);
            background: #080a0e;
            display: flex;
            align-items: center;
            justify-content: center;
          }

          .trade-media-box img {
            width: 100%;
            height: 100%;
            max-height: 220px;
            object-fit: contain;
            display: block;
          }

          .trade-media-empty {
            padding: 22px 12px;
            color: #777c85;
            text-align: center;
            font-size: 11px;
          }

          .trade-meta {
            margin-top: 10px;
            color: #858a94;
            font-size: 10px;
            line-height: 1.6;
          }

          .empty-trades {
            grid-column: 1 / -1;
            padding: 58px 20px;
            text-align: center;
            border-radius: 17px;
            border: 1px dashed rgba(216,170,25,.27);
            color: #9ea3ac;
            background: rgba(255,255,255,.015);
          }

          .empty-trades strong {
            display: block;
            margin-bottom: 7px;
            color: #f4d35e;
            font-size: 20px;
          }


          @media (max-width: 1180px) {
            .trades-grid {
              grid-template-columns:
                repeat(2, minmax(300px,1fr));
            }

            .trade-title-wrap {
              transform: translateX(-3px);
            }

            .trade-head-actions {
              transform: translateX(-2px);
              min-width: 110px;
              align-items: center;
            }
          }

          @media (max-width: 760px) {
            .trades-grid {
              grid-template-columns: 1fr;
            }

            .trade-head {
              align-items: flex-start;
              gap: 10px;
              padding: 12px 13px 14px;
              min-height: 0;
            }

            .trade-head-status-stack {
              transform: none;
            }

            .trade-head-actions {
              width: auto;
              min-width: 0;
              flex-basis: auto;
            }

            .trade-favorite-form {
              position: static;
              transform: none;
              align-self: center;
            }

            .trade-title-wrap {
              transform: none;
            }

            .trade-avatar {
              transform: none;
            }

            .trade-head-actions {
              transform: none;
              min-width: 104px;
              gap: 6px;
              align-items: center;
            }

            .status-pill {
              min-width: 102px;
              padding: 6px 10px;
              font-size: 10px;
            }

            .trade-favorite-button {
              width: 38px;
              height: 38px;
              font-size: 24px;
            }
          }


          /* =========================================
             LIGHT THEME — TRADING PAGE
             Different pastel banner per symbol
             ========================================= */

          .gt-theme-light .trading-page {
            color: #17343a;
          }

          .gt-theme-light .trading-hero {
            border-color: rgba(79,191,195,.34);
            background:
              radial-gradient(
                circle at 84% 0%,
                rgba(79,191,195,.20),
                transparent 34%
              ),
              linear-gradient(
                135deg,
                #eef8f8,
                #f8fbfb 48%,
                #f4f5e3
              );
            box-shadow:
              0 12px 28px rgba(47,127,134,.08);
          }

          .gt-theme-light .trading-hero h1 {
            color: #2f7f86 !important;
          }

          .gt-theme-light .trading-hero p {
            color: #3f5b60 !important;
            font-weight: 700;
          }

          .gt-theme-light .trade-kpi {
            background: #ffffff !important;
            border-color: rgba(79,191,195,.24) !important;
            box-shadow:
              0 8px 18px rgba(47,127,134,.07);
          }

          .gt-theme-light .trade-kpi.total {
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #e6f5f5
              ) !important;
            border-color: #9fd4d6 !important;
          }

          .gt-theme-light .trade-kpi.active {
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #e5f3ea
              ) !important;
            border-color: #abd4b9 !important;
          }

          .gt-theme-light .trade-kpi.targets {
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #e5eef8
              ) !important;
            border-color: #b2cbe5 !important;
          }

          .gt-theme-light .trade-kpi.closed {
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #f8e8eb
              ) !important;
            border-color: #e2b3bb !important;
          }

          .gt-theme-light .trade-kpi span {
            color: #35575c !important;
            font-size: 15px;
            font-weight: 900;
          }

          .gt-theme-light .trade-kpi.total strong {
            color: #2f7f86 !important;
          }

          .gt-theme-light .trade-kpi.active strong {
            color: #247a4e !important;
          }

          .gt-theme-light .trade-kpi.targets strong {
            color: #356f9f !important;
          }

          .gt-theme-light .trade-kpi.closed strong {
            color: #b33f4c !important;
          }

          .gt-theme-light .trade-card {
            background: #ffffff !important;
            border-color:
              color-mix(
                in srgb,
                var(--trade-accent) 46%,
                #d8e6e7
              ) !important;
            box-shadow:
              0 14px 30px rgba(47,127,134,.09),
              inset 0 1px 0 rgba(255,255,255,.8);
          }

          /* Ten calm pastel banners — same company palette as trainer */
          .gt-theme-light .trade-card.tone-emerald {
            --trade-accent: #4b9f78;
            --trade-accent-soft: rgba(75,159,120,.22);
            --trade-banner-a: #c8e5d6;
            --trade-banner-b: #9dceb6;
          }

          .gt-theme-light .trade-card.tone-sky {
            --trade-accent: #5e89b5;
            --trade-accent-soft: rgba(94,137,181,.22);
            --trade-banner-a: #c9dcef;
            --trade-banner-b: #a8c5e1;
          }

          .gt-theme-light .trade-card.tone-violet {
            --trade-accent: #8069ad;
            --trade-accent-soft: rgba(128,105,173,.22);
            --trade-banner-a: #d8cbea;
            --trade-banner-b: #bea9da;
          }

          .gt-theme-light .trade-card.tone-rose {
            --trade-accent: #a96778;
            --trade-accent-soft: rgba(169,103,120,.22);
            --trade-banner-a: #e7c6cf;
            --trade-banner-b: #d6a4b2;
          }

          .gt-theme-light .trade-card.tone-teal {
            --trade-accent: #4f9793;
            --trade-accent-soft: rgba(79,151,147,.22);
            --trade-banner-a: #c4e1df;
            --trade-banner-b: #9bcac7;
          }

          .gt-theme-light .trade-card.tone-copper {
            --trade-accent: #a6744f;
            --trade-accent-soft: rgba(166,116,79,.22);
            --trade-banner-a: #e6cfbc;
            --trade-banner-b: #d1ad8e;
          }

          .gt-theme-light .trade-card.tone-indigo {
            --trade-accent: #65709f;
            --trade-accent-soft: rgba(101,112,159,.22);
            --trade-banner-a: #ccd2e7;
            --trade-banner-b: #aab3d3;
          }

          .gt-theme-light .trade-card.tone-olive {
            --trade-accent: #7d8a57;
            --trade-accent-soft: rgba(125,138,87,.22);
            --trade-banner-a: #d9dfbe;
            --trade-banner-b: #bdc99a;
          }

          .gt-theme-light .trade-card.tone-wine {
            --trade-accent: #936071;
            --trade-accent-soft: rgba(147,96,113,.22);
            --trade-banner-a: #ddc3cb;
            --trade-banner-b: #c7a0ad;
          }

          .gt-theme-light .trade-card.tone-amber {
            --trade-accent: #9d844b;
            --trade-accent-soft: rgba(157,132,75,.22);
            --trade-banner-a: #e7dbb9;
            --trade-banner-b: #d2bf88;
          }

          .gt-theme-light .trade-card:hover {
            border-color:
              color-mix(
                in srgb,
                var(--trade-accent) 72%,
                #ffffff
              ) !important;
            box-shadow:
              0 18px 36px rgba(47,127,134,.12),
              0 0 0 1px
              color-mix(
                in srgb,
                var(--trade-accent) 18%,
                transparent
              );
          }

          .gt-theme-light .trade-head {
            background:
              linear-gradient(
                135deg,
                var(--trade-banner-a),
                var(--trade-banner-b)
              ) !important;
            border-bottom:
              1px solid
              color-mix(
                in srgb,
                var(--trade-accent) 44%,
                #ffffff
              ) !important;
          }

          .gt-theme-light .trade-head::after {
            opacity: .72;
          }

          .gt-theme-light .trade-symbol {
            color: #17343a !important;
            text-shadow: none;
          }

          .gt-theme-light .trade-company {
            color: #294b50 !important;
            font-weight: 900 !important;
          }

          .gt-theme-light .trade-avatar {
            background: rgba(255,255,255,.84) !important;
            border-color:
              color-mix(
                in srgb,
                var(--trade-accent) 54%,
                #ffffff
              ) !important;
            color: #17343a !important;
          }

          .gt-theme-light .trade-head .trade-favorite-button {
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 16%,
                transparent
              ) !important;
            border-color:
              color-mix(
                in srgb,
                var(--trade-accent) 54%,
                transparent
              ) !important;
            color: #17343a !important;
            backdrop-filter: none !important;
          }

          .gt-theme-light
          .trade-head
          .trade-favorite-button:hover,
          .gt-theme-light
          .trade-head
          .trade-favorite-button.active {
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 28%,
                transparent
              ) !important;
            color: #17343a !important;
            border-color:
              color-mix(
                in srgb,
                var(--trade-accent) 48%,
                #ffffff
              ) !important;
          }

          .gt-theme-light .trade-head .status-pill {
            color: #17343a !important;
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 14%,
                transparent
              ) !important;
            border-color:
              color-mix(
                in srgb,
                var(--trade-accent) 48%,
                transparent
              ) !important;
            backdrop-filter: none !important;
          }

          .gt-theme-light .trade-type-row {
            background:
              linear-gradient(
                180deg,
                color-mix(
                  in srgb,
                  var(--trade-accent) 10%,
                  #ffffff
                ),
                #ffffff
              ) !important;
          }

          .gt-theme-light .trade-type {
            color: #304f54 !important;
          }

          .gt-theme-light .trade-head-actions,
          .gt-theme-light .trade-favorite-form,
          .gt-theme-light .trade-type,
          .gt-theme-light .trade-type span {
            background: transparent !important;
            box-shadow: none !important;
          }

          .gt-theme-light .option-badge.call {
            color: #1f6f4f !important;
            background: #e4f2e9 !important;
            border-color: #9fcbb0 !important;
          }

          .gt-theme-light .option-badge.put {
            color: #a43f4b !important;
            background: #f7e5e8 !important;
            border-color: #dfadb5 !important;
          }

          .gt-theme-light .option-badge.stock {
            color: #665313 !important;
            background: #f2e8ad !important;
            border-color: #d4bf6b !important;
          }

          .gt-theme-light .trade-body {
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #f7faf9
              );
          }

          .gt-theme-light .trade-box {
            background: #ffffff !important;
            border-color:
              color-mix(
                in srgb,
                var(--trade-accent) 38%,
                #dce7e7
              ) !important;
            box-shadow:
              0 4px 10px rgba(47,127,134,.045);
          }

          .gt-theme-light .trade-box span {
            color: #8a6d16 !important;
            font-size: 13px;
            font-weight: 900;
          }

          .gt-theme-light .trade-box strong {
            color: #17343a !important;
          }

          .gt-theme-light .trade-box.target strong {
            color: #247a4e !important;
          }

          .gt-theme-light .trade-box.stop strong {
            color: #b33f4c !important;
          }

          .gt-theme-light .trade-result {
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #f1f7f7
              ) !important;
            border-color:
              color-mix(
                in srgb,
                var(--trade-accent) 34%,
                #dce7e7
              ) !important;
          }

          .gt-theme-light .trade-result-title {
            border-bottom-color: #d9e5e5 !important;
          }

          .gt-theme-light .trade-result-title strong {
            color: #17343a !important;
          }

          .gt-theme-light .trade-result-subtitle {
            color: #536b6e !important;
          }

          .gt-theme-light .trade-result-box {
            background: #ffffff !important;
            border-color: #d7e4e4 !important;
          }

          .gt-theme-light .trade-result-box span {
            color: #536b6e !important;
          }

          .gt-theme-light .trade-result-box strong {
            color: #17343a !important;
          }

          .gt-theme-light .trade-updates {
            background: #ffffff !important;
            border-color:
              color-mix(
                in srgb,
                var(--trade-accent) 34%,
                #dce7e7
              ) !important;
          }

          .gt-theme-light .trade-update-head strong {
            color: #2f7f86 !important;
          }

          .gt-theme-light .trade-update-new-icon {
            color: #d92d36 !important;
          }

          .gt-theme-light .trade-update-time {
            color: #657b7f !important;
          }

          .gt-theme-light .trade-update-text {
            color: #304f54 !important;
          }

          .gt-theme-light .trade-update-history {
            border-top-color: #d9e5e5 !important;
          }

          .gt-theme-light .trade-update-history > summary {
            color: #466267 !important;
            background: #f4f8f8 !important;
          }

          .gt-theme-light .trade-update-history > summary:hover {
            color: #2f7f86 !important;
            background: #eaf5f5 !important;
          }

          .gt-theme-light .trade-update-history-item {
            background: #f8fbfb !important;
            border-color: #dbe7e7 !important;
          }

          .gt-theme-light .trade-update-history-item time,
          .gt-theme-light .trade-update-original-label {
            color: #657b7f !important;
          }

          .gt-theme-light .trade-update-history-item p {
            color: #304f54 !important;
          }

          .gt-theme-light .trade-note {
            background: #eef5f4 !important;
            border-color: #c7dedd !important;
            color: #304f54 !important;
          }

          .gt-theme-light .trade-media-box {
            background: #f5f9f9 !important;
            border-color:
              color-mix(
                in srgb,
                var(--trade-accent) 30%,
                #dce7e7
              ) !important;
          }

          .gt-theme-light .trade-media-empty {
            color: #657b7f !important;
          }

          .gt-theme-light .trade-meta {
            color: #5a7176 !important;
          }

          .gt-theme-light .empty-trades {
            background: #ffffff !important;
            border-color: rgba(79,191,195,.34) !important;
            color: #536b6e !important;
          }

          .gt-theme-light .empty-trades strong {
            color: #2f7f86 !important;
          }


          /* ===== FINAL LIGHT TRADING REFINEMENTS ===== */

          /* Remove every unwanted white block inside the colored banner */
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-title-wrap,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-title-text,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-symbol,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-company,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-head-actions,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-favorite-form {
            background: transparent !important;
            border: 0 !important;
            box-shadow: none !important;
            outline: 0 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-title-text,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-symbol,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-company {
            padding: 0 !important;
            border-radius: 0 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-favorite-button {
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 30%,
                transparent
              ) !important;
            border:
              1px solid
              color-mix(
                in srgb,
                var(--trade-accent) 75%,
                #ffffff
              ) !important;
            box-shadow: none !important;
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .status-pill {
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 28%,
                transparent
              ) !important;
            border:
              1px solid
              color-mix(
                in srgb,
                var(--trade-accent) 72%,
                #ffffff
              ) !important;
            color: #17343a !important;
            box-shadow: none !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-type-row,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-type,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-type > span {
            box-shadow: none !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-type,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-type > span {
            background: transparent !important;
            border: 0 !important;
          }

          /* KPI cards: centered and easier to read */
          .trade-kpi {
            text-align: center;
            display: flex;
            min-height: 104px;
            flex-direction: column;
            align-items: center;
            justify-content: center;
          }

          .trade-kpi span {
            width: 100%;
            text-align: center;
            font-size: 16px;
            line-height: 1.5;
            font-weight: 900;
          }

          .trade-kpi strong {
            width: 100%;
            text-align: center;
            font-size: 28px;
            line-height: 1.15;
          }

          /* Make trade details more readable */
          .trade-box {
            min-height: 66px;
            display: flex;
            flex-direction: column;
            justify-content: center;
          }

          .trade-box span {
            font-size: 15px;
            line-height: 1.5;
            font-weight: 900;
          }

          .trade-box strong {
            font-size: 17px;
            line-height: 1.45;
            font-weight: 1000;
          }

          .trade-type {
            font-size: 15px;
            line-height: 1.5;
            font-weight: 900;
          }

          .status-pill {
            min-width: 118px;
            font-size: 14px;
            line-height: 1.45;
            font-weight: 1000;
          }

          .trade-symbol {
            font-size: 28px;
          }

          .trade-company {
            font-size: 14px;
            line-height: 1.45;
          }

          .option-badge {
            font-size: 14px;
            line-height: 1.4;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-box span {
            color: #8a6d16 !important;
            font-size: 15px !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-box strong {
            font-size: 17px !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-kpi span {
            color: #294e54 !important;
            font-size: 16px !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-type {
            color: #294e54 !important;
            font-size: 15px !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .status-pill {
            font-size: 14px !important;
          }


          /* ===== TRADING TYPOGRAPHY + BANNER CLEANUP ===== */

          /* Correct hierarchy:
             field label (e.g. Strike / سعر الدخول) < field value (e.g. 300) */
          .trade-box span {
            font-size: 16px !important;
            line-height: 1.45 !important;
            font-weight: 900 !important;
          }

          .trade-box strong {
            font-size: 18px !important;
            line-height: 1.4 !important;
            font-weight: 1000 !important;
          }

          /* English label such as Strike should NOT look larger than its value */
          .trade-box span[dir="ltr"],
          .trade-box span:lang(en) {
            font-size: 16px !important;
            font-weight: 900 !important;
          }

          /* KPI titles centered and clearer */
          .trade-kpi {
            text-align: center !important;
            align-items: center !important;
            justify-content: center !important;
          }

          .trade-kpi span {
            display: block !important;
            width: 100% !important;
            text-align: center !important;
            font-size: 17px !important;
            line-height: 1.45 !important;
            font-weight: 900 !important;
          }

          .trade-kpi strong {
            display: block !important;
            width: 100% !important;
            text-align: center !important;
            font-size: 29px !important;
          }

          /* Status text on banner clearer */
          .status-pill {
            font-size: 15px !important;
            line-height: 1.4 !important;
            font-weight: 1000 !important;
          }

          /* Completely remove the white rectangular backgrounds
             behind symbol/company/favorite/status in LIGHT theme */
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-title-wrap,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-title-text,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-symbol,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-company,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-head-actions,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-favorite-form {
            background-color: transparent !important;
            background-image: none !important;
            border: 0 !important;
            box-shadow: none !important;
            outline: 0 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-title-text {
            padding: 0 !important;
            margin: 0 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-symbol,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-company {
            display: block !important;
            padding: 0 !important;
            margin-inline: 0 !important;
            background: none !important;
            border-radius: 0 !important;
          }

          /* Favorite star: icon only, no square */
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-favorite-button,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-favorite-button:hover,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-favorite-button.active {
            width: 34px !important;
            height: 34px !important;
            min-width: 34px !important;
            padding: 0 !important;
            background: transparent !important;
            background-image: none !important;
            border: 0 !important;
            box-shadow: none !important;
            color: #2d555b !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-favorite-button:hover,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-favorite-button.active {
            color: #8a6810 !important;
            transform: scale(1.08);
          }

          /* Status: no white pill; use a darker tint from the card banner */
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .status-pill {
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 34%,
                transparent
              ) !important;
            background-image: none !important;
            border:
              1px solid
              color-mix(
                in srgb,
                var(--trade-accent) 68%,
                #ffffff
              ) !important;
            box-shadow: none !important;
            color: #17343a !important;
          }

          /* Type row: remove accidental white boxes behind text */
          .gt-shell.gt-theme-light
          .trading-page
          .trade-type,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-type > span {
            background: transparent !important;
            background-image: none !important;
            border: 0 !important;
            box-shadow: none !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-type {
            font-size: 16px !important;
            line-height: 1.45 !important;
            font-weight: 900 !important;
            color: #294e54 !important;
          }


          /* ===== ISOLATED BANNER ELEMENTS =====
             Avoid any global card/title/button background rules */
          .trade-banner-name {
            min-width: 0;
            display: block;
            padding: 0 !important;
            margin: 0 !important;
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            outline: 0 !important;
          }

          .trade-banner-symbol {
            display: block;
            padding: 0 !important;
            margin: 0 !important;
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            outline: 0 !important;
            color: #fff;
            font-size: 28px;
            line-height: 1.05;
            font-weight: 1000;
            direction: ltr;
            text-shadow:
              0 0 18px var(--trade-accent-soft);
          }

          .trade-banner-company {
            display: block;
            margin-top: 4px !important;
            padding: 0 !important;
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            outline: 0 !important;
            color: rgba(255,255,255,.82);
            font-size: 14px;
            line-height: 1.45;
            font-weight: 900;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }

          .trade-banner-star {
            appearance: none !important;
            -webkit-appearance: none !important;
            width: 38px;
            height: 38px;
            min-width: 38px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 0 !important;
            margin: 0 !important;
            border-radius: 10px !important;
            border: 1px solid rgba(255,255,255,.18) !important;
            outline: 0 !important;
            background: rgba(6,8,11,.38) !important;
            background-color: rgba(6,8,11,.38) !important;
            background-image: none !important;
            box-shadow: none !important;
            color: rgba(255,255,255,.72);
            font-size: 22px;
            line-height: 1;
            cursor: pointer;
            backdrop-filter: blur(8px);
            transition:
              transform .14s ease,
              color .18s ease,
              background .18s ease,
              border-color .18s ease,
              box-shadow .18s ease;
          }

          .trade-banner-star:hover {
            transform: translateY(-1px);
            color: #fff;
            border-color:
              color-mix(
                in srgb,
                var(--trade-accent) 72%,
                white 8%
              ) !important;
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 20%,
                rgba(8,10,14,.82)
              ) !important;
          }

          .trade-banner-star:active {
            transform: scale(.95);
          }

          .trade-banner-star.active {
            color: #fff;
            border-color:
              color-mix(
                in srgb,
                var(--trade-accent) 72%,
                white 8%
              ) !important;
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 20%,
                rgba(8,10,14,.82)
              ) !important;
            box-shadow: 0 0 16px rgba(216,170,25,.12) !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-name,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-symbol,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-company,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-star,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-star:hover,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-star.active {
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            border: 0 !important;
            box-shadow: none !important;
            outline: 0 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-symbol {
            color: #17343a !important;
            text-shadow: none !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-company {
            color: #294b50 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-star {
            color: #315f66 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-star:hover,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-star.active {
            color: #8a6810 !important;
          }


          /* ===== LIGHT BANNER MATCH DARK-THEME FEEL =====
             Symbol/company/star/status all visually belong to the banner */
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head {
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-name,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-symbol,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-company {
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            border: 0 !important;
            box-shadow: none !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-symbol {
            color:
              color-mix(
                in srgb,
                var(--trade-accent) 58%,
                #17343a
              ) !important;
            text-shadow: none !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-company {
            color:
              color-mix(
                in srgb,
                var(--trade-accent) 42%,
                #24474d
              ) !important;
            font-weight: 900 !important;
          }

          /* Star uses the same accent family as the banner — no white square */
          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-star {
            width: 36px !important;
            height: 36px !important;
            min-width: 36px !important;
            border-radius: 10px !important;
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 28%,
                transparent
              ) !important;
            border:
              1px solid
              color-mix(
                in srgb,
                var(--trade-accent) 58%,
                #ffffff
              ) !important;
            color:
              color-mix(
                in srgb,
                var(--trade-accent) 66%,
                #17343a
              ) !important;
            box-shadow:
              inset 0 0 12px
              color-mix(
                in srgb,
                var(--trade-accent) 15%,
                transparent
              ) !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-star:hover,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-star.active {
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 40%,
                transparent
              ) !important;
            border-color:
              color-mix(
                in srgb,
                var(--trade-accent) 72%,
                #ffffff
              ) !important;
            color:
              color-mix(
                in srgb,
                var(--trade-accent) 78%,
                #17343a
              ) !important;
          }

          /* Status uses a stronger shade from the same banner color */
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .status-pill {
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 34%,
                transparent
              ) !important;
            border:
              1px solid
              color-mix(
                in srgb,
                var(--trade-accent) 66%,
                #ffffff
              ) !important;
            color:
              color-mix(
                in srgb,
                var(--trade-accent) 54%,
                #17343a
              ) !important;
            box-shadow:
              inset 0 0 12px
              color-mix(
                in srgb,
                var(--trade-accent) 14%,
                transparent
              ) !important;
          }

          /* Let the type row visually continue the banner identity */
          .gt-shell.gt-theme-light
          .trading-page
          .trade-type-row {
            background:
              linear-gradient(
                180deg,
                color-mix(
                  in srgb,
                  var(--trade-accent) 9%,
                  #ffffff
                ),
                #ffffff
              ) !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-type-row::before {
            background: var(--trade-accent) !important;
            box-shadow:
              0 0 10px var(--trade-accent-soft) !important;
          }


          /* ===== HARD RESET FOR BANNER ITEMS =====
             This deliberately cancels any broad AppShell/light-theme styles
             that may be painting white backgrounds on these elements. */

          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-name,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-symbol,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-company {
            all: unset !important;
            display: block !important;
            box-sizing: border-box !important;
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            outline: 0 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-name {
            min-width: 0 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-symbol {
            color:
              color-mix(
                in srgb,
                var(--trade-accent) 58%,
                #17343a
              ) !important;
            font-family: inherit !important;
            font-size: 28px !important;
            font-weight: 1000 !important;
            line-height: 1.05 !important;
            direction: ltr !important;
            text-shadow: none !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-banner-company {
            margin-top: 4px !important;
            color:
              color-mix(
                in srgb,
                var(--trade-accent) 40%,
                #24474d
              ) !important;
            font-family: inherit !important;
            font-size: 14px !important;
            font-weight: 900 !important;
            line-height: 1.45 !important;
            overflow: hidden !important;
            text-overflow: ellipsis !important;
            white-space: nowrap !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          button.trade-banner-star,
          .gt-shell.gt-theme-light
          .trading-page
          button.trade-banner-star:hover,
          .gt-shell.gt-theme-light
          .trading-page
          button.trade-banner-star:focus,
          .gt-shell.gt-theme-light
          .trading-page
          button.trade-banner-star:active,
          .gt-shell.gt-theme-light
          .trading-page
          button.trade-banner-star.active {
            all: unset !important;
            box-sizing: border-box !important;
            width: 36px !important;
            height: 36px !important;
            min-width: 36px !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            cursor: pointer !important;
            font-family: inherit !important;
            font-size: 24px !important;
            font-weight: 900 !important;
            line-height: 1 !important;
            border-radius: 10px !important;
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 30%,
                transparent
              ) !important;
            background-color: transparent !important;
            border:
              1px solid
              color-mix(
                in srgb,
                var(--trade-accent) 62%,
                #ffffff
              ) !important;
            color:
              color-mix(
                in srgb,
                var(--trade-accent) 65%,
                #17343a
              ) !important;
            box-shadow:
              inset 0 0 12px
              color-mix(
                in srgb,
                var(--trade-accent) 16%,
                transparent
              ) !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          button.trade-banner-star:hover,
          .gt-shell.gt-theme-light
          .trading-page
          button.trade-banner-star.active {
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 42%,
                transparent
              ) !important;
            color:
              color-mix(
                in srgb,
                var(--trade-accent) 78%,
                #17343a
              ) !important;
            transform: scale(1.06) !important;
          }


          /* ===== BANNER STYLE BORROWED FROM ADMIN PAGE IDEA =====
             Name/company/star use the SAME accent family as the banner.
             Status pill stays as-is. */

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-title-wrap {
            background: transparent !important;
            border: 0 !important;
            box-shadow: none !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-banner-name {
            min-width: 0 !important;
            padding: 6px 9px !important;
            border-radius: 10px !important;
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 22%,
                transparent
              ) !important;
            border:
              1px solid
              color-mix(
                in srgb,
                var(--trade-accent) 46%,
                transparent
              ) !important;
            box-shadow:
              inset 0 0 14px
              color-mix(
                in srgb,
                var(--trade-accent) 10%,
                transparent
              ) !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-banner-symbol,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-banner-company {
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            border: 0 !important;
            box-shadow: none !important;
            padding: 0 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-banner-symbol {
            color:
              color-mix(
                in srgb,
                var(--trade-accent) 64%,
                #17343a
              ) !important;
            font-size: 28px !important;
            font-weight: 1000 !important;
            line-height: 1.05 !important;
            text-shadow: none !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-banner-company {
            margin-top: 3px !important;
            color:
              color-mix(
                in srgb,
                var(--trade-accent) 46%,
                #24474d
              ) !important;
            font-size: 14px !important;
            font-weight: 900 !important;
            line-height: 1.4 !important;
          }

          /* Favorite button follows admin-page behavior:
             translucent dark/accent control, never white. */
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          button.trade-banner-star,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          button.trade-banner-star:hover,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          button.trade-banner-star:focus,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          button.trade-banner-star:active,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          button.trade-banner-star.active {
            appearance: none !important;
            -webkit-appearance: none !important;
            width: 38px !important;
            height: 38px !important;
            min-width: 38px !important;
            padding: 0 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            border-radius: 10px !important;
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 30%,
                rgba(23,52,58,.10)
              ) !important;
            background-color:
              color-mix(
                in srgb,
                var(--trade-accent) 30%,
                rgba(23,52,58,.10)
              ) !important;
            background-image: none !important;
            border:
              1px solid
              color-mix(
                in srgb,
                var(--trade-accent) 62%,
                transparent
              ) !important;
            color:
              color-mix(
                in srgb,
                var(--trade-accent) 68%,
                #17343a
              ) !important;
            box-shadow:
              inset 0 0 14px
              color-mix(
                in srgb,
                var(--trade-accent) 14%,
                transparent
              ) !important;
            outline: 0 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          button.trade-banner-star:hover,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          button.trade-banner-star.active {
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 44%,
                rgba(23,52,58,.12)
              ) !important;
            color:
              color-mix(
                in srgb,
                var(--trade-accent) 82%,
                #17343a
              ) !important;
            transform: translateY(-1px) !important;
          }


          /* ===== FINAL: EXACT DARK-THEME BANNER LOGIC =====
             Keep symbol/company directly on the banner.
             Keep status pill as-is.
             Star uses accent tint, never white. */

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-banner-name {
            min-width: 0 !important;
            padding: 0 !important;
            margin: 0 !important;
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            outline: 0 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-banner-symbol,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-banner-company {
            padding: 0 !important;
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            outline: 0 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-banner-symbol {
            color: #17343a !important;
            text-shadow: none !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          .trade-banner-company {
            color: #294b50 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          button.trade-banner-star,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          button.trade-banner-star:hover,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          button.trade-banner-star:focus,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          button.trade-banner-star:active,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          button.trade-banner-star.active {
            appearance: none !important;
            -webkit-appearance: none !important;
            width: 38px !important;
            height: 38px !important;
            min-width: 38px !important;
            padding: 0 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            border-radius: 10px !important;

            background:
              color-mix(
                in srgb,
                var(--trade-accent) 34%,
                rgba(23,52,58,.10)
              ) !important;
            background-color: transparent !important;
            background-image: none !important;

            border:
              1px solid
              color-mix(
                in srgb,
                var(--trade-accent) 62%,
                rgba(23,52,58,.18)
              ) !important;

            color:
              color-mix(
                in srgb,
                var(--trade-accent) 70%,
                #17343a
              ) !important;

            box-shadow:
              inset 0 0 12px
              color-mix(
                in srgb,
                var(--trade-accent) 16%,
                transparent
              ) !important;

            outline: 0 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          button.trade-banner-star:hover,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-head
          button.trade-banner-star.active {
            background:
              color-mix(
                in srgb,
                var(--trade-accent) 48%,
                rgba(23,52,58,.12)
              ) !important;
            color:
              color-mix(
                in srgb,
                var(--trade-accent) 86%,
                #17343a
              ) !important;
          }


          /* ===== STRONGER STATUS PILLS IN LIGHT THEME ===== */
          .gt-shell.gt-theme-light
          .trading-page
          .status-pill {
            font-size: 15px !important;
            font-weight: 1000 !important;
            line-height: 1.4 !important;
            padding: 8px 12px !important;
            box-shadow:
              0 4px 10px rgba(23,52,58,.08) !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .status-pill.waiting {
            color: #5b4704 !important;
            background: rgba(214,176,45,.34) !important;
            border-color: rgba(176,137,18,.72) !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .status-pill.target1,
          .gt-shell.gt-theme-light
          .trading-page
          .status-pill.target2,
          .gt-shell.gt-theme-light
          .trading-page
          .status-pill.target3 {
            color: #594200 !important;
            background: rgba(202,166,50,.36) !important;
            border-color: rgba(171,129,10,.76) !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .status-pill.entered,
          .gt-shell.gt-theme-light
          .trading-page
          .status-pill.open {
            color: #1d603e !important;
            background: rgba(91,185,126,.26) !important;
            border-color: rgba(67,148,98,.62) !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .status-pill.stopped {
            color: #8f303b !important;
            background: rgba(219,111,123,.24) !important;
            border-color: rgba(184,70,83,.60) !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .status-pill.closed {
            color: #4f5960 !important;
            background: rgba(136,148,155,.22) !important;
            border-color: rgba(105,118,126,.48) !important;
          }

          @media (max-width: 1050px) {
            .trades-grid {
              grid-template-columns: 1fr;
            }
          }

          @media (max-width: 800px) {
            .trade-kpis {
              grid-template-columns:
                repeat(2, minmax(0,1fr));
            }
          }

          @media (max-width: 560px) {
            .trading-page {
              padding: 13px;
            }

            .trading-hero {
              padding: 20px 17px;
            }

            .trade-kpis,
            .trade-grid,
            .trade-media,
            .trade-result-grid {
              grid-template-columns: 1fr;
            }

            .chart-targets-grid,
            .contract-targets-grid,
            .trade-expectations-row {
              grid-template-columns: 1fr;
            }

            .trade-head,
            .trade-type-row {
              align-items: flex-start;
              flex-direction: column;
            }

            .trade-head-actions {
              width: 100%;
              justify-content: space-between;
            }

            .trade-title-wrap {
              width: 100%;
            }

            .trade-company {
              white-space: normal;
            }

            .trade-type-row::before {
              width: 34px;
              height: 4px;
            }
          }
          /* FINAL: dollar sign is brighter than field labels and stays before each value */
          .gt-shell .trading-page .trade-box .currency-dollar,
          .gt-shell .trading-page .trade-box strong .currency-dollar,
          .gt-shell.gt-theme-light .trading-page .trade-box .currency-dollar,
          .gt-shell.gt-theme-light .trading-page .trade-box strong .currency-dollar {
            color: #e1b72c !important;
            display: inline !important;
            width: auto !important;
            margin: 0 2px 0 0 !important;
            font-weight: 1000 !important;
            line-height: inherit !important;
            vertical-align: baseline !important;
          }

          .gt-shell .trading-page .currency-amount,
          .gt-shell .trading-page .currency-range,
          .gt-shell .trading-page .currency-separator {
            display: inline !important;
            width: auto !important;
            margin: 0 !important;
            line-height: inherit !important;
            unicode-bidi: isolate;
          }

          .gt-shell .trading-page .currency-amount {
            direction: ltr !important;
            white-space: nowrap;
            color: inherit !important;
            font-size: inherit !important;
            font-weight: inherit !important;
          }

          .gt-shell .trading-page .currency-range {
            direction: ltr !important;
            unicode-bidi: isolate;
            white-space: nowrap !important;
            display: inline !important;
          }

          .gt-shell .trading-page .currency-range-part {
            display: inline !important;
            width: auto !important;
            margin: 0 !important;
            white-space: nowrap !important;
            color: inherit !important;
            font-size: inherit !important;
            font-weight: inherit !important;
            line-height: inherit !important;
          }

          .gt-shell .trading-page .currency-separator {
            color: inherit !important;
            font-size: inherit !important;
            font-weight: inherit !important;
          }


          /* DESKTOP CARD COUNT — based on actual trading content width,
             not the monitor resolution or laptop inches.
             Under 1500px of usable trading area = 3 cards.
             1500px+ of usable trading area = 4 cards. */
          @container (min-width: 1500px) {
            .trades-grid {
              grid-template-columns:
                repeat(4, minmax(0, 1fr)) !important;
            }
          }


          /* =========================================================
             FINAL CARD LAYOUT FIX
             - Prevent symbol/logo overlap on narrow desktop cards
             - Keep header actions contained
             - Make risk / expiry pills smaller and fully contained
             ========================================================= */

          .gt-shell .trading-page .trade-head {
            min-width: 0;
          }

          .gt-shell .trading-page .trade-title-wrap {
            flex: 1 1 auto;
            min-width: 0;
            max-width: 100%;
            display: flex;
            align-items: center;
            gap: 16px;
            overflow: hidden;
          }

          .gt-shell .trading-page .trade-avatar {
            width: 34px;
            height: 34px;
            flex: 0 0 34px;
            border-radius: 10px;
          }

          .gt-shell .trading-page .trade-avatar img {
            width: 100%;
            height: 100%;
            object-fit: contain;
            padding: 3px;
            box-sizing: border-box;
          }

          .gt-shell .trading-page .trade-title-text {
            flex: 1 1 auto;
            min-width: 0;
            max-width: 100%;
            overflow: hidden;
            padding-inline: 4px;
          }

          .gt-shell .trading-page .trade-symbol {
            display: block;
            max-width: 100%;
            min-width: 0;
            font-size: 20px !important;
            line-height: 1.08 !important;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .gt-shell .trading-page .trade-company {
            display: block;
            max-width: 100%;
            min-width: 0;
            margin-top: 3px;
            font-size: 10.5px !important;
            line-height: 1.3 !important;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .gt-shell .trading-page .trade-head-actions {
            flex: 0 0 auto;
            min-width: 0;
            gap: 5px;
            margin-inline-start: 3px;
          }

          .gt-shell .trading-page .trade-head .status-pill {
            min-width: 88px;
            max-width: 96px;
            padding: 6px 7px;
            font-size: 10px !important;
            line-height: 1.25;
            white-space: nowrap;
          }

          .gt-shell .trading-page .trade-head .trade-favorite-button {
            width: 34px;
            height: 34px;
            flex: 0 0 34px;
            font-size: 19px;
          }

          .gt-shell .trading-page
          .trade-box:has(.risk-value),
          .gt-shell .trading-page
          .trade-box:has(.expiry-value) {
            min-width: 0;
            overflow: hidden;
          }

          .gt-shell .trading-page
          .trade-box strong.risk-value,
          .gt-shell .trading-page
          .trade-box strong.expiry-value,
          .gt-shell.gt-theme-light .trading-page
          .trade-box strong.risk-value,
          .gt-shell.gt-theme-light .trading-page
          .trade-box strong.expiry-value {
            width: 100%;
            max-width: 100%;
            min-width: 0;
            min-height: 30px;

            display: flex !important;
            align-items: center;
            justify-content: center !important;

            margin: 0;
            padding: 4px 5px !important;
            box-sizing: border-box;

            font-size: 10px !important;
            font-weight: 900 !important;
            line-height: 1.2 !important;
            text-align: center !important;

            white-space: normal !important;
            overflow-wrap: anywhere;
            word-break: normal;

            -webkit-text-size-adjust: 100%;
            text-size-adjust: 100%;
          }

          .gt-shell .trading-page
          .trade-box strong.risk-value,
          .gt-shell.gt-theme-light .trading-page
          .trade-box strong.risk-value {
            justify-content: center !important;
            text-align: center !important;
            direction: rtl;
            padding-right: 5px !important;
            padding-left: 5px !important;
          }

          .gt-shell .trading-page
          .trade-box strong.expiry-value,
          .gt-shell.gt-theme-light .trading-page
          .trade-box strong.expiry-value {
            justify-content: center !important;
            text-align: center !important;
            direction: rtl;
            white-space: nowrap !important;
            overflow-wrap: normal !important;
            word-break: keep-all !important;
            font-size: 10px !important;
          }

          .gt-shell .trading-page .trade-title-wrap .trade-avatar {
            position: relative;
            z-index: 1;
          }

          .gt-shell .trading-page .trade-title-wrap .trade-title-text {
            position: relative;
            z-index: 2;
          }

          /* Extra breathing room specifically for the 3-column desktop layout */
          @media
            (min-width: 1100px)
            and (max-width: 1499px)
            and (hover: hover)
            and (pointer: fine) {
            .gt-shell .trading-page {
              padding-left: 10px;
              padding-right: 10px;
            }

            .gt-shell .trading-page .trades-grid {
              gap: 10px;
            }

            .gt-shell .trading-page .trade-head {
              gap: 8px;
              padding: 12px 10px;
            }

            .gt-shell .trading-page .trade-title-wrap {
              gap: 16px;
            }

            .gt-shell .trading-page .trade-avatar {
              width: 32px;
              height: 32px;
              flex-basis: 32px;
            }

            .gt-shell .trading-page .trade-title-text {
              padding-inline: 5px;
            }

            .gt-shell .trading-page .trade-symbol {
              font-size: 18.5px !important;
              padding-inline-start: 2px;
            }

            .gt-shell .trading-page .trade-company {
              font-size: 10px !important;
            }

            .gt-shell .trading-page .trade-head .status-pill {
              min-width: 78px;
              max-width: 86px;
              font-size: 9px !important;
            }

            .gt-shell .trading-page .trade-head .trade-favorite-button {
              width: 31px;
              height: 31px;
              flex-basis: 31px;
              font-size: 17px;
            }

            .gt-shell .trading-page
            .trade-box strong.risk-value {
              font-size: 9.5px !important;
              line-height: 1.18 !important;
              padding: 4px 4px !important;
            }

            .gt-shell .trading-page
            .trade-box strong.expiry-value {
              font-size: 9px !important;
              line-height: 1.15 !important;
              padding: 4px 3px !important;
              white-space: nowrap !important;
            }
          }




          /* =========================================================
             TABLET / IPAD CARD COUNT
             - Keep exactly 2 complete trade cards on iPad-sized screens
             - Prevent iPad Pro from switching to 3 clipped cards
             ========================================================= */
          @media
            (min-width: 900px)
            and (max-width: 1366px) {
            .gt-shell .trading-page .trades-grid {
              grid-template-columns:
                repeat(2, minmax(0, 1fr)) !important;
              gap: 12px !important;
            }
          }


          /* =========================================================
             FINAL HEADER REFINEMENT
             - compact equal-height card header
             - favorite star fixed in the exact center of the header
             - achievement pills moved farther left
             - long cylindrical pills, no text overflow
             - achievement number larger than the label text
             ========================================================= */

          @media (min-width: 900px) {
            .gt-shell .trading-page .trade-head {
              position: relative !important;
              height: 94px !important;
              min-height: 94px !important;
              max-height: 94px !important;
              padding: 8px 14px !important;
              box-sizing: border-box !important;
              overflow: visible !important;
            }

            .gt-shell .trading-page .trade-head-actions {
              position: static !important;
              flex: 0 0 220px !important;
              width: 220px !important;
              min-width: 220px !important;
              max-width: 220px !important;
              margin: 0 !important;
              display: flex !important;
              align-items: flex-start !important;
              justify-content: flex-start !important;
            }

            .gt-shell .trading-page .trade-head-status-stack {
              display: flex !important;
              flex-direction: column !important;
              align-items: flex-start !important;
              justify-content: flex-start !important;
              gap: 5px !important;
              transform: translateX(-18px) !important;
              width: 202px !important;
              min-width: 202px !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-chart,
            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-contract {
              display: inline-flex !important;
              align-items: center !important;
              justify-content: center !important;
              gap: 5px !important;

              width: 202px !important;
              min-width: 202px !important;
              max-width: 202px !important;
              height: 34px !important;
              min-height: 34px !important;

              margin: 0 !important;
              padding: 5px 13px !important;
              box-sizing: border-box !important;

              border-radius: 999px !important;
              white-space: nowrap !important;
              overflow: hidden !important;
              text-overflow: clip !important;

              font-size: 12.5px !important;
              font-weight: 1000 !important;
              line-height: 1 !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-text {
              display: inline !important;
              width: auto !important;
              margin: 0 !important;
              padding: 0 !important;
              font-size: 12.5px !important;
              font-weight: 1000 !important;
              line-height: 1 !important;
              white-space: nowrap !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-number {
              display: inline-flex !important;
              align-items: center !important;
              justify-content: center !important;
              margin: 0 !important;
              padding: 0 !important;
              min-width: 16px !important;

              font-size: 17px !important;
              font-weight: 1000 !important;
              line-height: 1 !important;
              color: inherit !important;
            }

            /* Favorite: fixed in the exact middle of every card header.
               It no longer consumes another row or increases header height. */
            .gt-shell .trading-page .trade-favorite-form {
              position: absolute !important;
              top: 50% !important;
              left: 50% !important;
              transform: translate(-50%, -50%) !important;
              width: 42px !important;
              height: 42px !important;
              margin: 0 !important;
              z-index: 6 !important;
            }

            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:hover,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:focus,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:active,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star.active {
              width: 42px !important;
              height: 42px !important;
              min-width: 42px !important;
              min-height: 42px !important;
              padding: 0 !important;
              margin: 0 !important;
              font-size: 27px !important;
              line-height: 1 !important;
              transform: none !important;
            }
          }



          /* =========================================================
             HEADER GRID FINAL FIX
             Left: status / achieved-target pills
             Center: favorite star (always fixed)
             Right: company name + logo
             ========================================================= */
          @media (min-width: 900px) {
            .gt-shell .trading-page .trade-head {
              display: grid !important;
              grid-template-columns:
                minmax(0, 1fr)
                46px
                minmax(0, 1fr) !important;
              grid-template-rows: 1fr !important;
              align-items: center !important;
              column-gap: 10px !important;

              height: 90px !important;
              min-height: 90px !important;
              max-height: 90px !important;
              padding: 7px 14px !important;
            }

            /* Right side: company */
            .gt-shell .trading-page .trade-title-wrap {
              grid-column: 3 !important;
              grid-row: 1 !important;
              justify-self: end !important;
              align-self: start !important;
              width: 100% !important;
              min-width: 0 !important;
              margin: 0 !important;
              transform: none !important;
            }

            /* Let children of actions participate directly in the header grid */
            .gt-shell .trading-page .trade-head-actions {
              display: contents !important;
            }

            /* Left side: chart + contract achievements */
            .gt-shell .trading-page .trade-head-status-stack {
              grid-column: 1 !important;
              grid-row: 1 !important;
              justify-self: start !important;
              align-self: center !important;

              display: flex !important;
              flex-direction: column !important;
              align-items: flex-start !important;
              justify-content: center !important;
              gap: 5px !important;

              width: 100% !important;
              min-width: 0 !important;
              max-width: 210px !important;
              margin: 0 !important;
              transform: none !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-chart,
            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-contract {
              width: 100% !important;
              min-width: 0 !important;
              max-width: 210px !important;
              height: 34px !important;
              min-height: 34px !important;

              display: inline-flex !important;
              align-items: center !important;
              justify-content: center !important;
              gap: 6px !important;

              padding: 5px 11px !important;
              margin: 0 !important;
              border-radius: 999px !important;
              box-sizing: border-box !important;

              white-space: nowrap !important;
              overflow: hidden !important;
              text-overflow: clip !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-text {
              display: inline !important;
              width: auto !important;
              min-width: 0 !important;
              margin: 0 !important;
              padding: 0 !important;

              font-size: 12.5px !important;
              font-weight: 1000 !important;
              line-height: 1 !important;
              white-space: nowrap !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-number {
              display: inline-flex !important;
              align-items: center !important;
              justify-content: center !important;
              flex: 0 0 auto !important;

              min-width: 18px !important;
              margin: 0 !important;
              padding: 0 !important;

              font-size: 18px !important;
              font-weight: 1000 !important;
              line-height: 1 !important;
              color: inherit !important;
            }

            /* Ordinary status (تم الدخول / مراقبة...) remains in the same left zone */
            .gt-shell .trading-page
            .trade-head-actions
            > .status-pill {
              grid-column: 1 !important;
              grid-row: 1 !important;
              justify-self: start !important;
              align-self: start !important;
              margin: 0 !important;
            }

            /* Exact middle, always. No absolute overlap with pills. */
            .gt-shell .trading-page .trade-favorite-form {
              position: static !important;
              grid-column: 2 !important;
              grid-row: 1 !important;
              justify-self: center !important;
              align-self: center !important;

              width: 42px !important;
              height: 42px !important;
              margin: 0 !important;
              transform: none !important;
              z-index: 5 !important;
            }

            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:hover,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:focus,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:active,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star.active {
              width: 42px !important;
              height: 42px !important;
              min-width: 42px !important;
              min-height: 42px !important;
              padding: 0 !important;
              margin: 0 !important;
              font-size: 28px !important;
              line-height: 1 !important;
              transform: none !important;
            }
          }



          /* =========================================================
             HEADER VISUAL CORRECTION
             Keep the physical layout stable regardless of RTL:
             LEFT  = status / achieved targets
             CENTER = favorite star
             RIGHT = company + logo
             ========================================================= */
          @media (min-width: 900px) {
            .gt-shell .trading-page .trade-head {
              direction: ltr !important;

              display: grid !important;
              grid-template-columns:
                190px
                46px
                minmax(0, 1fr) !important;

              align-items: center !important;
              column-gap: 12px !important;

              height: 92px !important;
              min-height: 92px !important;
              max-height: 92px !important;

              padding: 8px 14px !important;
              box-sizing: border-box !important;
            }

            /* LEFT: achieved targets / normal status */
            .gt-shell .trading-page .trade-head-status-stack {
              direction: rtl !important;

              grid-column: 1 !important;
              grid-row: 1 !important;

              justify-self: start !important;
              align-self: center !important;

              width: 190px !important;
              min-width: 190px !important;
              max-width: 190px !important;

              display: flex !important;
              flex-direction: column !important;
              align-items: stretch !important;
              justify-content: center !important;

              gap: 5px !important;
              margin: 0 !important;
              transform: none !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-chart,
            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-contract {
              width: 190px !important;
              min-width: 190px !important;
              max-width: 190px !important;

              height: 33px !important;
              min-height: 33px !important;

              display: inline-flex !important;
              align-items: center !important;
              justify-content: center !important;
              gap: 6px !important;

              margin: 0 !important;
              padding: 5px 12px !important;
              border-radius: 999px !important;
              box-sizing: border-box !important;

              white-space: nowrap !important;
              overflow: hidden !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-text {
              display: inline !important;
              width: auto !important;
              margin: 0 !important;
              padding: 0 !important;

              font-size: 12.5px !important;
              font-weight: 1000 !important;
              line-height: 1 !important;
              white-space: nowrap !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-number {
              display: inline-flex !important;
              align-items: center !important;
              justify-content: center !important;

              min-width: 18px !important;
              margin: 0 !important;
              padding: 0 !important;

              font-size: 18px !important;
              font-weight: 1000 !important;
              line-height: 1 !important;
              color: inherit !important;
            }

            /* CENTER: favorite star */
            .gt-shell .trading-page .trade-favorite-form {
              direction: rtl !important;

              position: static !important;
              grid-column: 2 !important;
              grid-row: 1 !important;

              justify-self: center !important;
              align-self: center !important;

              width: 42px !important;
              height: 42px !important;

              margin: 0 !important;
              transform: none !important;
              z-index: 5 !important;
            }

            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:hover,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:focus,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:active,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star.active {
              width: 42px !important;
              height: 42px !important;
              min-width: 42px !important;
              min-height: 42px !important;

              padding: 0 !important;
              margin: 0 !important;

              font-size: 28px !important;
              line-height: 1 !important;
              transform: none !important;
            }

            /* RIGHT: company name + logo */
            .gt-shell .trading-page .trade-title-wrap {
              direction: rtl !important;

              grid-column: 3 !important;
              grid-row: 1 !important;

              justify-self: stretch !important;
              align-self: center !important;

              width: 100% !important;
              min-width: 0 !important;

              margin: 0 !important;
              transform: none !important;
            }

            .gt-shell .trading-page .trade-title-text {
              direction: rtl !important;
              text-align: right !important;
            }

            /* Normal status such as تم الدخول also stays on the LEFT */
            .gt-shell .trading-page
            .trade-head-actions
            > .status-pill {
              direction: rtl !important;

              grid-column: 1 !important;
              grid-row: 1 !important;

              justify-self: center !important;
              align-self: start !important;

              margin: 0 !important;
            }
          }



          /* =========================================================
             HEADER SPACE TUNING
             - target pills hug the text (no wasted side padding)
             - company/logo get more room
             - favorite star is truly centered in the whole header
             ========================================================= */
          @media (min-width: 900px) {
            .gt-shell .trading-page .trade-head {
              position: relative !important;
              display: block !important;

              height: 90px !important;
              min-height: 90px !important;
              max-height: 90px !important;

              padding: 8px 14px !important;
              box-sizing: border-box !important;
              overflow: visible !important;
            }

            /* RIGHT: company + logo — larger protected area */
            .gt-shell .trading-page .trade-title-wrap {
              position: absolute !important;
              right: 14px !important;
              top: 10px !important;

              width: auto !important;
              max-width: calc(50% - 34px) !important;
              min-width: 0 !important;

              display: flex !important;
              align-items: center !important;
              justify-content: flex-start !important;
              gap: 8px !important;

              margin: 0 !important;
              transform: none !important;
              direction: rtl !important;
              z-index: 3 !important;
            }

            .gt-shell .trading-page .trade-title-text {
              min-width: 0 !important;
              max-width: 100% !important;
              direction: rtl !important;
              text-align: right !important;
            }

            .gt-shell .trading-page .trade-symbol,
            .gt-shell .trading-page .trade-company {
              max-width: 100% !important;
            }

            .gt-shell .trading-page .trade-avatar {
              flex: 0 0 42px !important;
              width: 42px !important;
              height: 42px !important;
              transform: none !important;
            }

            /* Make children independently positionable */
            .gt-shell .trading-page .trade-head-actions {
              display: contents !important;
            }

            /* LEFT: achieved targets — width only as much as the text needs */
            .gt-shell .trading-page .trade-head-status-stack {
              position: absolute !important;
              left: 14px !important;
              top: 50% !important;
              transform: translateY(-50%) !important;

              width: auto !important;
              min-width: 0 !important;
              max-width: calc(50% - 38px) !important;

              display: flex !important;
              flex-direction: column !important;
              align-items: flex-start !important;
              justify-content: center !important;
              gap: 5px !important;

              margin: 0 !important;
              direction: rtl !important;
              z-index: 3 !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-chart,
            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-contract {
              width: fit-content !important;
              min-width: 0 !important;
              max-width: 100% !important;

              height: 33px !important;
              min-height: 33px !important;

              display: inline-flex !important;
              align-items: center !important;
              justify-content: center !important;
              gap: 5px !important;

              margin: 0 !important;
              padding: 5px 9px !important;
              border-radius: 999px !important;
              box-sizing: border-box !important;

              white-space: nowrap !important;
              overflow: hidden !important;
              text-overflow: clip !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-text {
              display: inline !important;
              width: auto !important;
              margin: 0 !important;
              padding: 0 !important;

              font-size: 12.5px !important;
              font-weight: 1000 !important;
              line-height: 1 !important;
              white-space: nowrap !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-number {
              display: inline-flex !important;
              align-items: center !important;
              justify-content: center !important;

              min-width: 16px !important;
              margin: 0 !important;
              padding: 0 !important;

              font-size: 18px !important;
              font-weight: 1000 !important;
              line-height: 1 !important;
              color: inherit !important;
            }

            /* Normal status pill also stays compact on the far left */
            .gt-shell .trading-page
            .trade-head-actions
            > .status-pill {
              position: absolute !important;
              left: 14px !important;
              top: 10px !important;

              width: fit-content !important;
              min-width: 110px !important;

              margin: 0 !important;
              z-index: 3 !important;
            }

            /* TRUE CENTER: favorite star is centered against the whole header,
               not against one of the columns */
            .gt-shell .trading-page .trade-favorite-form {
              position: absolute !important;
              left: 50% !important;
              top: 50% !important;
              transform: translate(-50%, -50%) !important;

              width: 42px !important;
              height: 42px !important;

              margin: 0 !important;
              z-index: 6 !important;
            }

            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:hover,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:focus,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:active,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star.active {
              width: 42px !important;
              height: 42px !important;
              min-width: 42px !important;
              min-height: 42px !important;

              padding: 0 !important;
              margin: 0 !important;

              font-size: 28px !important;
              line-height: 1 !important;
              transform: none !important;
            }
          }



          /* =========================================================
             EQUAL TARGET PILL SIZE
             Chart + contract achievement pills always same dimensions
             ========================================================= */
          @media (min-width: 900px) {
            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-chart,
            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-contract {
              width: 198px !important;
              min-width: 198px !important;
              max-width: 198px !important;

              height: 33px !important;
              min-height: 33px !important;
              max-height: 33px !important;

              padding: 5px 9px !important;
              box-sizing: border-box !important;
            }
          }



          /* =========================================================
             FULL CAPSULE FIX
             Both achievement pills are fully rounded on BOTH sides.
             Keep equal size and pull them away from the card edge.
             ========================================================= */
          @media (min-width: 900px) {
            .gt-shell .trading-page .trade-head-status-stack {
              left: 20px !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-chart,
            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-contract {
              width: 190px !important;
              min-width: 190px !important;
              max-width: 190px !important;

              height: 33px !important;
              min-height: 33px !important;
              max-height: 33px !important;

              margin: 0 !important;
              padding: 5px 9px !important;

              border-radius: 999px !important;
              overflow: hidden !important;
              box-sizing: border-box !important;
            }
          }



          /* =========================================================
             TRAINEE HEADER — MATCH TRAINER PAGE
             Same visual distribution as the trainer card:
             [targets stack] [favorite] ........ [company + logo]
             ========================================================= */
          @media (min-width: 900px) {
            .gt-shell .trading-page .trade-head {
              position: relative !important;
              direction: rtl !important;

              display: flex !important;
              align-items: center !important;
              justify-content: space-between !important;
              gap: 12px !important;

              height: auto !important;
              min-height: 100px !important;
              max-height: none !important;

              padding: 12px 16px !important;
              box-sizing: border-box !important;
              overflow: visible !important;
            }

            /* Company + logo — right side, same as trainer */
            .gt-shell .trading-page .trade-title-wrap {
              position: static !important;
              direction: rtl !important;

              flex: 1 1 auto !important;
              width: auto !important;
              min-width: 0 !important;
              max-width: none !important;

              display: flex !important;
              align-items: center !important;
              justify-content: flex-start !important;
              gap: 10px !important;

              margin: 0 !important;
              transform: none !important;
              z-index: auto !important;
            }

            .gt-shell .trading-page .trade-banner-name {
              min-width: 0 !important;
              text-align: right !important;
              direction: rtl !important;
            }

            .gt-shell .trading-page .trade-avatar {
              position: static !important;
              flex: 0 0 44px !important;
              width: 44px !important;
              height: 44px !important;
              margin: 0 !important;
              transform: none !important;
            }

            /* Left action group — targets stack + favorite,
               exactly like trainer page */
            .gt-shell .trading-page .trade-head-actions {
              position: static !important;
              direction: rtl !important;

              display: flex !important;
              flex-direction: row !important;
              align-items: center !important;
              justify-content: flex-start !important;
              gap: 10px !important;

              flex: 0 0 auto !important;
              width: auto !important;
              min-width: 0 !important;
              max-width: none !important;

              margin: 0 !important;
              transform: none !important;
            }

            /* Favorite button between company and target pills */
            .gt-shell .trading-page .trade-favorite-form {
              position: static !important;
              transform: none !important;

              flex: 0 0 42px !important;
              width: 42px !important;
              height: 42px !important;

              margin: 0 !important;
              align-self: center !important;
              z-index: auto !important;
            }

            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:hover,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:focus,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:active,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star.active {
              width: 42px !important;
              height: 42px !important;
              min-width: 42px !important;
              min-height: 42px !important;

              display: inline-flex !important;
              align-items: center !important;
              justify-content: center !important;

              padding: 0 !important;
              margin: 0 !important;

              border-radius: 10px !important;
              font-size: 25px !important;
              line-height: 1 !important;
              transform: none !important;
            }

            /* Achievement pills — stacked at the far left */
            .gt-shell .trading-page .trade-head-status-stack {
              position: static !important;
              transform: none !important;
              direction: rtl !important;

              display: flex !important;
              flex-direction: column !important;
              align-items: stretch !important;
              justify-content: center !important;
              gap: 5px !important;

              flex: 0 0 auto !important;
              width: 190px !important;
              min-width: 190px !important;
              max-width: 190px !important;

              margin: 0 !important;
              z-index: auto !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-chart,
            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-contract {
              position: static !important;

              width: 190px !important;
              min-width: 190px !important;
              max-width: 190px !important;

              height: 33px !important;
              min-height: 33px !important;
              max-height: 33px !important;

              display: inline-flex !important;
              align-items: center !important;
              justify-content: center !important;
              gap: 5px !important;

              margin: 0 !important;
              padding: 5px 10px !important;
              box-sizing: border-box !important;

              border-radius: 999px !important;
              white-space: nowrap !important;
              overflow: hidden !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-text {
              display: inline !important;
              width: auto !important;
              margin: 0 !important;
              padding: 0 !important;

              font-size: 12.5px !important;
              font-weight: 1000 !important;
              line-height: 1 !important;
              white-space: nowrap !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-number {
              display: inline-flex !important;
              align-items: center !important;
              justify-content: center !important;

              min-width: 17px !important;
              margin: 0 !important;
              padding: 0 !important;

              font-size: 17px !important;
              font-weight: 1000 !important;
              line-height: 1 !important;
              color: inherit !important;
            }

            /* Ordinary status such as تم الدخول uses the same trainer position */
            .gt-shell .trading-page
            .trade-head-actions
            > .status-pill {
              position: static !important;
              width: auto !important;
              min-width: 118px !important;
              margin: 0 !important;
              align-self: center !important;
            }
          }



          /* =========================================================
             TRAINER-LIKE HEADER — SPACE BALANCE
             Give company/logo more room while keeping trainer layout:
             targets left, favorite between, company/logo right.
             ========================================================= */
          @media (min-width: 900px) {
            .gt-shell .trading-page .trade-head {
              gap: 9px !important;
              min-height: 96px !important;
              padding: 10px 16px !important;
              box-sizing: border-box !important;
            }

            .gt-shell .trading-page .trade-head-actions {
              gap: 8px !important;
              flex: 0 0 auto !important;
              width: auto !important;
              min-width: 0 !important;
            }

            /* Slightly shorter pills = more room for AAPL / GOOGL / TSLA */
            .gt-shell .trading-page .trade-head-status-stack {
              width: 172px !important;
              min-width: 172px !important;
              max-width: 172px !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-chart,
            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-contract {
              width: 172px !important;
              min-width: 172px !important;
              max-width: 172px !important;

              height: 33px !important;
              min-height: 33px !important;
              max-height: 33px !important;

              padding: 5px 7px !important;
              border-radius: 999px !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-text {
              font-size: 12px !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-number {
              font-size: 17px !important;
              min-width: 16px !important;
            }

            /* Favorite stays between targets and company, but consumes less width */
            .gt-shell .trading-page .trade-favorite-form {
              flex: 0 0 40px !important;
              width: 40px !important;
              height: 40px !important;
            }

            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:hover,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:focus,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:active,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star.active {
              width: 40px !important;
              height: 40px !important;
              min-width: 40px !important;
              min-height: 40px !important;
              font-size: 24px !important;
            }

            /* Protect the company name from the logo */
            .gt-shell .trading-page .trade-title-wrap {
              flex: 1 1 0 !important;
              min-width: 150px !important;
              overflow: visible !important;
              gap: 8px !important;
            }

            .gt-shell .trading-page .trade-title-text {
              min-width: 0 !important;
              flex: 1 1 auto !important;
              overflow: hidden !important;
            }

            .gt-shell .trading-page .trade-symbol {
              white-space: nowrap !important;
              overflow: visible !important;
              text-overflow: clip !important;
            }

            .gt-shell .trading-page .trade-avatar {
              flex: 0 0 42px !important;
              width: 42px !important;
              height: 42px !important;
            }
          }



          /* =========================================================
             TARGET PILLS — SMALLER + MORE LEFT BREATHING ROOM
             - slightly shorter cylinders
             - less inner horizontal padding
             - small gap from the card's left edge
             ========================================================= */
          @media (min-width: 900px) {
            .gt-shell .trading-page .trade-head-status-stack {
              width: 160px !important;
              min-width: 160px !important;
              max-width: 160px !important;

              margin-left: 8px !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-chart,
            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-contract {
              width: 160px !important;
              min-width: 160px !important;
              max-width: 160px !important;

              height: 32px !important;
              min-height: 32px !important;
              max-height: 32px !important;

              padding: 5px 5px !important;
              border-radius: 999px !important;
              box-sizing: border-box !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-text {
              font-size: 11.8px !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-number {
              font-size: 16.5px !important;
              min-width: 15px !important;
            }
          }



          /* =========================================================
             MOBILE TRADE HEADER — CLEAR TARGET ACHIEVEMENTS
             ========================================================= */
          @media (max-width: 760px) {
            .gt-shell .trading-page .trade-head {
              display: grid !important;
              grid-template-columns: minmax(0, 1fr) 48px !important;
              grid-template-rows: auto auto !important;
              column-gap: 10px !important;
              row-gap: 12px !important;

              min-height: 0 !important;
              height: auto !important;
              max-height: none !important;

              padding: 14px !important;
              box-sizing: border-box !important;
              align-items: center !important;
              direction: rtl !important;
              overflow: visible !important;
            }

            .gt-shell .trading-page .trade-title-wrap {
              grid-column: 1 !important;
              grid-row: 1 !important;
              width: 100% !important;
              min-width: 0 !important;
              max-width: none !important;

              display: flex !important;
              align-items: center !important;
              justify-content: flex-start !important;
              gap: 9px !important;

              margin: 0 !important;
              transform: none !important;
              direction: rtl !important;
            }

            .gt-shell .trading-page .trade-banner-name {
              min-width: 0 !important;
              flex: 1 1 auto !important;
              text-align: right !important;
              direction: rtl !important;
            }

            .gt-shell .trading-page .trade-banner-symbol {
              font-size: 27px !important;
              line-height: 1.1 !important;
              white-space: nowrap !important;
              overflow: hidden !important;
              text-overflow: ellipsis !important;
            }

            .gt-shell .trading-page .trade-banner-company {
              margin-top: 4px !important;
              font-size: 13px !important;
              line-height: 1.35 !important;
              white-space: nowrap !important;
              overflow: hidden !important;
              text-overflow: ellipsis !important;
            }

            .gt-shell .trading-page .trade-avatar {
              width: 42px !important;
              height: 42px !important;
              min-width: 42px !important;
              flex: 0 0 42px !important;
              margin: 0 !important;
              transform: none !important;
            }

            .gt-shell .trading-page .trade-head-actions {
              display: contents !important;
            }

            .gt-shell .trading-page .trade-favorite-form {
              position: static !important;
              grid-column: 2 !important;
              grid-row: 1 !important;
              justify-self: end !important;
              align-self: center !important;

              width: 46px !important;
              height: 46px !important;
              margin: 0 !important;
              transform: none !important;
              z-index: auto !important;
            }

            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:hover,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:focus,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star:active,
            .gt-shell .trading-page
            .trade-head
            button.trade-banner-star.active {
              width: 46px !important;
              height: 46px !important;
              min-width: 46px !important;
              min-height: 46px !important;
              padding: 0 !important;
              margin: 0 !important;
              font-size: 28px !important;
              line-height: 1 !important;
              transform: none !important;
            }

            .gt-shell .trading-page .trade-head-status-stack {
              position: static !important;
              grid-column: 1 / -1 !important;
              grid-row: 2 !important;

              display: grid !important;
              grid-template-rows: 44px 44px !important;
              gap: 8px !important;

              width: 100% !important;
              min-width: 0 !important;
              max-width: none !important;
              min-height: 96px !important;

              margin: 0 !important;
              transform: none !important;
              direction: rtl !important;
              align-items: stretch !important;
              justify-content: stretch !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-chart,
            .gt-shell .trading-page
            .trade-head-status-stack
            .status-pill.target-achievement-contract {
              width: 100% !important;
              min-width: 0 !important;
              max-width: none !important;

              height: 44px !important;
              min-height: 44px !important;
              max-height: 44px !important;

              display: flex !important;
              align-items: center !important;
              justify-content: center !important;
              gap: 8px !important;

              margin: 0 !important;
              padding: 7px 14px !important;
              box-sizing: border-box !important;
              border-radius: 13px !important;

              white-space: nowrap !important;
              overflow: visible !important;
              text-overflow: clip !important;

              font-size: 15px !important;
              line-height: 1 !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-text {
              display: inline !important;
              width: auto !important;
              min-width: 0 !important;
              margin: 0 !important;
              padding: 0 !important;
              font-size: 15px !important;
              font-weight: 1000 !important;
              line-height: 1 !important;
              white-space: nowrap !important;
              overflow: visible !important;
            }

            .gt-shell .trading-page
            .trade-head-status-stack
            .target-achievement-number {
              display: inline-flex !important;
              align-items: center !important;
              justify-content: center !important;
              flex: 0 0 auto !important;
              min-width: 24px !important;
              margin: 0 !important;
              padding: 0 !important;
              font-size: 21px !important;
              font-weight: 1000 !important;
              line-height: 1 !important;
              color: inherit !important;
            }

            .gt-shell .trading-page
            .trade-head-status-placeholder {
              display: block !important;
              width: 100% !important;
              min-width: 0 !important;
              max-width: none !important;
              height: 44px !important;
              min-height: 44px !important;
              visibility: hidden !important;
              pointer-events: none !important;
            }

            .gt-shell .trading-page
            .trade-head-actions
            > .status-pill {
              position: static !important;
              grid-column: 1 / -1 !important;
              grid-row: 2 !important;
              justify-self: stretch !important;
              width: 100% !important;
              min-width: 0 !important;
              max-width: none !important;
              min-height: 44px !important;
              display: flex !important;
              align-items: center !important;
              justify-content: center !important;
              margin: 0 !important;
              padding: 8px 14px !important;
              box-sizing: border-box !important;
              border-radius: 13px !important;
              font-size: 14px !important;
              line-height: 1.2 !important;
            }
          }



          /* =========================================================
             MOBILE TARGET GRIDS — TWO TARGETS PER ROW
             Chart:    1 | 2   /   3 | 4   /   5 | 6
             Contract: 1 | 2   /   3 | 4   /   5 | 6
             Desktop is unchanged.
             ========================================================= */
          @media (max-width: 760px) {
            .gt-shell .trading-page .chart-targets-grid,
            .gt-shell .trading-page .contract-targets-grid {
              grid-template-columns:
                repeat(2, minmax(0, 1fr)) !important;
              gap: 8px !important;
            }

            .gt-shell .trading-page
            .chart-targets-grid
            .trade-box,
            .gt-shell .trading-page
            .contract-targets-grid
            .trade-box {
              min-width: 0 !important;
              padding: 10px 9px !important;
              box-sizing: border-box !important;
            }

            .gt-shell .trading-page
            .chart-targets-grid
            .trade-box span,
            .gt-shell .trading-page
            .contract-targets-grid
            .trade-box span {
              font-size: 11px !important;
              line-height: 1.35 !important;
            }

            .gt-shell .trading-page
            .chart-targets-grid
            .trade-box strong,
            .gt-shell .trading-page
            .contract-targets-grid
            .trade-box strong {
              font-size: 14px !important;
              line-height: 1.35 !important;
              overflow-wrap: anywhere !important;
            }
          }



          /* =========================================================
             MOBILE RISK LAYOUT
             Row 1: stop loss | expected profit
             Row 2: expected success rate (full width)
             Desktop is unchanged.
             ========================================================= */
          @media (max-width: 760px) {
            .gt-shell .trading-page .trade-expectations-row {
              grid-template-columns:
                repeat(2, minmax(0, 1fr)) !important;
              gap: 8px !important;
            }

            .gt-shell .trading-page
            .trade-expectations-row
            > .trade-box:nth-child(1) {
              grid-column: 1 !important;
              grid-row: 1 !important;
            }

            .gt-shell .trading-page
            .trade-expectations-row
            > .trade-box:nth-child(3) {
              grid-column: 2 !important;
              grid-row: 1 !important;
            }

            .gt-shell .trading-page
            .trade-expectations-row
            > .trade-box:nth-child(2) {
              grid-column: 1 / -1 !important;
              grid-row: 2 !important;
            }

            .gt-shell .trading-page
            .trade-expectations-row
            > .trade-box {
              min-width: 0 !important;
              box-sizing: border-box !important;
            }
          }



          /* =========================================================
             MOBILE MAIN TRADE DETAILS — TWO ITEMS PER ROW
             Entry / entry zone
             Strike / expiry
             Risk / days remaining
             Section headers stay full width
             ========================================================= */
          @media (max-width: 560px) {
            .gt-shell .trading-page .trade-grid {
              grid-template-columns:
                repeat(2, minmax(0, 1fr)) !important;
              gap: 8px !important;
            }

            .gt-shell .trading-page
            .trade-grid
            > .trade-box {
              min-width: 0 !important;
              width: 100% !important;
              box-sizing: border-box !important;
            }

            .gt-shell .trading-page
            .target-section-title,
            .gt-shell .trading-page
            .risk-section-title,
            .gt-shell .trading-page
            .chart-targets-grid,
            .gt-shell .trading-page
            .contract-targets-grid,
            .gt-shell .trading-page
            .trade-expectations-row,
            .gt-shell .trading-page
            .trade-media,
            .gt-shell .trading-page
            .trade-result-grid {
              grid-column: 1 / -1 !important;
            }

            .gt-shell .trading-page
            .trade-grid
            > .trade-box span {
              font-size: 11px !important;
              line-height: 1.35 !important;
            }

            .gt-shell .trading-page
            .trade-grid
            > .trade-box strong {
              font-size: 14px !important;
              line-height: 1.35 !important;
              overflow-wrap: anywhere !important;
            }

            .gt-shell .trading-page
            .trade-grid
            > .trade-box
            .risk-value,
            .gt-shell .trading-page
            .trade-grid
            > .trade-box
            .expiry-value {
              width: 100% !important;
              min-width: 0 !important;
              font-size: 11px !important;
              padding-inline: 6px !important;
              white-space: normal !important;
            }
          }

        `}</style>

        <div className="trading-hero">
          <h1>{sectionIcon} {sectionTitle}</h1>
          <p>
            الصفقات المنشورة على المنصة مع
            تفاصيل الدخول والأهداف ووقف الخسارة
            وحالة الصفقة وصور الشارت والعقد.
          </p>
        </div>

        <div className="trade-kpis">
          <div className="trade-kpi total">
            <span>إجمالي الصفقات</span>
            <strong>{baseTrades.length}</strong>
          </div>

          <div className="trade-kpi active">
            <span>صفقات نشطة</span>
            <strong>{activeCount}</strong>
          </div>

          <div className="trade-kpi targets">
            <span>حققت أهدافًا</span>
            <strong>{targetCount}</strong>
          </div>

          <div className="trade-kpi closed">
            <span>صفقات مغلقة · {closedStats.closed}</span>
            <StatSplit
              stock={closedStats.won}
              option={closedStats.lost}
              labels={["✅ ناجحة", "❌ خاسرة"]}
              colors={["#69e58c", "#ff6f7b"]}
            />
          </div>

          <div className="trade-kpi success">
            <span>نسبة النجاح</span>
            <strong>{closedStats.successRate}%</strong>
            <small className="trade-kpi-note">
              {closedStats.won} ناجحة من {closedStats.closed} مغلقة
            </small>
          </div>
        </div>

        <p className="gt-win-rule-note">ℹ️ {WIN_RULE_NOTE}</p>

        <nav
          className="trade-filter-bar"
          aria-label="تصفية الصفقات"
        >
          <Link
            href={`${basePath}?filter=all`}
            prefetch={true}
            className={`trade-filter-button ${
              tradeFilter === "all"
                ? "active"
                : ""
            }`}
          >
            📋 الكل
            <span className="trade-filter-count">
              {baseTrades.length}
            </span>
          </Link>

          <Link
            href={`${basePath}?filter=open`}
            prefetch={true}
            className={`trade-filter-button ${
              tradeFilter === "open"
                ? "active"
                : ""
            }`}
          >
            🟢 صفقات مفتوحة
            <span className="trade-filter-count">
              {openTrades.length}
            </span>
          </Link>

          <Link
            href={`${basePath}?filter=waiting`}
            prefetch={true}
            className={`trade-filter-button ${
              tradeFilter === "waiting"
                ? "active"
                : ""
            }`}
          >
            👀 تحت المراقبة
            <span className="trade-filter-count">
              {waitingTrades.length}
            </span>
          </Link>

          <Link
            href={`${basePath}?filter=closed`}
            prefetch={true}
            className={`trade-filter-button ${
              tradeFilter === "closed"
                ? "active"
                : ""
            }`}
          >
            ⚫ صفقات مغلقة
            <span className="trade-filter-count">
              {closedPeriod.totalClosed}
            </span>
          </Link>
        </nav>

        {tradeFilter === "closed" ? (
          <div
            className="closed-period-panel"
            aria-label="فترة الصفقات المغلقة"
          >
            <div className="closed-period-head">
              <strong>
                🗓️ الصفقات المغلقة:{" "}
                {closedPeriod.selectedLabel}
              </strong>
              <span>
                {closedPeriod.totalInPeriod} صفقة
                {closedPeriod.totalInPeriod >
                closedPeriod.ids.length
                  ? ` (يُعرض أحدث ${closedPeriod.ids.length})`
                  : ""}
              </span>
            </div>

            <div className="closed-period-group">
              <span className="closed-period-group-title">
                حسب الأسبوع
              </span>
              <div className="closed-period-list">
                {closedPeriod.relativeOptions.map(
                  (option) => (
                    <Link
                      key={option.key}
                      href={`${basePath}?filter=closed&period=${option.key}`}
                      prefetch={false}
                      className={`closed-period-option ${
                        closedPeriod.selectedKey ===
                        option.key
                          ? "is-current"
                          : ""
                      }`}
                    >
                      {option.label}
                      <span>{option.count}</span>
                    </Link>
                  )
                )}
              </div>
            </div>

            <div className="closed-period-group">
              <span className="closed-period-group-title">
                حسب الشهر
              </span>
              <div className="closed-period-list">
                {closedPeriod.monthOptions.map(
                  (option) => (
                    <Link
                      key={option.key}
                      href={`${basePath}?filter=closed&period=${option.key}`}
                      prefetch={false}
                      className={`closed-period-option ${
                        closedPeriod.selectedKey ===
                        option.key
                          ? "is-current"
                          : ""
                      }`}
                    >
                      {option.label}
                      <span>{option.count}</span>
                    </Link>
                  )
                )}
                <Link
                  href={`${basePath}?filter=closed&period=all`}
                  prefetch={false}
                  className={`closed-period-option ${
                    closedPeriod.selectedKey === "all"
                      ? "is-current"
                      : ""
                  }`}
                >
                  الكل
                  <span>{closedPeriod.totalClosed}</span>
                </Link>
              </div>
            </div>
          </div>
        ) : null}

        <div className="trades-container">
          <style>{COMPACT_CARDS_CSS}</style><style>{SCALP_CARD_CSS}</style>
          <CompactViewToggle count={filteredTrades.length} />
          <div
            className="trades-grid"
            data-compact={filteredTrades.length > 3 ? "1" : "0"}
          >
          {filteredTrades.length === 0 ? (
            <div className="empty-trades">
              <strong>
                {tradeFilter === "open"
                  ? "لا توجد صفقات مفتوحة حاليًا"
                  : tradeFilter === "waiting"
                    ? "لا توجد صفقات تحت المراقبة حاليًا"
                    : tradeFilter === "closed"
                      ? "لا توجد صفقات مغلقة في هذه الفترة"
                      : isStockSection
                        ? "لا توجد صفقات أسهم حاليًا"
                        : "لا توجد صفقات منشورة حاليًا"}
              </strong>
              {tradeFilter === "all"
                ? "عند نشر صفقة إلى الموقع من لوحة المدربة ستظهر هنا مباشرة."
                : tradeFilter === "closed"
                  ? "يمكنك اختيار أسبوع أو شهر آخر من الأعلى."
                  : "يمكنك اختيار «الكل» لعرض جميع الصفقات."}
            </div>
          ) : (
            filteredTrades.map((trade) => {
              const chartUrl =
                trade.chart_image_path
                  ? signedUrlMap.get(
                      trade.chart_image_path
                    )
                  : undefined;

              const contractUrl =
                trade.contract_image_path
                  ? signedUrlMap.get(
                      trade.contract_image_path
                    )
                  : undefined;

              const companyLogoUrl =
                trade.company_logo_path
                  ? signedUrlMap.get(
                      trade.company_logo_path
                    )
                  : undefined;

              const optionClass =
                trade.asset_type === "stock"
                  ? "stock"
                  : trade.option_type === "put"
                    ? "put"
                    : "call";

              const optionLabel =
                trade.asset_type === "stock"
                  ? "سهم"
                  : trade.option_type === "put"
                    ? "PUT"
                    : "CALL";

              const tradeUpdates =
                notesByTradeId.get(
                  String(trade.id)
                ) || [];

              const allSymbolAlerts =
                alertsBySymbol.get(
                  normalizeTradeSymbol(
                    trade.symbol
                  )
                ) || [];


              // تنبيهات الرمز تخص هذه الصفقة فقط: من وقت فتحها حتى إغلاقها،

              // حتى لا تظهر تنبيهات صفقات سابقة لنفس الشركة.

              const tradeStartTime =

                updateTimeValue(

                  trade.created_at || ""

                );


              const tradeEndTime =

                trade.closed_at

                  ? updateTimeValue(

                      trade.closed_at

                    ) +

                    10 * 60 * 1000

                  : Number.POSITIVE_INFINITY;


              const symbolAlerts =

                allSymbolAlerts.filter(

                  (alert) => {
                    // التنبيه المربوط بصفقة يظهر في صفقته فقط، حتى لا تختلط صفقتان على نفس الرمز
                    if (
                      alert.trade_id !== null &&
                      alert.trade_id !== undefined
                    ) {
                      return (
                        String(alert.trade_id) ===
                        String(trade.id)
                      );
                    }


                    if (!tradeStartTime) {

                      return true;

                    }


                    const alertTime =

                      updateTimeValue(

                        alert.published_at ||

                          alert.created_at ||

                          ""

                      );


                    return (

                      alertTime >=

                        tradeStartTime &&

                      alertTime <=

                        tradeEndTime

                    );

                  }

                );

              const noteTimeline:
                TradeTimelineUpdate[] =
                tradeUpdates.map(
                  (note) => ({
                    id: `note:${note.id}`,
                    source: "note",
                    title:
                      "📝 تحديث المدربة",
                    text: note.note,
                    created_at:
                      note.created_at,
                    alert_type: null,
                  })
                );

              const alertTimeline:
                TradeTimelineUpdate[] =
                symbolAlerts.map(
                  (alert) => ({
                    id: `alert:${alert.id}`,
                    source: "alert",
                    title:
                      alert.title?.trim() ||
                      tradeAlertTypeLabel(
                        alert.alert_type
                      ),
                    text:
                      alert.message?.trim() ||
                      alert.title?.trim() ||
                      tradeAlertTypeLabel(
                        alert.alert_type
                      ),
                    created_at:
                      alert.published_at ||
                      alert.created_at ||
                      "",
                    alert_type:
                      alert.alert_type,
                  })
                );

              const combinedTradeUpdates =
                [
                  ...noteTimeline,
                  ...alertTimeline,
                ].sort(
                  (a, b) =>
                    updateTimeValue(
                      b.created_at
                    ) -
                    updateTimeValue(
                      a.created_at
                    )
                );

              const latestTradeUpdate =
                combinedTradeUpdates[0] ||
                null;

              const olderTradeUpdates =
                combinedTradeUpdates.slice(
                  1
                );

              const previousUpdatesCount =
                olderTradeUpdates.length +
                (trade.notes ? 1 : 0);

              const latestChartAchievement =
                latestTargetAchievementByKind(
                  trade as Trade,
                  "chart"
                );

              const latestContractAchievement =
                latestTargetAchievementByKind(
                  trade as Trade,
                  "contract"
                );

              return (
                <article
                  key={trade.id}
                  className={`trade-card ${
                    tradeToneBySymbol.get(
                      normalizeTradeSymbol(
                        trade.symbol
                      )
                    ) ||
                    tradeAccentTones[0]
                  }${
                    trade.asset_type === "option" &&
                    trade.trading_style === "scalp" &&
                    trade.status !== "closed" &&
                    trade.status !== "stopped"
                      ? " is-scalp"
                      : ""
                  }`}
                >
                  {trade.asset_type === "option" &&
                  trade.trading_style === "scalp" &&
                  trade.status !== "closed" &&
                  trade.status !== "stopped" ? (
                    <div className="scalp-alert-bar" role="note">
                      <span>⚡ انتباه: مضاربة لحظية</span>
                      <small>• عقد لحظي وليس أسبوعيًا أو شهريًا</small>
                    </div>
                  ) : null}
                  <EarningsSoon
                    symbol={trade.symbol}
                    active={trade.status !== "closed" && trade.status !== "stopped"}
                  />
                  <div className="trade-head">
                    <div className="trade-title-wrap">
                      {companyLogoUrl ? (
                        <div
                          className="trade-avatar"
                          title={`شعار ${trade.company_name || trade.symbol}`}
                        >
                          <img
                            src={companyLogoUrl}
                            alt={`شعار ${trade.company_name || trade.symbol}`}
                            loading="lazy"
                          />
                        </div>
                      ) : null}

                      <div className="trade-banner-name">
                        <div className="trade-banner-symbol">
                          {trade.symbol}
                        </div>

                        {trade.company_name ? (
                          <div className="trade-banner-company">
                            {trade.company_name}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div className="trade-head-actions">
                      <form
                        action={toggleTradeFavorite}
                        className="trade-favorite-form"
                      >
                        <input
                          type="hidden"
                          name="trade_id"
                          value={trade.id}
                        />
                        <input
                          type="hidden"
                          name="favorite_action"
                          value={
                            favoriteTradeIds.has(
                              String(trade.id)
                            )
                              ? "remove"
                              : "add"
                          }
                        />
                        <button
                          type="submit"
                          className={`trade-banner-star ${
                            favoriteTradeIds.has(
                              String(trade.id)
                            )
                              ? "active"
                              : ""
                          }`}
                          title={
                            favoriteTradeIds.has(
                              String(trade.id)
                            )
                              ? "إزالة من المفضلة"
                              : "إضافة إلى المفضلة"
                          }
                          aria-label={
                            favoriteTradeIds.has(
                              String(trade.id)
                            )
                              ? "إزالة من المفضلة"
                              : "إضافة إلى المفضلة"
                          }
                        >
                          {favoriteTradeIds.has(
                            String(trade.id)
                          )
                            ? "★"
                            : "☆"}
                        </button>
                      </form>

                      {latestChartAchievement ||
                      latestContractAchievement ? (
                        <div className="trade-head-status-stack">
                          {latestChartAchievement ? (
                            <span className="status-pill target-achievement-chart">
                              <span className="target-achievement-text">
                                🎯 تحقق هدف الشارت
                              </span>
                              <strong className="target-achievement-number">
                                {latestChartAchievement.index}
                              </strong>
                            </span>
                          ) : (
                            <span
                              className="trade-head-status-placeholder"
                              aria-hidden="true"
                            />
                          )}

                          {latestContractAchievement ? (
                            <span className="status-pill target-achievement-contract">
                              <span className="target-achievement-text">
                                💰 تحقق هدف العقد
                              </span>
                              <strong className="target-achievement-number">
                                {latestContractAchievement.index}
                              </strong>
                            </span>
                          ) : (
                            <span
                              className="trade-head-status-placeholder"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      ) : (
                        <span
                          className={`status-pill ${
                            trade.status ||
                            "waiting"
                          }`}
                        >
                          {statusLabel(
                            trade.status
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="trade-type-row">
                    <div className="trade-type">
                      <span>
                        {trade.asset_type ===
                        "option"
                          ? "🎟️ أوبشن"
                          : "📊 سهم"}
                      </span>
                      <span>
                        •
                      </span>
                      <span>
                        {tradingStyleLabel(
                          trade.trading_style
                        )}
                      </span>
                    </div>

                    <span
                      className={`entry-status-badge ${
                        isEntryInvalid(trade)
                          ? "invalid"
                          : "valid"
                      }`}
                    >
                      {isEntryInvalid(trade)
                        ? ENTRY_INVALID_LABEL
                        : ENTRY_VALID_LABEL}
                    </span>

                    {trade.asset_type === "option" ? (

                    <span
                      className={`option-badge ${optionClass}`}
                    >
                      {optionLabel}
                    </span>

                    ) : null}
                  </div>

                  {trade.asset_type === "option" ? (
                    <div
                      className="trade-contract-code-row"
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "6px 8px",
                        justifyContent: "space-between",
                        padding: "10px 12px 0",
                      }}
                    >
                      <ContractCodeBadge
                        symbol={trade.symbol}
                        strike={trade.strike_price}
                        expiry={trade.expiration_date}
                        optionType={trade.option_type}
                      />
                    </div>
                  ) : null}

                  <div className="trade-body">
                    <div className="trade-grid">
                      <div className="trade-box">
                        <span>سعر الدخول</span>
                        <strong>
                          {priceWithDollar(trade.entry_price)}
                        </strong>
                      </div>

                      <div className="trade-box">
                        <span>منطقة الدخول</span>
                        <strong>
                          {rangeWithDollar(trade.entry_zone)}
                        </strong>
                      </div>

                      {trade.asset_type ===
                      "option" ? (
                        <>
                          <div className="trade-box">
                            <span>Strike</span>
                            <strong>
                              {trade.strike_price ??
                                "—"}
                            </strong>
                          </div>

                          <div className="trade-box">
                            <span>
                              انتهاء العقد
                            </span>
                            <strong className="expiry-date-value">
                              {formatExpiry(
                                trade.expiration_date
                              )}
                            </strong>
                          </div>

                          <div className="trade-box">
                            <span>
                              المخاطرة
                            </span>

                            <strong
                              className={`risk-value ${riskClass(
                                trade.risk_level
                              )}`}
                            >
                              {riskLabel(
                                trade.risk_level
                              )}
                            </strong>
                          </div>

                          <div className="trade-box">
                            <span>
                              المتبقي للعقد
                            </span>

                            <strong
                              className={`expiry-value ${tradingDaysClass(
                                trade.expiration_date
                              )}`}
                            >
                              {tradingDaysLabel(
                                trade.expiration_date
                              )}
                            </strong>
                          </div>
                        </>
                      ) : null}

                      {trade.support_levels ||
                      trade.resistance_levels ? (
                        <>
                          <div className="trade-box">
                            <span>🟢 الدعم</span>
                            <strong
                              style={{ color: "#4ade80" }}
                            >
                              {trade.support_levels || "—"}
                            </strong>
                          </div>

                          <div className="trade-box">
                            <span>🔴 المقاومة</span>
                            <strong
                              style={{ color: "#f87171" }}
                            >
                              {trade.resistance_levels || "—"}
                            </strong>
                          </div>
                        </>
                      ) : null}

                      <div className="target-section-title chart-section-title">
                        <span
                          className="target-section-title-text"
                          style={{ fontSize: "16px" }}
                        >
                          🎯 أهداف الشارت
                        </span>
                      </div>

                      <div className="chart-targets-grid">
                      <div
                          className={`trade-box chart-target ${
                            trade.chart_target_1_hit_at
                              ? "target-hit"
                              : ""
                          }`}
                        >
                          <span>
                            هدف 1
                            {trade.chart_target_1_hit_at
                              ? " ✅"
                              : ""}
                          </span>
                          <strong>{priceWithDollar(trade.chart_target_1)}</strong>
                        </div>

                        <div
                          className={`trade-box chart-target ${
                            trade.chart_target_2_hit_at
                              ? "target-hit"
                              : ""
                          }`}
                        >
                          <span>
                            هدف 2
                            {trade.chart_target_2_hit_at
                              ? " ✅"
                              : ""}
                          </span>
                          <strong>{priceWithDollar(trade.chart_target_2)}</strong>
                        </div>

                        <div
                          className={`trade-box chart-target ${
                            trade.chart_target_3_hit_at
                              ? "target-hit"
                              : ""
                          }`}
                        >
                          <span>
                            هدف 3
                            {trade.chart_target_3_hit_at
                              ? " ✅"
                              : ""}
                          </span>
                          <strong>{priceWithDollar(trade.chart_target_3)}</strong>
                        </div>

                        <div
                          className={`trade-box chart-target ${
                            trade.chart_target_4_hit_at
                              ? "target-hit"
                              : ""
                          }`}
                        >
                          <span>
                            هدف 4
                            {trade.chart_target_4_hit_at
                              ? " ✅"
                              : ""}
                          </span>
                          <strong>{priceWithDollar(trade.chart_target_4)}</strong>
                        </div>

                        <div
                          className={`trade-box chart-target ${
                            trade.chart_target_5_hit_at
                              ? "target-hit"
                              : ""
                          }`}
                        >
                          <span>
                            هدف 5
                            {trade.chart_target_5_hit_at
                              ? " ✅"
                              : ""}
                          </span>
                          <strong>{priceWithDollar(trade.chart_target_5)}</strong>
                        </div>

                        <div
                          className={`trade-box chart-target ${
                            trade.chart_target_6_hit_at
                              ? "target-hit"
                              : ""
                          }`}
                        >
                          <span>
                            هدف 6
                            {trade.chart_target_6_hit_at
                              ? " ✅"
                              : ""}
                          </span>
                          <strong>{priceWithDollar(trade.chart_target_6)}</strong>
                        </div>
                      </div>


                      {trade.asset_type === "option" ? (
                        <>
                          <div className="target-section-title contract-section-title">
                            <span
                              className="target-section-title-text"
                              style={{ fontSize: "16px" }}
                            >
                              💰 أهداف العقد
                            </span>
                          </div>

                          <div className="contract-targets-grid">
                          <div
                        className={`trade-box contract-target ${
                            trade.contract_target_1_hit_at
                              ? "target-hit"
                              : ""
                        }`}
                      >
                              <span>
                            هدف 1
                            {trade.contract_target_1_hit_at
                              ? " ✅"
                              : ""}
                        </span>
                              <strong>{priceWithDollar(trade.contract_target_1)}</strong>
                            </div>

                            <div
                        className={`trade-box contract-target ${
                            trade.contract_target_2_hit_at
                              ? "target-hit"
                              : ""
                        }`}
                      >
                              <span>
                            هدف 2
                            {trade.contract_target_2_hit_at
                              ? " ✅"
                              : ""}
                        </span>
                              <strong>{priceWithDollar(trade.contract_target_2)}</strong>
                            </div>

                            <div
                        className={`trade-box contract-target ${
                            trade.contract_target_3_hit_at
                              ? "target-hit"
                              : ""
                        }`}
                      >
                              <span>
                            هدف 3
                            {trade.contract_target_3_hit_at
                              ? " ✅"
                              : ""}
                        </span>
                              <strong>{priceWithDollar(trade.contract_target_3)}</strong>
                            </div>

                            <div
                        className={`trade-box contract-target ${
                            trade.contract_target_4_hit_at
                              ? "target-hit"
                              : ""
                        }`}
                      >
                              <span>
                            هدف 4
                            {trade.contract_target_4_hit_at
                              ? " ✅"
                              : ""}
                        </span>
                              <strong>{priceWithDollar(trade.contract_target_4)}</strong>
                            </div>

                            <div
                        className={`trade-box contract-target ${
                            trade.contract_target_5_hit_at
                              ? "target-hit"
                              : ""
                        }`}
                      >
                              <span>
                            هدف 5
                            {trade.contract_target_5_hit_at
                              ? " ✅"
                              : ""}
                        </span>
                              <strong>{priceWithDollar(trade.contract_target_5)}</strong>
                            </div>

                            <div
                        className={`trade-box contract-target ${
                            trade.contract_target_6_hit_at
                              ? "target-hit"
                              : ""
                        }`}
                      >
                              <span>
                            هدف 6
                            {trade.contract_target_6_hit_at
                              ? " ✅"
                              : ""}
                        </span>
                              <strong>{priceWithDollar(trade.contract_target_6)}</strong>
                            </div>

                          </div>

                        </>
                      ) : null}

                      <div className="risk-section-title">
                        <span>⚙️ إدارة المخاطر والتوقعات</span>
                      </div>

                      <div className="trade-expectations-row">
                        <div className="trade-box stop">
                          <span>وقف الخسارة</span>
                          <strong>
                            {priceWithDollar(trade.stop_loss)}
                          </strong>
                        </div>

                        <div className="trade-box">
                          <span>
                            نسبة النجاح المتوقعة
                          </span>
                          <strong>
                            {trade.expected_success_rate !==
                              null &&
                            trade.expected_success_rate !==
                              undefined
                              ? `${trade.expected_success_rate}%`
                              : "—"}
                          </strong>
                        </div>

                        <div className="trade-box">
                          <span>
                            متوسط الربح المتوقع
                          </span>
                          <strong>
                            <bdi dir="ltr">
                              {formatExpectedProfit(trade.expected_profit)}
                            </bdi>
                          </strong>
                        </div>
                      </div>
                    </div>

                    {["closed", "stopped"].includes(
                      trade.status || ""
                    ) &&
                    trade.realized_return_percent !== null &&
                    trade.realized_return_percent !== undefined ? (
                      <div className="trade-result">
                        <div className="trade-result-title">
                          <div>
                            <strong>
                              📊 النتيجة الفعلية للصفقة
                            </strong>
                            <span className="trade-result-subtitle">
                              نتيجة محققة بعد إغلاق الصفقة
                            </span>
                          </div>

                          <span
                            className={`realized-return ${
                              trade.realized_return_percent > 0
                                ? "positive"
                                : trade.realized_return_percent < 0
                                  ? "negative"
                                  : "neutral"
                            }`}
                          >
                            {trade.realized_return_percent > 0
                              ? "+"
                              : ""}
                            {trade.realized_return_percent}%
                          </span>
                        </div>

                        <div className="trade-result-grid">
                          {trade.asset_type === "option" ? (
                            <div className="trade-result-box">
                              <span>سعر شراء العقد الفعلي</span>
                              <strong>
                                {priceWithDollar(trade.option_entry_price)}
                              </strong>
                            </div>
                          ) : (
                            <div className="trade-result-box">
                              <span>سعر دخول السهم</span>
                              <strong>
                                {priceWithDollar(trade.entry_price)}
                              </strong>
                            </div>
                          )}

                          <div className="trade-result-box">
                            <span>
                              {trade.asset_type === "option"
                                ? "سعر بيع العقد الفعلي"
                                : "سعر الخروج الفعلي"}
                            </span>
                            <strong>
                              {trade.actual_exit_price ?? "—"}
                            </strong>
                          </div>

                          <div className="trade-result-box">
                            <span>سبب الإغلاق</span>
                            <strong>
                              {closeReasonLabel(
                                trade.close_reason
                              )}
                            </strong>
                          </div>

                          {trade.quantity !== null &&
                          trade.quantity !== undefined ? (
                            <div className="trade-result-box">
                              <span>
                                {trade.asset_type === "option"
                                  ? "عدد العقود"
                                  : "عدد الأسهم"}
                              </span>
                              <strong>
                                {trade.quantity}
                              </strong>
                            </div>
                          ) : null}

                          {trade.realized_profit_loss !== null &&
                          trade.realized_profit_loss !== undefined ? (
                            <div
                              className={`trade-result-box ${
                                trade.realized_profit_loss > 0
                                  ? "profit"
                                  : trade.realized_profit_loss < 0
                                    ? "loss"
                                    : ""
                              }`}
                            >
                              <span>
                                الربح / الخسارة الفعلية
                              </span>
                              <strong dir="ltr">
                                {trade.realized_profit_loss > 0
                                  ? "+"
                                  : ""}
                                ${trade.realized_profit_loss}
                              </strong>
                            </div>
                          ) : null}

                          {trade.closed_at ? (
                            <div className="trade-result-box">
                              <span>وقت إغلاق الصفقة</span>
                              <strong>
                                {formatDate(
                                  trade.closed_at
                                )}
                              </strong>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ) : null}

                    {latestTradeUpdate ? (
                      <div className="trade-updates">
                        <div className="trade-update-latest">
                          <div className="trade-update-head">
                            <strong>
                              <span className="trade-update-new-icon">
                                ●
                              </span>{" "}
                              آخر تحديث للصفقة
                            </strong>

                            <span className="trade-update-time">
                              {formatDate(
                                latestTradeUpdate.created_at
                              )}
                            </span>
                          </div>

                          {latestTradeUpdate.source ===
                          "alert" ? (
                            <>
                              <span
                                className={`trade-update-kind ${tradeAlertToneClass(
                                  latestTradeUpdate.alert_type
                                )}`}
                              >
                                {tradeAlertTypeLabel(
                                  latestTradeUpdate.alert_type
                                )}
                              </span>

                              <div className="trade-update-alert-title">
                                {
                                  latestTradeUpdate.title
                                }
                              </div>
                            </>
                          ) : null}

                          <div className="trade-update-text">
                            {
                              latestTradeUpdate.text
                            }
                          </div>
                        </div>

                        {previousUpdatesCount >
                        0 ? (
                          <details className="trade-update-history">
                            <summary>
                              ▾ عرض التحديثات السابقة (
                              {
                                previousUpdatesCount
                              }
                              )
                            </summary>

                            <div className="trade-update-history-list">
                              {olderTradeUpdates.map(
                                (update) => (
                                  <div
                                    key={
                                      update.id
                                    }
                                    className="trade-update-history-item"
                                  >
                                    <time>
                                      {formatDate(
                                        update.created_at
                                      )}
                                    </time>

                                    {update.source ===
                                    "alert" ? (
                                      <span
                                        className={`trade-update-kind ${tradeAlertToneClass(
                                          update.alert_type
                                        )}`}
                                      >
                                        {tradeAlertTypeLabel(
                                          update.alert_type
                                        )}
                                      </span>
                                    ) : null}

                                    <p>
                                      {
                                        update.text
                                      }
                                    </p>
                                  </div>
                                )
                              )}

                              {trade.notes ? (
                                <div className="trade-update-history-item">
                                  <span className="trade-update-original-label">
                                    الملاحظة الأصلية عند نشر الصفقة
                                  </span>

                                  <time>
                                    {formatDate(
                                      trade.created_at
                                    )}
                                  </time>

                                  <p>
                                    {
                                      trade.notes
                                    }
                                  </p>
                                </div>
                              ) : null}
                            </div>
                          </details>
                        ) : null}
                      </div>
                    ) : trade.notes ? (
                      <div className="trade-updates">
                        <div className="trade-update-latest">
                          <div className="trade-update-head">
                            <strong>
                              📝 ملاحظة الصفقة
                            </strong>

                            <span className="trade-update-time">
                              {formatDate(
                                trade.created_at
                              )}
                            </span>
                          </div>

                          <div className="trade-update-text">
                            {trade.notes}
                          </div>
                        </div>
                      </div>
                    ) : null}

                    <div className="trade-media">
                      <div className="trade-media-box">
                        {chartUrl ? (
                          <a
                            href={chartUrl}
                            target="_blank"
                            rel="noreferrer"
                            title="فتح صورة الشارت"
                          >
                            <img
                              src={chartUrl}
                              alt={`شارت ${trade.symbol}`}
                              loading="lazy"
                            />
                          </a>
                        ) : (
                          <div className="trade-media-empty">
                            لا توجد صورة شارت.
                          </div>
                        )}
                      </div>

                      {trade.asset_type === "option" ? (
                      <div className="trade-media-box">
                        {contractUrl ? (
                          <a
                            href={contractUrl}
                            target="_blank"
                            rel="noreferrer"
                            title="فتح صورة العقد"
                          >
                            <img
                              src={contractUrl}
                              alt={`عقد ${trade.symbol}`}
                              loading="lazy"
                            />
                          </a>
                        ) : (
                          <div className="trade-media-empty">
                            لا توجد صورة عقد.
                          </div>
                        )}
                      </div>
                      ) : null}
                    </div>

                    <div className="trade-meta">
                      نُشرت:{" "}
                      {formatDate(
                        trade.created_at
                      )}
                    </div>
                    <CardDetailsToggle
                      daysLeft={
                        trade.asset_type === "option" &&
                        trade.status !== "closed" &&
                        trade.status !== "stopped"
                          ? tradingDaysRemaining(
                              trade.expiration_date
                            )
                          : null
                      }
                    />
                  </div>
                </article>
              );
            })
          )}
          </div>
        </div>
      </section>
    </AppShell>
  );
}
