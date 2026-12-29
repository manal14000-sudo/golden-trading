import {
  ENTRY_INVALID_LABEL,
  ENTRY_VALID_LABEL,
  isEntryInvalid,
} from "@/lib/trading/entry-validity";
import { US_CLOSED } from "@/lib/market-calendar";
import { formatExpectedProfit } from "@/lib/format/percent";
import { redirect } from "next/navigation";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { EarningsSoon } from "@/components/earnings-soon";
import {
  CardDetailsToggle,
  CompactViewToggle,
} from "@/components/compact-trade-cards";
import { COMPACT_CARDS_CSS } from "@/lib/ui/compact-cards-css";
import { SCALP_CARD_CSS } from "@/lib/ui/scalp-card-css";
import { toggleTradeFavorite } from "@/app/admin/manage-trades/favorite-actions";
import { AdminActionButton } from "@/components/admin-action-button";
import { TradeIdCopyButton } from "@/components/trade-id-copy-button";
import { ContractCodeBadge } from "@/components/contract-code-badge";
import {
  addTradeUpdate,
  closeTradeWithResult,
  editTradeUpdate,
  deleteTradeUpdate,
} from "@/app/admin/manage-trades/actions";
import { StatSplit } from "@/components/stat-split";
import { loadSectionClosedStats } from "@/lib/trading/section-stats";
import { QuickCloseDialog } from "@/components/quick-close-dialog";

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
  target_1: number | null;
  target_2: number | null;
  target_3: number | null;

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
  entry_status: string | null;
  entry_valid_until?: string | null;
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
  rawId: string;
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
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function statusLabel(status: string | null) {
  switch (status) {
    case "waiting":
      return "قائمة المراقبة";
    case "entered":
      return "تم الدخول";
    case "open":
      return "مفتوحة";
    case "average_adjustment":
      return "تعديل المتوسط";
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
  const [
    year,
    month,
    day,
  ] = value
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
  expirationDate:
    | string
    | null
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
  expirationDate:
    | string
    | null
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
    return "⏳ يوم تداول واحد";
  }

  if (days === 2) {
    return "⏳ يومان تداول";
  }

  return `⏳ ${days} أيام تداول`;
}

function tradingDaysClass(
  expirationDate:
    | string
    | null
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


function DollarPrice({
  value,
}: {
  value: number | null | undefined;
}) {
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

function DollarRange({
  value,
}: {
  value: string | null | undefined;
}) {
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


function formNullableNumber(
  formData: FormData,
  name: string
) {
  const raw = String(
    formData.get(name) ?? ""
  ).trim();

  if (!raw) return null;

  const value = Number(raw);

  if (!Number.isFinite(value)) {
    throw new Error(
      `القيمة المدخلة في ${name} غير صحيحة.`
    );
  }

  return value;
}


export async function AdminTradingView({
  searchParams,
  assetType = "option",
}: {
  assetType?: "option" | "stock";
  searchParams?: Promise<{
    update_sent?: string;
    update_edited?: string;
    update_deleted?: string;
    card_saved?: string;
    trade_closed?: string;
    filter?: string;
  }>;
}) {
  const resolvedSearchParams =
    (await searchParams) || {};

  // قسم الأوبشن أو قسم الأسهم: نفس الصفحة، والصفقات حسب نوعها
  const isStockSection = assetType === "stock";
  const basePath = isStockSection
    ? "/admin/stocks"
    : "/admin/trading";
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
    .select("full_name, role")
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

  if (profile.role !== "admin") {
    redirect("/dashboard");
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
  ] = await Promise.all([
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
        risk_level,
        entry_price,
        entry_zone,
        support_levels,
        resistance_levels,
        target_1,
        target_2,
        target_3,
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
        entry_status,
        entry_valid_until,
        created_at
      `)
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

  const trades =
    (tradesData || []) as Trade[];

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
            normalizeTradeSymbol(trade.symbol)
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
          .eq("publish_to_platform", true)
          .in("symbol", tradeSymbols)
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
      "ADMIN TRADE NOTES READ ERROR:",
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
      "ADMIN TRADE ALERTS READ ERROR:",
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

    if (!key) continue;

    const current =
      alertsBySymbol.get(key) || [];

    current.push(alert as TradeAlert);

    alertsBySymbol.set(key, current);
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

  async function toggleEntryStatus(
    formData: FormData
  ) {
    "use server";

    const actionSupabase = await createClient();

    const {
      data: { user: actionUser },
      error: actionUserError,
    } = await actionSupabase.auth.getUser();

    if (actionUserError || !actionUser) {
      redirect("/login");
    }

    const { data: actionProfile } =
      await actionSupabase
        .from("profiles")
        .select("role")
        .eq("id", actionUser.id)
        .maybeSingle();

    if (!actionProfile || actionProfile.role !== "admin") {
      throw new Error("ليس لديك صلاحية تعديل حالة الدخول.");
    }

    const tradeId = String(
      formData.get("trade_id") || ""
    ).trim();

    const currentStatus = String(
      formData.get("current_entry_status") || "valid"
    ).trim();

    if (!tradeId) {
      throw new Error("معرّف الصفقة غير موجود.");
    }

    const nextStatus =
      currentStatus === "invalid" ? "valid" : "invalid";

    const { error } = await actionSupabase
      .from("trades")
      .update(
        nextStatus === "valid"
          ? // إعادة الصلاحية يدويًا: تلغي الانتهاء التلقائي
            { entry_status: "valid", entry_valid_until: null }
          : { entry_status: "invalid" }
      )
      .eq("id", tradeId)
      .is("deleted_at", null);

    if (error) {
      throw new Error(
        "تعذر تحديث صلاحية الدخول: " + error.message
      );
    }

    revalidatePath("/admin/trading");
    revalidatePath("/dashboard/trading");
  }


  async function quickEditTradeCard(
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
      .select("role")
      .eq("id", actionUser.id)
      .maybeSingle();

    if (
      actionProfileError ||
      !actionProfile ||
      actionProfile.role !== "admin"
    ) {
      throw new Error(
        "ليس لديك صلاحية تعديل الصفقة."
      );
    }

    const tradeId = String(
      formData.get("trade_id") || ""
    ).trim();

    if (!tradeId) {
      throw new Error(
        "معرّف الصفقة غير موجود."
      );
    }

    const checkboxValue = (
      name: string
    ) =>
      String(
        formData.get(name) || ""
      ) === "on";

    const nullableText = (
      name: string
    ) => {
      const value = String(
        formData.get(name) || ""
      ).trim();

      return value || null;
    };

    const payload = {
      symbol:
        String(
          formData.get("symbol") || ""
        )
          .trim()
          .toUpperCase(),

      company_name:
        nullableText("company_name"),

      asset_type:
        nullableText("asset_type"),

      trading_style:
        nullableText("trading_style"),

      option_type:
        nullableText("option_type"),

      strike_price:
        formNullableNumber(
          formData,
          "strike_price"
        ),

      expiration_date:
        nullableText("expiration_date"),

      risk_level:
        nullableText("risk_level"),

      entry_price:
        formNullableNumber(
          formData,
          "entry_price"
        ),

      entry_zone:
        nullableText("entry_zone"),

      support_levels:
        nullableText("support_levels"),

      resistance_levels:
        nullableText("resistance_levels"),

      chart_target_1:
        formNullableNumber(
          formData,
          "chart_target_1"
        ),
      chart_target_2:
        formNullableNumber(
          formData,
          "chart_target_2"
        ),
      chart_target_3:
        formNullableNumber(
          formData,
          "chart_target_3"
        ),
      chart_target_4:
        formNullableNumber(
          formData,
          "chart_target_4"
        ),
      chart_target_5:
        formNullableNumber(
          formData,
          "chart_target_5"
        ),
      chart_target_6:
        formNullableNumber(
          formData,
          "chart_target_6"
        ),

      contract_target_1:
        formNullableNumber(
          formData,
          "contract_target_1"
        ),
      contract_target_2:
        formNullableNumber(
          formData,
          "contract_target_2"
        ),
      contract_target_3:
        formNullableNumber(
          formData,
          "contract_target_3"
        ),
      contract_target_4:
        formNullableNumber(
          formData,
          "contract_target_4"
        ),
      contract_target_5:
        formNullableNumber(
          formData,
          "contract_target_5"
        ),
      contract_target_6:
        formNullableNumber(
          formData,
          "contract_target_6"
        ),

      stop_loss:
        formNullableNumber(
          formData,
          "stop_loss"
        ),

      status:
        nullableText("status"),

      notes:
        nullableText("notes"),

      expected_success_rate:
        formNullableNumber(
          formData,
          "expected_success_rate"
        ),

      expected_profit:
        nullableText("expected_profit"),

      option_entry_price:
        formNullableNumber(
          formData,
          "option_entry_price"
        ),

      actual_exit_price:
        formNullableNumber(
          formData,
          "actual_exit_price"
        ),

      realized_return_percent:
        formNullableNumber(
          formData,
          "realized_return_percent"
        ),

      realized_profit_loss:
        formNullableNumber(
          formData,
          "realized_profit_loss"
        ),

      quantity:
        formNullableNumber(
          formData,
          "quantity"
        ),

      close_reason:
        nullableText("close_reason"),

      closed_at:
        nullableText("closed_at"),

      send_to_site:
        checkboxValue("send_to_site"),

      company_logo_path:
        nullableText("company_logo_path"),

      chart_image_path:
        nullableText("chart_image_path"),

      contract_image_path:
        nullableText("contract_image_path"),
    };

    if (!payload.symbol) {
      throw new Error(
        "رمز الشركة مطلوب."
      );
    }

    const { error } =
      await actionSupabase
        .from("trades")
        .update(payload)
        .eq("id", tradeId)
        .is("deleted_at", null);

    if (error) {
      throw new Error(
        "تعذر حفظ تعديل الصفقة: " +
          error.message
      );
    }

    revalidatePath("/admin/trading");
    revalidatePath("/dashboard/trading");

    redirect(
      `${basePath}?card_saved=1`
    );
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
    trades.filter((trade) =>
      openStatuses.includes(
        trade.status || ""
      )
    );

  const waitingTrades =
    trades.filter(
      (trade) =>
        trade.status === "waiting"
    );

  const closedTrades =
    trades.filter((trade) =>
      ["stopped", "closed"].includes(
        trade.status || ""
      )
    );

  const activeCount =
    openTrades.length;

  const targetCount =
    trades.filter((trade) =>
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
    closedTrades.length;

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
          : trades;

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "الإدارة"
      }
      role="admin"
    >
      <section className="trading-page">
        <style>{`
          .trading-page {
            width: 100%;
            box-sizing: border-box;
            padding: 24px;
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

          .trades-grid {
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0,1fr));
            gap: 16px;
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
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            min-height: 96px;
            box-sizing: border-box;
            padding: 10px 16px;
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
            display: flex;
            align-items: center;
            gap: 11px;
          }

          .trade-avatar {
            width: 44px;
            height: 44px;
            flex: 0 0 44px;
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
            font-size: 26px;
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

          .trade-id-copy {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            margin-top: 6px;
            padding: 4px 8px;
            border-radius: 8px;
            border: 1px solid rgba(244,211,94,.28);
            background: rgba(216,170,25,.07);
            color: #f4d35e;
            font-size: 11px;
            font-weight: 1000;
            direction: ltr;
            cursor: pointer;
          }

          .trade-id-copy:hover {
            border-color: rgba(244,211,94,.55);
            background: rgba(216,170,25,.13);
          }

          .trade-head-actions {
            display: flex;
            align-items: center;
            gap: 8px;
            flex: 0 0 auto;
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
            grid-template-rows: 32px 32px;
            align-items: stretch;
            gap: 5px;
            min-height: 69px;
          }

          .trade-head-status-stack
          .status-pill {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 160px;
            min-width: 160px;
            max-width: 160px;
            height: 32px;
            min-height: 32px;
            box-sizing: border-box;
            white-space: nowrap;
          }

          .trade-head-status-placeholder {
            width: 160px;
            height: 32px;
            min-height: 32px;
            visibility: hidden;
            pointer-events: none;
          }

          .trade-favorite-form {
            margin: 0;
          }

          .trade-favorite-button {
            width: 38px;
            height: 38px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border-radius: 10px;
            border: 1px solid rgba(216,170,25,.28);
            background: rgba(216,170,25,.055);
            color: #8f939c;
            font-size: 22px;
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
            color: #f4d35e;
            border-color: rgba(244,211,94,.56);
            background: rgba(216,170,25,.13);
            box-shadow: 0 0 16px rgba(216,170,25,.12);
          }

          .status-pill {
            flex: 0 0 auto;
            min-width: 105px;
            padding: 6px 9px;
            border-radius: 999px;
            text-align: center;
            font-size: 11px;
            font-weight: 1000;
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

          .status-pill.target-achievement-chart {
            color: #f4d35e !important;
            background: rgba(216,170,25,.13) !important;
            border-color: rgba(244,211,94,.44) !important;
          }

          .status-pill.target-achievement-contract {
            color: #6ee7b7 !important;
            background: rgba(54,211,153,.12) !important;
            border-color: rgba(94,234,179,.40) !important;
          }

          .trade-box.target-hit {
            border-color: rgba(105,229,140,.38) !important;
            background:
              linear-gradient(
                180deg,
                rgba(65,190,110,.075),
                rgba(65,190,110,.025)
              ) !important;
            box-shadow:
              0 0 12px rgba(65,190,110,.06);
          }

          .trade-box.target-hit span {
            color: #8ff0aa !important;
          }

          .status-pill.stopped {
            color: #ff8f8f;
            background: rgba(180,40,40,.11);
            border-color: rgba(255,100,100,.28);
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

          .entry-status-form {
            margin: 0;
            flex: 0 0 auto;
          }

          .entry-status-button {
            min-width: 128px;
            padding: 7px 12px;
            border-radius: 999px;
            border: 1px solid transparent;
            font-size: 12px;
            font-weight: 1000;
            cursor: pointer;
            transition: transform .14s ease, opacity .18s ease;
          }

          .entry-status-button:hover {
            transform: translateY(-1px);
          }

          .entry-status-button.valid {
            color: #a8ffd0;
            background: rgba(42,175,100,.14);
            border-color: rgba(86,229,151,.42);
          }

          .entry-status-button.invalid {
            color: #ffc0c5;
            background: rgba(205,67,80,.14);
            border-color: rgba(255,112,126,.42);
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

          .trade-expectations-row {
            grid-column: 1 / -1;
            display: grid;
            grid-template-columns:
              repeat(3, minmax(0,1fr));
            gap: 8px;
            margin-top: 2px;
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
            font-size: 11px;
            font-weight: 800;
          }

          .trade-box strong {
            color: #fff;
            font-size: 15px;
            font-weight: 1000;
          }

          .currency-dollar {
            display: inline !important;
            width: auto !important;
            margin: 0 2px 0 0 !important;
            color: #e1b72c !important;
            font-weight: 1000 !important;
            line-height: inherit !important;
            vertical-align: baseline !important;
          }

          .trade-box strong > span,
          .currency-amount,
          .currency-range,
          .currency-range-part,
          .currency-separator {
            display: inline !important;
            width: auto !important;
            margin: 0 !important;
            color: inherit !important;
            font-size: inherit !important;
            font-weight: inherit !important;
            line-height: inherit !important;
          }

          .currency-amount {
            direction: ltr !important;
            unicode-bidi: isolate;
            white-space: nowrap;
          }

          .currency-range {
            direction: ltr !important;
            unicode-bidi: isolate;
            white-space: nowrap !important;
          }

          .currency-range-part {
            white-space: nowrap !important;
          }

          .trade-box strong > span > .currency-dollar,
          .trade-box .currency-dollar {
            color: #e1b72c !important;
            display: inline !important;
            width: auto !important;
            margin: 0 2px 0 0 !important;
          }

          .trade-box.stop strong {
            color: #ff8a8a;
          }

          .risk-value,
          .expiry-value {
            display: inline-flex !important;
            align-items: center;
            justify-content: center;
            width: fit-content;
            max-width: 100%;
            margin-inline: auto;
            padding: 5px 9px;
            border-radius: 999px;
            font-size: 12px !important;
            font-weight: 1000 !important;
            line-height: 1.45;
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

          .gt-shell.gt-theme-light .risk-value.risk-low {
            color: #1f7a45 !important;
            background: #e9f7ef !important;
            border-color: #b9e4ca !important;
          }

          .gt-shell.gt-theme-light .risk-value.risk-medium {
            color: #8a6d16 !important;
            background: #fff8d9 !important;
            border-color: #eadb99 !important;
          }

          .gt-shell.gt-theme-light .risk-value.risk-high {
            color: #b33f4c !important;
            background: #fff0f1 !important;
            border-color: #efc3c8 !important;
          }

          .gt-shell.gt-theme-light .expiry-value.expiry-safe {
            color: #247a4e !important;
            background: #eaf7f0 !important;
            border-color: #bde4cf !important;
          }

          .gt-shell.gt-theme-light .expiry-value.expiry-caution {
            color: #8a6d16 !important;
            background: #fff8dc !important;
            border-color: #eadb99 !important;
          }

          .gt-shell.gt-theme-light .expiry-value.expiry-warning {
            color: #a65b12 !important;
            background: #fff3e3 !important;
            border-color: #f0d0a9 !important;
          }

          .gt-shell.gt-theme-light .expiry-value.expiry-danger {
            color: #b33f4c !important;
            background: #fff0f1 !important;
            border-color: #efc3c8 !important;
          }

          .gt-shell.gt-theme-light .expiry-value.expiry-muted {
            color: #697078 !important;
            background: #f3f5f6 !important;
            border-color: #d8dde0 !important;
          }

          .trade-box.target strong {
            color: #5fd386;
          }

          .target-section-title {
            grid-column: 1 / -1;
            margin-top: 4px;
            padding: 7px 10px;
            border-radius: 11px;
            border: 1px solid transparent;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 100%;
            box-sizing: border-box;
            text-align: center;
          }

          .trading-page .trade-card .trade-grid
          .target-section-title > .target-section-title-text {
            display: inline-block !important;
            width: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            font-size: 16px !important;
            font-weight: 1000 !important;
            line-height: 1.35 !important;
            text-align: center !important;
            white-space: nowrap;
          }

          .target-section-title.chart-section-title {
            color: #f4d35e;
            background: linear-gradient(
              135deg,
              rgba(212,175,55,.20),
              rgba(212,175,55,.08)
            );
            border-color: rgba(255,215,80,.58);
            box-shadow: 0 0 12px rgba(212,175,55,.10);
          }

          .target-section-title.contract-section-title {
            color: #6ee7b7;
            background: linear-gradient(
              135deg,
              rgba(54,211,153,.18),
              rgba(54,211,153,.07)
            );
            border-color: rgba(94,234,179,.52);
            box-shadow: 0 0 12px rgba(54,211,153,.10);
          }

          .target-section-title.chart-section-title
          > .target-section-title-text {
            color: #f4d35e !important;
          }

          .target-section-title.contract-section-title
          > .target-section-title-text {
            color: #6ee7b7 !important;
          }

          .trade-box.chart-target strong {
            color: #5fd386;
          }

          .chart-targets-grid,
          .contract-targets-grid {
            grid-column: 1 / -1;
            display: grid;
            grid-template-columns:
              repeat(3, minmax(0, 1fr));
            gap: 8px;
          }

          .trade-box.contract-target strong {
            color: #7ec8ff;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .target-section-title.chart-section-title {
            color: #8a6d16 !important;
            background: linear-gradient(135deg, #fff7d6, #fffdf5) !important;
            border-color: #d9b63f !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .target-section-title.contract-section-title {
            color: #247a5b !important;
            background: linear-gradient(135deg, #e8fbf4, #f7fffb) !important;
            border-color: #74cdaa !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-box.chart-target strong {
            color: #247a4e !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-box.contract-target strong {
            color: #2f6f9f !important;
          }

          /* العقد بطريقتين في سطر واحد: الرياض جلوبال يمين وسهم يسار، وينزل لسطرين إذا ما كفى العرض */
          .trade-contract-code-row {
            display: flex;
            flex-wrap: wrap;
            justify-content: space-between;
            gap: 6px 8px;
            padding: 10px 12px 0;
          }

          .trade-admin-tools {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: flex-end;
            gap: 8px;
            padding: 10px 16px 0;
          }

          .trade-admin-tools .trade-id-copy,
          .trade-quick-edit-bar .trade-id-copy {
            margin-top: 0;
          }

          .trade-quick-edit-row {
            position: relative;
          }

          /* سطر التعديل: زر التعديل وزر الإغلاق في صف واحد بنفس المحاذاة */
          .trade-quick-edit > summary.trade-quick-edit-bar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            width: auto;
            padding: 0;
            border: none;
            background: transparent;
            pointer-events: none;
          }

          .trade-quick-edit-bar > * {
            pointer-events: auto;
          }

          .trade-quick-edit-label {
            display: inline-flex;
            align-items: center;
            padding: 7px 11px;
            border-radius: 9px;
            border: 1px solid rgba(244,211,94,.30);
            background: rgba(216,170,25,.08);
            color: #f4d35e;
            font-size: 12px;
            font-weight: 1000;
            line-height: 1.4;
            cursor: pointer;
          }

          .trade-quick-edit-bar .quick-close-open {
            line-height: 1.4;
          }

          .trade-quick-edit {
            margin: 8px 16px 0;
            border-radius: 12px;
            border: 1px solid rgba(244,211,94,.20);
            background: rgba(216,170,25,.035);
            overflow: hidden;
          }

          .trade-quick-edit > summary {
            list-style: none;
            cursor: pointer;
            width: fit-content;
            margin: 8px 10px;
            padding: 7px 11px;
            border-radius: 9px;
            border: 1px solid rgba(244,211,94,.30);
            background: rgba(216,170,25,.08);
            color: #f4d35e;
            font-size: 12px;
            font-weight: 1000;
          }

          .trade-quick-edit > summary::-webkit-details-marker {
            display: none;
          }

          .trade-card-edit-form {
            padding: 10px 10px 12px;
            display: grid;
            gap: 11px;
            border-top: 1px solid rgba(255,255,255,.055);
          }

          .trade-card-edit-section {
            display: grid;
            gap: 7px;
          }

          .trade-card-edit-section-title {
            color: #f4d35e;
            font-size: 11px;
            font-weight: 1000;
          }

          .trade-card-edit-section.contract
          .trade-card-edit-section-title {
            color: #6ee7b7;
          }

          .trade-card-edit-grid {
            display: grid;
            grid-template-columns:
              repeat(3, minmax(0,1fr));
            gap: 7px;
          }

          .trade-card-edit-field {
            display: grid;
            gap: 5px;
            color: #b8bdc6;
            font-size: 10px;
            font-weight: 900;
          }

          .trade-card-edit-input {
            width: 100%;
            min-width: 0;
            box-sizing: border-box;
            border-radius: 8px;
            border: 1px solid rgba(255,255,255,.10);
            background: #0b0d11;
            color: #fff;
            padding: 7px 8px;
            font-size: 12px;
            font-weight: 900;
            outline: none;
          }

          .trade-card-edit-input:focus {
            border-color: rgba(244,211,94,.55);
            box-shadow: 0 0 0 2px rgba(216,170,25,.08);
          }

          .trade-card-edit-textarea {
            min-height: 90px;
            resize: vertical;
            line-height: 1.7;
          }

          .trade-card-edit-check {
            display: flex;
            align-items: center;
            gap: 8px;
            width: fit-content;
            color: #d7dbe2;
            font-size: 11px;
            font-weight: 900;
          }

          .trade-card-edit-check input {
            width: 16px;
            height: 16px;
            accent-color: #d8aa19;
          }

          .trade-card-edit-section.contract
          .trade-card-edit-input:focus {
            border-color: rgba(94,234,179,.50);
            box-shadow: 0 0 0 2px rgba(54,211,153,.08);
          }

          .trade-card-edit-footer {
            display: flex;
            justify-content: flex-end;
            padding-top: 2px;
          }

          @media (max-width: 620px) {
            .trade-card-edit-grid {
              grid-template-columns:
                repeat(2, minmax(0,1fr));
            }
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
            border: 1px solid color-mix(in srgb, var(--trade-accent) 34%, transparent);
            overflow: hidden;
            background: linear-gradient(180deg, rgba(255,255,255,.035), rgba(255,255,255,.018));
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
            border-top: 1px solid rgba(255,255,255,.065);
          }

          .trade-update-history > summary {
            list-style: none;
            cursor: pointer;
            padding: 10px 13px;
            color: #c9ccd2;
            font-size: 12px;
            font-weight: 900;
            background: rgba(255,255,255,.018);
          }

          .trade-update-history > summary::-webkit-details-marker {
            display: none;
          }

          .trade-update-history > summary:hover {
            color: #f4d35e;
            background: rgba(216,170,25,.055);
          }

          .trade-update-history-list {
            display: grid;
            gap: 8px;
            padding: 10px 12px 12px;
          }

          .trade-update-history-item {
            padding: 9px 10px;
            border-radius: 9px;
            border: 1px solid rgba(255,255,255,.055);
            background: rgba(255,255,255,.022);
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

          .trade-update-editor {
            margin-top: 10px;
            border-radius: 11px;
            border: 1px solid color-mix(in srgb, var(--trade-accent) 28%, transparent);
            background: rgba(255,255,255,.018);
            overflow: hidden;
          }

          .trade-update-editor > summary {
            list-style: none;
            cursor: pointer;
            padding: 10px 12px;
            color: #f4d35e;
            font-size: 12px;
            font-weight: 1000;
            background: rgba(216,170,25,.045);
          }

          .trade-update-editor > summary::-webkit-details-marker,
          .trade-update-edit-details > summary::-webkit-details-marker {
            display: none;
          }

          .trade-update-editor[open] > summary {
            border-bottom: 1px solid rgba(255,255,255,.06);
          }

          .trade-update-form {
            display: grid;
            gap: 9px;
            padding: 11px 12px 12px;
          }

          .trade-update-form label {
            color: #c8cbd1;
            font-size: 11px;
            font-weight: 900;
          }

          .trade-update-form textarea {
            width: 100%;
            min-height: 92px;
            resize: vertical;
            box-sizing: border-box;
            border-radius: 10px;
            border: 1px solid rgba(255,255,255,.10);
            background: rgba(4,6,9,.72);
            color: #f7f7f8;
            padding: 10px 11px;
            font: inherit;
            font-size: 13px;
            line-height: 1.8;
            outline: none;
          }

          .trade-update-form textarea:focus {
            border-color: color-mix(in srgb, var(--trade-accent) 70%, white 8%);
            box-shadow: 0 0 0 3px var(--trade-accent-soft);
          }

          .trade-update-form-actions {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
            align-items: center;
          }

          .trade-update-send-button {
            border: 1px solid color-mix(in srgb, var(--trade-accent) 55%, transparent);
            border-radius: 9px;
            background: color-mix(in srgb, var(--trade-accent) 20%, #101216);
            color: #fff;
            padding: 8px 12px;
            font-size: 11px;
            font-weight: 1000;
            cursor: pointer;
          }

          .trade-update-send-button:hover {
            border-color: color-mix(in srgb, var(--trade-accent) 78%, white 6%);
            transform: translateY(-1px);
          }

          .trade-update-edit-details {
            border-top: 1px solid rgba(255,255,255,.06);
          }

          .trade-update-edit-details > summary {
            list-style: none;
            cursor: pointer;
            padding: 9px 12px;
            color: #bfc3ca;
            font-size: 11px;
            font-weight: 900;
          }

          .trade-update-edit-details > summary:hover {
            color: #f4d35e;
          }

          .gt-theme-light .trade-update-editor {
            background: #ffffff !important;
            border-color: #d7e3e3 !important;
          }

          .gt-theme-light .trade-update-editor > summary {
            color: #2f7f86 !important;
            background: #f4f8f8 !important;
          }

          .gt-theme-light .trade-update-form label,
          .gt-theme-light .trade-update-edit-details > summary {
            color: #466267 !important;
          }

          .gt-theme-light .trade-update-form textarea {
            background: #ffffff !important;
            color: #17343a !important;
            border-color: #cedcdc !important;
          }

          .gt-theme-light .trade-update-send-button {
            color: #ffffff !important;
            background: #2f7f86 !important;
            border-color: #2f7f86 !important;
          }

          .trade-update-success {
            margin-bottom: 16px;
            padding: 12px 14px;
            border-radius: 12px;
            border: 1px solid rgba(80,210,115,.30);
            background: rgba(60,180,90,.09);
            color: #8ff0aa;
            font-size: 13px;
            font-weight: 1000;
            line-height: 1.7;
          }

          .trade-update-inline-actions {
            display: flex;
            gap: 7px;
            flex-wrap: wrap;
            align-items: flex-start;
            margin-top: 9px;
          }

          .trade-update-inline-edit {
            margin-top: 0;
          }

          .trade-update-inline-edit > summary,
          .trade-update-delete > summary {
            width: fit-content;
            list-style: none;
            cursor: pointer;
            padding: 6px 9px;
            border-radius: 8px;
            font-size: 11px;
            font-weight: 1000;
          }

          .trade-update-inline-edit > summary {
            border: 1px solid rgba(244,211,94,.22);
            background: rgba(216,170,25,.055);
            color: #f4d35e;
          }

          .trade-update-delete > summary {
            border: 1px solid rgba(255,100,100,.24);
            background: rgba(180,40,40,.07);
            color: #ff9b9b;
          }

          .trade-update-inline-edit > summary::-webkit-details-marker,
          .trade-update-delete > summary::-webkit-details-marker {
            display: none;
          }

          .trade-update-delete-confirm {
            margin-top: 8px;
            padding: 10px;
            border-radius: 9px;
            border: 1px solid rgba(255,100,100,.18);
            background: rgba(180,40,40,.045);
          }

          .trade-update-delete-confirm p {
            margin: 0 0 8px;
            color: #d8dadd;
            font-size: 11px;
            line-height: 1.7;
          }

          .gt-theme-light .trade-update-success {
            color: #247a4e !important;
            background: #eaf7f0 !important;
            border-color: #bde4cf !important;
          }

          .gt-theme-light .trade-update-inline-edit > summary {
            color: #2f7f86 !important;
            background: #f4f8f8 !important;
            border-color: #cbdede !important;
          }

          .gt-theme-light .trade-update-delete > summary {
            color: #b33f4c !important;
            background: #fff0f1 !important;
            border-color: #efc3c8 !important;
          }

          .gt-theme-light .trade-update-delete-confirm {
            background: #fff7f7 !important;
            border-color: #efd0d3 !important;
          }

          .gt-theme-light .trade-update-delete-confirm p {
            color: #6b5154 !important;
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

          .gt-theme-light .trade-updates {
            background: #ffffff !important;
            border-color: color-mix(in srgb, var(--trade-accent) 34%, #dce7e7) !important;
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
          /* ADMIN TRADING — match trainee light-theme field colors */
          .gt-shell.gt-theme-light
          .trading-page
          .trade-box span {
            color: #8a6d16 !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-box strong {
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-box.target strong {
            color: #247a4e !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-box.stop strong {
            color: #b33f4c !important;
          }

          .gt-shell.gt-theme-light
          .trading-page
          .trade-box .currency-dollar,
          .gt-shell.gt-theme-light
          .trading-page
          .trade-box strong .currency-dollar {
            color: #e1b72c !important;
          }


          /* DESKTOP ONLY — preserve existing iPad/tablet/mobile rules exactly */
          @media
            (min-width: 1100px)
            and (max-width: 1899px)
            and (hover: hover)
            and (pointer: fine) {
            .trades-grid {
              grid-template-columns:
                repeat(3, minmax(0, 1fr)) !important;
            }
          }

          @media
            (min-width: 1900px)
            and (hover: hover)
            and (pointer: fine) {
            .trades-grid {
              grid-template-columns:
                repeat(4, minmax(0, 1fr)) !important;
            }
          }



          /* =========================================================
             ADMIN MOBILE TRADING — MATCH TRAINEE MOBILE LAYOUT
             - clear company header + favorite
             - achieved chart/contract targets full-width
             - main details two per row
             - chart targets two per row
             - contract targets two per row
             - risk: stop loss + expected profit in one row
             ========================================================= */
          @media (max-width: 560px) {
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

            .gt-shell .trading-page .trade-title-text {
              min-width: 0 !important;
              flex: 1 1 auto !important;
              text-align: right !important;
            }

            .gt-shell .trading-page .trade-symbol {
              font-size: 27px !important;
              line-height: 1.1 !important;
              white-space: nowrap !important;
              overflow: hidden !important;
              text-overflow: ellipsis !important;
            }

            .gt-shell .trading-page .trade-company {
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

            .gt-shell .trading-page .trade-favorite-button,
            .gt-shell .trading-page .trade-favorite-button:hover,
            .gt-shell .trading-page .trade-favorite-button:focus,
            .gt-shell .trading-page .trade-favorite-button:active,
            .gt-shell .trading-page .trade-favorite-button.active {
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
            .trade-grid
            > .trade-box span,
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
            .trade-grid
            > .trade-box strong,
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

        {resolvedSearchParams.trade_closed === "1" ? (
          <div
            style={{
              marginBottom: 14,
              padding: "12px 16px",
              borderRadius: 14,
              border: "1px solid rgba(62,224,143,.4)",
              background: "rgba(62,224,143,.08)",
              color: "#7ef0b0",
              fontWeight: 900,
            }}
          >
            ✅ تم إغلاق الصفقة وإرسال رسالة الإغلاق.
          </div>
        ) : null}

        {resolvedSearchParams.card_saved === "1" ? (
          <div className="trade-update-success">
            ✅ تم حفظ تعديل بيانات الصفقة بنجاح.
          </div>
        ) : null}

        {resolvedSearchParams.update_sent === "1" ? (
          <div className="trade-update-success">
            ✅ تم إرسال تحديث الصفقة بنجاح.
          </div>
        ) : null}

        {resolvedSearchParams.update_edited === "1" ? (
          <div className="trade-update-success">
            ✅ تم تعديل التحديث وإعادة إرساله بنجاح.
          </div>
        ) : null}

        {resolvedSearchParams.update_deleted === "1" ? (
          <div className="trade-update-success">
            ✅ تم حذف تحديث الصفقة من المنصة بنجاح.
          </div>
        ) : null}

        <div className="trading-hero">
          <h1>{sectionIcon} {sectionTitle}</h1>
          <p>
            عرض الصفقات المنشورة على المنصة بنفس
            تصميم صفحة التداول لدى الأعضاء، مع تفاصيل
            الدخول والأهداف والنتائج الفعلية والصور.
          </p>
        </div>

        <div className="trade-kpis">
          <div className="trade-kpi total">
            <span>إجمالي الصفقات</span>
            <strong>{trades.length}</strong>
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
              {closedStats.neutral > 0
                ? ` · ${closedStats.neutral} بلا نتيجة`
                : ""}
            </small>
          </div>
        </div>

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
              {trades.length}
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
              {closedTrades.length}
            </span>
          </Link>
        </nav>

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
                      ? "لا توجد صفقات مغلقة حاليًا"
                      : isStockSection
                        ? "لا توجد صفقات أسهم حاليًا"
                        : "لا توجد صفقات منشورة حاليًا"}
              </strong>
              {tradeFilter === "all"
                ? "عند نشر صفقة للأعضاء من إدارة الصفقات ستظهر هنا مباشرة."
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
                tradeUpdates.map((note) => ({
                  id: `note:${note.id}`,
                  rawId: String(note.id),
                  source: "note",
                  title: "📝 تحديث المدربة",
                  text: note.note,
                  created_at: note.created_at,
                  alert_type: null,
                }));

              const alertTimeline:
                TradeTimelineUpdate[] =
                symbolAlerts.map((alert) => ({
                  id: `alert:${alert.id}`,
                  rawId: String(alert.id),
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
                }));

              const combinedTradeUpdates =
                [
                  ...noteTimeline,
                  ...alertTimeline,
                ].sort(
                  (a, b) =>
                    updateTimeValue(b.created_at) -
                    updateTimeValue(a.created_at)
                );

              const latestTradeUpdate =
                combinedTradeUpdates[0] ||
                null;

              const olderTradeUpdates =
                combinedTradeUpdates.slice(1);

              const previousUpdatesCount =
                olderTradeUpdates.length +
                (trade.notes ? 1 : 0);

              const latestChartAchievement =
                latestTargetAchievementByKind(
                  trade,
                  "chart"
                );

              const latestContractAchievement =
                latestTargetAchievementByKind(
                  trade,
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

                      <div className="trade-title-text">
                        <div className="trade-symbol">
                          {trade.symbol}
                        </div>

                        {trade.company_name ? (
                          <div className="trade-company">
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
                          className={`trade-favorite-button ${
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
                              {targetAchievementLabel(
                                latestChartAchievement
                              )}
                            </span>
                          ) : (
                            <span
                              className="trade-head-status-placeholder"
                              aria-hidden="true"
                            />
                          )}

                          {latestContractAchievement ? (
                            <span className="status-pill target-achievement-contract">
                              {targetAchievementLabel(
                                latestContractAchievement
                              )}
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

                    <form
                      action={toggleEntryStatus}
                      className="entry-status-form"
                    >
                      <input
                        type="hidden"
                        name="trade_id"
                        value={trade.id}
                      />
                      <input
                        type="hidden"
                        name="current_entry_status"
                        value={isEntryInvalid(trade) ? "invalid" : "valid"}
                      />
                      <button
                        type="submit"
                        className={`entry-status-button ${
                          isEntryInvalid(trade)
                            ? "invalid"
                            : "valid"
                        }`}
                        title="تغيير صلاحية الدخول"
                      >
                        {isEntryInvalid(trade)
                          ? ENTRY_INVALID_LABEL
                          : ENTRY_VALID_LABEL}
                      </button>
                    </form>

                    {trade.asset_type === "option" ? (

                    <span
                      className={`option-badge ${optionClass}`}
                    >
                      {optionLabel}
                    </span>

                    ) : null}
                  </div>

                  {trade.asset_type === "option" ? (
                    <div className="trade-contract-code-row">
                      <ContractCodeBadge
                        symbol={trade.symbol}
                        strike={trade.strike_price}
                        expiry={trade.expiration_date}
                        optionType={trade.option_type}
                      />
                    </div>
                  ) : null}

                  <div className="trade-quick-edit-row">
                  <details className="trade-quick-edit">
                    <summary className="trade-quick-edit-bar">
                      <span className="trade-quick-edit-label">
                        ✏️ تعديل
                      </span>
                      <TradeIdCopyButton
                        tradeId={String(trade.id)}
                      />
                      {trade.status !== "closed" &&
                  trade.status !== "stopped" ? (
                    <>
                      <QuickCloseDialog
                        tradeId={trade.id}
                        symbol={String(trade.symbol || "")}
                        isOption={trade.asset_type === "option"}
                        isQuickContract={
                          trade.asset_type === "option" &&
                          trade.trading_style === "scalp"
                        }
                        entryPrice={
                          trade.asset_type !== "option"
                            ? Number(trade.entry_price) || null
                            : trade.trading_style === "scalp"
                              ? Number(trade.entry_price) || null
                              : Number(trade.option_entry_price) || null
                        }
                        quantity={trade.quantity}
                        returnTo={basePath}
                        action={closeTradeWithResult}
                      />
                    </>
                  ) : null}
                    </summary>

                    <form
                      action={quickEditTradeCard}
                      className="trade-card-edit-form"
                    >
                      <input
                        type="hidden"
                        name="trade_id"
                        value={trade.id}
                      />

                      <div className="trade-card-edit-section">
                        <div className="trade-card-edit-section-title">
                          🏢 بيانات الصفقة الأساسية
                        </div>

                        <div className="trade-card-edit-grid">
                          <label className="trade-card-edit-field">
                            رمز الشركة
                            <input
                              className="trade-card-edit-input"
                              name="symbol"
                              defaultValue={trade.symbol}
                              required
                            />
                          </label>

                          <label className="trade-card-edit-field">
                            اسم الشركة
                            <input
                              className="trade-card-edit-input"
                              name="company_name"
                              defaultValue={
                                trade.company_name || ""
                              }
                            />
                          </label>

                          <label className="trade-card-edit-field">
                            نوع الأصل
                            <select
                              className="trade-card-edit-input"
                              name="asset_type"
                              defaultValue={
                                trade.asset_type || "option"
                              }
                            >
                              <option value="option">
                                أوبشن
                              </option>
                              <option value="stock">
                                سهم
                              </option>
                            </select>
                          </label>

                          <label className="trade-card-edit-field">
                            أسلوب التداول
                            <select
                              className="trade-card-edit-input"
                              name="trading_style"
                              defaultValue={
                                trade.trading_style ||
                                "intraday"
                              }
                            >
                              <option value="intraday">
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

                          <label className="trade-card-edit-field">
                            حالة الصفقة
                            <select
                              className="trade-card-edit-input"
                              name="status"
                              defaultValue={
                                trade.status || "waiting"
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

                          <label className="trade-card-edit-field">
                            المخاطرة
                            <select
                              className="trade-card-edit-input"
                              name="risk_level"
                              defaultValue={
                                trade.risk_level || "medium"
                              }
                            >
                              <option value="low">
                                منخفضة
                              </option>
                              <option value="medium">
                                متوسطة
                              </option>
                              <option value="high">
                                عالية
                              </option>
                            </select>
                          </label>
                        </div>
                      </div>

                      <div className="trade-card-edit-section">
                        <div className="trade-card-edit-section-title">
                          💵 الدخول والعقد
                        </div>

                        <div className="trade-card-edit-grid">
                          <label className="trade-card-edit-field">
                            {trade.asset_type === "option" ? "سعر دخول الشارت" : "سعر الدخول"}
                            <input
                              className="trade-card-edit-input"
                              type="number"
                              step="any"
                              name="entry_price"
                              defaultValue={
                                trade.entry_price ?? ""
                              }
                            />
                          </label>

                          <label className="trade-card-edit-field">
                            منطقة الدخول
                            <input
                              className="trade-card-edit-input"
                              name="entry_zone"
                              defaultValue={
                                trade.entry_zone || ""
                              }
                            />
                          </label>

                          <label className="trade-card-edit-field">
                            🟢 الدعم
                            <input
                              className="trade-card-edit-input"
                              name="support_levels"
                              placeholder="مثال: 690 / 680"
                              defaultValue={
                                trade.support_levels || ""
                              }
                            />
                          </label>

                          <label className="trade-card-edit-field">
                            🔴 المقاومة
                            <input
                              className="trade-card-edit-input"
                              name="resistance_levels"
                              placeholder="مثال: 710 / 720"
                              defaultValue={
                                trade.resistance_levels || ""
                              }
                            />
                          </label>

                          <label
                            className="trade-card-edit-field"
                            style={trade.asset_type === "option" ? undefined : { display: "none" }}
                          >
                            سعر دخول العقد
                            <input
                              className="trade-card-edit-input"
                              type="number"
                              step="any"
                              name="option_entry_price"
                              defaultValue={
                                trade.option_entry_price ??
                                ""
                              }
                            />
                          </label>

                          <label
                            className="trade-card-edit-field"
                            style={trade.asset_type === "option" ? undefined : { display: "none" }}
                          >
                            نوع العقد
                            <select
                              className="trade-card-edit-input"
                              name="option_type"
                              defaultValue={
                                trade.option_type || ""
                              }
                            >
                              <option value="">
                                —
                              </option>
                              <option value="call">
                                CALL
                              </option>
                              <option value="put">
                                PUT
                              </option>
                            </select>
                          </label>

                          <label
                            className="trade-card-edit-field"
                            style={trade.asset_type === "option" ? undefined : { display: "none" }}
                          >
                            Strike
                            <input
                              className="trade-card-edit-input"
                              type="number"
                              step="any"
                              name="strike_price"
                              defaultValue={
                                trade.strike_price ?? ""
                              }
                            />
                          </label>

                          <label
                            className="trade-card-edit-field"
                            style={trade.asset_type === "option" ? undefined : { display: "none" }}
                          >
                            تاريخ انتهاء العقد
                            <input
                              className="trade-card-edit-input"
                              type="date"
                              name="expiration_date"
                              defaultValue={
                                trade.expiration_date
                                  ? trade.expiration_date.slice(
                                      0,
                                      10
                                    )
                                  : ""
                              }
                            />
                          </label>

                          <label className="trade-card-edit-field">
                            {trade.asset_type === "option" ? "الكمية" : "عدد الأسهم"}
                            <input
                              className="trade-card-edit-input"
                              type="number"
                              step="1"
                              min="0"
                              name="quantity"
                              defaultValue={
                                trade.quantity ?? ""
                              }
                            />
                          </label>

                          <label className="trade-card-edit-field">
                            وقف الخسارة
                            <input
                              className="trade-card-edit-input"
                              type="number"
                              step="any"
                              name="stop_loss"
                              defaultValue={
                                trade.stop_loss ?? ""
                              }
                            />
                          </label>
                        </div>
                      </div>

                      <div className="trade-card-edit-section">
                        <div className="trade-card-edit-section-title">
                          🎯 أهداف الشارت
                        </div>

                        <div className="trade-card-edit-grid">
                          {[1, 2, 3, 4, 5, 6].map(
                            (index) => {
                              const key =
                                `chart_target_${index}` as
                                  | "chart_target_1"
                                  | "chart_target_2"
                                  | "chart_target_3"
                                  | "chart_target_4"
                                  | "chart_target_5"
                                  | "chart_target_6";

                              return (
                                <label
                                  key={key}
                                  className="trade-card-edit-field"
                                >
                                  هدف {index}
                                  <input
                                    className="trade-card-edit-input"
                                    type="number"
                                    step="any"
                                    name={key}
                                    defaultValue={
                                      trade[key] ?? ""
                                    }
                                  />
                                </label>
                              );
                            }
                          )}
                        </div>
                      </div>

                      <div
                        className="trade-card-edit-section contract"
                        style={trade.asset_type === "option" ? undefined : { display: "none" }}
                      >
                        <div className="trade-card-edit-section-title">
                          💰 أهداف العقد
                        </div>

                        <div className="trade-card-edit-grid">
                          {[1, 2, 3, 4, 5, 6].map(
                            (index) => {
                              const key =
                                `contract_target_${index}` as
                                  | "contract_target_1"
                                  | "contract_target_2"
                                  | "contract_target_3"
                                  | "contract_target_4"
                                  | "contract_target_5"
                                  | "contract_target_6";

                              return (
                                <label
                                  key={key}
                                  className="trade-card-edit-field"
                                >
                                  هدف {index}
                                  <input
                                    className="trade-card-edit-input"
                                    type="number"
                                    step="any"
                                    name={key}
                                    defaultValue={
                                      trade[key] ?? ""
                                    }
                                  />
                                </label>
                              );
                            }
                          )}
                        </div>
                      </div>

                      <div className="trade-card-edit-section">
                        <div className="trade-card-edit-section-title">
                          📈 التوقعات والنتيجة
                        </div>

                        <div className="trade-card-edit-grid">
                          <label className="trade-card-edit-field">
                            نسبة النجاح %
                            <input
                              className="trade-card-edit-input"
                              type="number"
                              min="0"
                              max="100"
                              step="any"
                              name="expected_success_rate"
                              defaultValue={
                                trade.expected_success_rate ??
                                ""
                              }
                            />
                          </label>

                          <label className="trade-card-edit-field">
                            متوسط الربح المتوقع
                            <input
                              className="trade-card-edit-input"
                              name="expected_profit"
                              defaultValue={
                                trade.expected_profit || ""
                              }
                            />
                          </label>

                          <label className="trade-card-edit-field">
                            سعر الخروج الفعلي
                            <input
                              className="trade-card-edit-input"
                              type="number"
                              step="any"
                              name="actual_exit_price"
                              defaultValue={
                                trade.actual_exit_price ??
                                ""
                              }
                            />
                          </label>

                          <label className="trade-card-edit-field">
                            العائد المحقق %
                            <input
                              className="trade-card-edit-input"
                              type="number"
                              step="any"
                              name="realized_return_percent"
                              defaultValue={
                                trade.realized_return_percent ??
                                ""
                              }
                            />
                          </label>

                          <label className="trade-card-edit-field">
                            الربح/الخسارة المحققة
                            <input
                              className="trade-card-edit-input"
                              type="number"
                              step="any"
                              name="realized_profit_loss"
                              defaultValue={
                                trade.realized_profit_loss ??
                                ""
                              }
                            />
                          </label>

                          <label className="trade-card-edit-field">
                            سبب الإغلاق
                            <select
                              className="trade-card-edit-input"
                              name="close_reason"
                              defaultValue={
                                trade.close_reason || ""
                              }
                            >
                              <option value="">
                                —
                              </option>
                              <option value="target">
                                تحقق هدف
                              </option>
                              <option value="stop_loss">
                                وقف خسارة
                              </option>
                              <option value="plan_end">
                                انتهاء الخطة
                              </option>
                              <option value="manual_exit">
                                خروج يدوي
                              </option>
                            </select>
                          </label>

                          <label className="trade-card-edit-field">
                            تاريخ/وقت الإغلاق
                            <input
                              className="trade-card-edit-input"
                              type="datetime-local"
                              name="closed_at"
                              defaultValue={
                                trade.closed_at
                                  ? trade.closed_at
                                      .slice(0, 16)
                                  : ""
                              }
                            />
                          </label>
                        </div>
                      </div>

                      <div className="trade-card-edit-section">
                        <div className="trade-card-edit-section-title">
                          📝 الملاحظات
                        </div>

                        <label className="trade-card-edit-field">
                          ملاحظات الصفقة
                          <textarea
                            className="trade-card-edit-input trade-card-edit-textarea"
                            name="notes"
                            defaultValue={
                              trade.notes || ""
                            }
                          />
                        </label>
                      </div>

                      <div className="trade-card-edit-section">
                        <div className="trade-card-edit-section-title">
                          🖼️ مسارات الصور
                        </div>

                        <div className="trade-card-edit-grid">
                          <label className="trade-card-edit-field">
                            شعار الشركة
                            <input
                              className="trade-card-edit-input"
                              name="company_logo_path"
                              defaultValue={
                                trade.company_logo_path ||
                                ""
                              }
                            />
                          </label>

                          <label className="trade-card-edit-field">
                            صورة الشارت
                            <input
                              className="trade-card-edit-input"
                              name="chart_image_path"
                              defaultValue={
                                trade.chart_image_path ||
                                ""
                              }
                            />
                          </label>

                          <label
                            className="trade-card-edit-field"
                            style={trade.asset_type === "option" ? undefined : { display: "none" }}
                          >
                            صورة العقد
                            <input
                              className="trade-card-edit-input"
                              name="contract_image_path"
                              defaultValue={
                                trade.contract_image_path ||
                                ""
                              }
                            />
                          </label>
                        </div>
                      </div>

                      <label className="trade-card-edit-check">
                        <input
                          type="checkbox"
                          name="send_to_site"
                          defaultChecked={
                            Boolean(
                              trade.send_to_site
                            )
                          }
                        />
                        <span>
                          نشر الصفقة في المنصة
                        </span>
                      </label>

                      <div className="trade-card-edit-footer">
                        <AdminActionButton
                          variant="gold"
                          pendingText="جاري الحفظ..."
                        >
                          💾 حفظ جميع التعديلات
                        </AdminActionButton>
                      </div>
                    </form>
                  </details>
                  </div>

                  <div className="trade-body">
                    <div className="trade-grid">
                      <div className="trade-box">
                        <span>سعر الدخول</span>
                        <strong>
                          <DollarPrice value={trade.entry_price} />
                        </strong>
                      </div>

                      <div className="trade-box">
                        <span>منطقة الدخول</span>
                        <strong>
                          <DollarRange value={trade.entry_zone} />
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
                            <strong>
                              {formatExpiry(
                                trade.expiration_date
                              )}
                            </strong>
                          </div>

                          <div className="trade-box">
                            <span>المخاطرة</span>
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
                          className={`trade-box target chart-target ${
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
                          <strong>
                            <DollarPrice value={trade.chart_target_1} />
                          </strong>
                        </div>

                        <div
                          className={`trade-box target chart-target ${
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
                          <strong>
                            <DollarPrice value={trade.chart_target_2} />
                          </strong>
                        </div>

                        <div
                          className={`trade-box target chart-target ${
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
                          <strong>
                            <DollarPrice value={trade.chart_target_3} />
                          </strong>
                        </div>

                        <div
                          className={`trade-box target chart-target ${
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
                          <strong>
                            <DollarPrice value={trade.chart_target_4} />
                          </strong>
                        </div>

                        <div
                          className={`trade-box target chart-target ${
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
                          <strong>
                            <DollarPrice value={trade.chart_target_5} />
                          </strong>
                        </div>

                        <div
                          className={`trade-box target chart-target ${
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
                          <strong>
                            <DollarPrice value={trade.chart_target_6} />
                          </strong>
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
                        className={`trade-box target contract-target ${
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
                              <strong>
                                <DollarPrice value={trade.contract_target_1} />
                              </strong>
                            </div>

                            <div
                        className={`trade-box target contract-target ${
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
                              <strong>
                                <DollarPrice value={trade.contract_target_2} />
                              </strong>
                            </div>

                            <div
                        className={`trade-box target contract-target ${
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
                              <strong>
                                <DollarPrice value={trade.contract_target_3} />
                              </strong>
                            </div>

                            <div
                        className={`trade-box target contract-target ${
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
                              <strong>
                                <DollarPrice value={trade.contract_target_4} />
                              </strong>
                            </div>

                            <div
                        className={`trade-box target contract-target ${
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
                              <strong>
                                <DollarPrice value={trade.contract_target_5} />
                              </strong>
                            </div>

                            <div
                        className={`trade-box target contract-target ${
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
                              <strong>
                                <DollarPrice value={trade.contract_target_6} />
                              </strong>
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
                            <DollarPrice value={trade.stop_loss} />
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
                                {trade.option_entry_price ?? "—"}
                              </strong>
                            </div>
                          ) : (
                            <div className="trade-result-box">
                              <span>سعر دخول السهم</span>
                              <strong>
                                {trade.entry_price ?? "—"}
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
                                {latestTradeUpdate.title}
                              </div>
                            </>
                          ) : null}

                          <div className="trade-update-text">
                            {latestTradeUpdate.text}
                          </div>

                          {latestTradeUpdate.source ===
                          "note" ? (
                          <div className="trade-update-inline-actions">
                            <details className="trade-update-inline-edit">
                              <summary>✏️ تعديل</summary>

                              <form
                                action={editTradeUpdate}
                                className="trade-update-form"
                              >
                                <input
                                  type="hidden"
                                  name="trade_id"
                                  value={trade.id}
                                />
                                <input
                                  type="hidden"
                                  name="note_id"
                                  value={latestTradeUpdate.rawId}
                                />
                                <input
                                  type="hidden"
                                  name="return_to"
                                  value={`${basePath}?update_edited=1`}
                                />

                                <label
                                  htmlFor={`trade-update-inline-edit-${trade.id}`}
                                >
                                  تعديل آخر تحديث محفوظ
                                </label>

                                <textarea
                                  id={`trade-update-inline-edit-${trade.id}`}
                                  name="trade_note"
                                  defaultValue={latestTradeUpdate.text}
                                  required
                                />

                                <div className="trade-update-form-actions">
                                  <AdminActionButton
                                    variant="gold"
                                    pendingText="جاري حفظ التعديل..."
                                  >
                                    💾 حفظ وإعادة الإرسال
                                  </AdminActionButton>
                                </div>
                              </form>
                            </details>

                            <details className="trade-update-delete">
                              <summary>🗑️ حذف</summary>

                              <div className="trade-update-delete-confirm">
                                <p>
                                  سيتم حذف هذا التحديث من المنصة فقط، ولن يتم حذف رسالة Telegram السابقة.
                                </p>

                                <form action={deleteTradeUpdate}>
                                  <input
                                    type="hidden"
                                    name="trade_id"
                                    value={trade.id}
                                  />
                                  <input
                                    type="hidden"
                                    name="note_id"
                                    value={String(latestTradeUpdate.id)}
                                  />
                                  <input
                                    type="hidden"
                                    name="return_to"
                                    value={`${basePath}?update_deleted=1`}
                                  />

                                  <AdminActionButton
                                    variant="danger"
                                    pendingText="جاري حذف التحديث..."
                                  >
                                    🗑️ تأكيد الحذف
                                  </AdminActionButton>
                                </form>
                              </div>
                            </details>
                          </div>
                          ) : null}
                        </div>

                        {previousUpdatesCount > 0 ? (
                          <details className="trade-update-history">
                            <summary>
                              ▾ عرض التحديثات السابقة ({previousUpdatesCount})
                            </summary>

                            <div className="trade-update-history-list">
                              {olderTradeUpdates.map((update) => (
                                <div
                                  key={update.id}
                                  className="trade-update-history-item"
                                >
                                  <time>
                                    {formatDate(update.created_at)}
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

                                  <p>{update.text}</p>
                                </div>
                              ))}

                              {trade.notes ? (
                                <div className="trade-update-history-item">
                                  <span className="trade-update-original-label">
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
                      </div>
                    ) : trade.notes ? (
                      <div className="trade-updates">
                        <div className="trade-update-latest">
                          <div className="trade-update-head">
                            <strong>
                              📝 ملاحظة الصفقة
                            </strong>
                            <span className="trade-update-time">
                              {formatDate(trade.created_at)}
                            </span>
                          </div>
                          <div className="trade-update-text">
                            {trade.notes}
                          </div>
                        </div>
                      </div>
                    ) : null}

                    <details className="trade-update-editor">
                      <summary>✏️ تحديث الصفقة</summary>

                      <form
                        action={addTradeUpdate}
                        className="trade-update-form"
                      >
                        <input
                          type="hidden"
                          name="trade_id"
                          value={trade.id}
                        />
                        <input
                          type="hidden"
                          name="return_to"
                          value={`${basePath}?update_sent=1`}
                        />

                        <label htmlFor={`trade-update-${trade.id}`}>
                          اكتب تحديثًا جديدًا لـ {trade.symbol}
                        </label>

                        <textarea
                          id={`trade-update-${trade.id}`}
                          name="trade_note"
                          placeholder="اكتب ملاحظة أو تحديث الصفقة هنا..."
                          required
                        />

                        <div className="trade-update-form-actions">
                          <AdminActionButton
                            variant="gold"
                            pendingText="جاري إرسال التحديث..."
                          >
                            📤 إرسال التحديث
                          </AdminActionButton>
                        </div>
                      </form>

                    </details>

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
      </section>
    </AppShell>
  );
}
