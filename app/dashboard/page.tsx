import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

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
  target_1: number | null;
  target_2: number | null;
  target_3: number | null;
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
  created_at: string | null;
};

type TradeNote = {
  id: string | number;
  trade_id: string | number;
  note: string;
  created_at: string;
};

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
      day !== 6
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


function tradeAccentClass(index: number) {
  const tones = [
    "tone-teal",
    "tone-blue",
    "tone-lemon",
    "tone-mint",
    "tone-orange",
    "tone-pink",
    "tone-purple",
  ];

  return tones[index % tones.length];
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

export default async function TraineeTradingPage() {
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
        target_1,
        target_2,
        target_3,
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
        created_at
      `)
      .eq("send_to_site", true)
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

  const tradeIds =
    trades.map((trade) =>
      String(trade.id)
    );

  const {
    data: tradeNotesData,
    error: tradeNotesError,
  } =
    tradeIds.length > 0
      ? await supabase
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

  const signedUrlMap =
    new Map<string, string>();

  if (paths.length > 0) {
    const {
      data: signedData,
      error: signedError,
    } = await supabase.storage
      .from("trade-charts")
      .createSignedUrls(paths, 60 * 60);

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

    redirect("/dashboard/trading");
  }

  const activeCount =
    trades.filter((trade) =>
      ["entered", "open"].includes(
        trade.status || ""
      )
    ).length;

  const targetCount =
    trades.filter((trade) =>
      ["target1", "target2", "target3"].includes(
        trade.status || ""
      )
    ).length;

  const closedCount =
    trades.filter((trade) =>
      ["stopped", "closed"].includes(
        trade.status || ""
      )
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
            content: "📈";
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
              repeat(4, minmax(0,1fr));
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

          .trade-kpi.closed strong {
            color: #ff8a8a;
          }

          .trades-grid {
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0,1fr));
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

          .trade-card.tone-green {
            --trade-accent: #4fd072;
            --trade-accent-soft: rgba(79,208,114,.13);
          }

          .trade-card.tone-blue {
            --trade-accent: #5b9cff;
            --trade-accent-soft: rgba(91,156,255,.13);
          }

          .trade-card.tone-purple {
            --trade-accent: #a768f5;
            --trade-accent-soft: rgba(167,104,245,.13);
          }

          .trade-card.tone-red {
            --trade-accent: #ef6262;
            --trade-accent-soft: rgba(239,98,98,.13);
          }

          .trade-card.tone-teal {
            --trade-accent: #43c7c4;
            --trade-accent-soft: rgba(67,199,196,.13);
          }

          .trade-card.tone-orange {
            --trade-accent: #f2a94b;
            --trade-accent-soft: rgba(242,169,75,.13);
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
            padding: 14px 16px;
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

          .risk-value {
            justify-content: flex-start !important;
            text-align: right;
            direction: rtl;
            padding-right: 12px;
          }

          .trade-head-actions {
            display: flex;
            flex-direction: row-reverse;
            align-items: center;
            gap: 9px;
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
            color: #ff9ca3 !important;
            background: rgba(185,45,55,.12);
            border: 1px solid rgba(255,110,120,.32);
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
            padding: 12px 13px;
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

          .trade-update-text {
            color: #f3f4f6;
            font-size: 14px;
            line-height: 1.8;
            font-weight: 800;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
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

          /* Different, richer pastel banner for each trade card */
          .gt-theme-light .trade-card.tone-teal {
            --trade-accent: #329ea6;
            --trade-accent-soft: rgba(50,158,166,.26);
            --trade-banner-a: #9edadd;
            --trade-banner-b: #74c6cb;
          }

          .gt-theme-light .trade-card.tone-blue {
            --trade-accent: #5b8fc6;
            --trade-accent-soft: rgba(91,143,198,.25);
            --trade-banner-a: #b8d5ee;
            --trade-banner-b: #8ebbe0;
          }

          .gt-theme-light .trade-card.tone-lemon {
            --trade-accent: #a9ad43;
            --trade-accent-soft: rgba(169,173,67,.25);
            --trade-banner-a: #e6e99a;
            --trade-banner-b: #d5db73;
          }

          .gt-theme-light .trade-card.tone-mint {
            --trade-accent: #62a980;
            --trade-accent-soft: rgba(98,169,128,.25);
            --trade-banner-a: #bce0c9;
            --trade-banner-b: #91cba7;
          }

          .gt-theme-light .trade-card.tone-orange {
            --trade-accent: #d08b46;
            --trade-accent-soft: rgba(208,139,70,.25);
            --trade-banner-a: #f1c996;
            --trade-banner-b: #e9ad69;
          }

          .gt-theme-light .trade-card.tone-pink {
            --trade-accent: #bf6f8b;
            --trade-accent-soft: rgba(191,111,139,.25);
            --trade-banner-a: #e9b7c8;
            --trade-banner-b: #d98da7;
          }

          .gt-theme-light .trade-card.tone-purple {
            --trade-accent: #8a73b8;
            --trade-accent-soft: rgba(138,115,184,.25);
            --trade-banner-a: #d4c4ea;
            --trade-banner-b: #b7a0d8;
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
            width: 40px;
            height: 40px;
            min-width: 40px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 0 !important;
            margin: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
            outline: 0 !important;
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            box-shadow: none !important;
            color: rgba(255,255,255,.90);
            font-size: 30px;
            font-weight: 900;
            line-height: 1;
            cursor: pointer;
            transition:
              transform .14s ease,
              color .18s ease;
          }

          .trade-banner-star:hover {
            transform: scale(1.08);
            color: #fff;
          }

          .trade-banner-star:active {
            transform: scale(.96);
          }

          .trade-banner-star.active {
            color: #f4d35e;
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


          /* DESKTOP ONLY — preserve existing iPad/tablet/mobile rules exactly */
          @media
            (min-width: 1100px)
            and (max-width: 1499px)
            and (hover: hover)
            and (pointer: fine) {
            .trades-grid {
              grid-template-columns:
                repeat(3, minmax(0, 1fr)) !important;
            }
          }

          @media
            (min-width: 1500px)
            and (hover: hover)
            and (pointer: fine) {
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
            display: grid;
            grid-template-columns: 34px minmax(0, 1fr);
            align-items: center;
            column-gap: 12px;
            overflow: hidden;
          }

          .gt-shell .trading-page .trade-avatar {
            width: 34px;
            height: 34px;
            border-radius: 10px;
            grid-column: 1;
            justify-self: end;
            transform: none !important;
          }

          .gt-shell .trading-page .trade-avatar img {
            width: 100%;
            height: 100%;
            object-fit: contain;
            padding: 3px;
            box-sizing: border-box;
          }

          .gt-shell .trading-page .trade-title-text {
            min-width: 0;
            max-width: 100%;
            overflow: hidden;
            padding-inline: 0 2px;
            grid-column: 2;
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

          .gt-shell .trading-page .trade-symbol {
            padding-right: 1px;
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
              gap: 16px;
            }

            .gt-shell .trading-page .trade-head {
              gap: 8px;
              padding: 12px 10px;
            }

            .gt-shell .trading-page .trade-title-wrap {
              grid-template-columns: 32px minmax(0, 1fr);
              column-gap: 12px;
            }

            .gt-shell .trading-page .trade-avatar {
              width: 32px;
              height: 32px;
              transform: none !important;
            }

            .gt-shell .trading-page .trade-title-text {
              padding-inline: 0 2px;
            }

            .gt-shell .trading-page .trade-symbol {
              font-size: 18px !important;
              padding-inline-start: 0;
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

            .gt-shell .trading-page .trade-head-actions {
              flex-direction: row-reverse;
              gap: 8px;
            }

            .gt-shell .trading-page .trade-banner-star {
              width: 38px;
              height: 38px;
              min-width: 38px;
              font-size: 28px;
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
             V9 HEADER — MATCH REFERENCE IMAGE
             Left: logo + favorite star below it
             Center: trade status
             Right: symbol + company
             ========================================================= */
          .trade-head.trade-head-v8 {
            display: grid !important;
            grid-template-columns: 52px 112px minmax(0, 1fr);
            align-items: center;
            column-gap: 12px;
            min-height: 92px;
            padding: 14px 16px !important;
          }

          .trade-head-v8 .trade-head-left {
            grid-column: 1;
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            justify-content: center;
            gap: 5px;
            min-width: 0;
          }

          .trade-head-v8 .trade-head-center {
            grid-column: 2;
            display: flex;
            align-items: center;
            justify-content: center;
            min-width: 0;
          }

          .trade-head-v8 .trade-head-right {
            grid-column: 3;
            display: flex;
            align-items: center;
            justify-content: flex-end;
            min-width: 0;
            text-align: right;
          }

          .trade-head-v8 .trade-avatar {
            width: 42px !important;
            height: 42px !important;
            min-width: 42px !important;
            flex: 0 0 42px !important;
            border-radius: 11px !important;
            transform: none !important;
            box-shadow: 0 0 0 1px rgba(255,255,255,.10);
          }

          .trade-head-v8 .trade-avatar img {
            padding: 3px !important;
          }

          .trade-head-v8 .trade-avatar-placeholder {
            visibility: hidden;
          }

          .trade-head-v8 .trade-favorite-form-v8 {
            width: 42px;
            margin: 0 !important;
            display: flex;
            align-items: center;
            justify-content: center;
          }

          .trade-head-v8 .trade-banner-star-v8 {
            width: 28px !important;
            height: 28px !important;
            min-width: 28px !important;
            padding: 0 !important;
            margin: 0 !important;
            display: inline-flex !important;
            align-items: center;
            justify-content: center;
            font-size: 25px !important;
            line-height: 1 !important;
            transform: none !important;
          }

          .trade-head-v8 .trade-status-pill-v8 {
            position: absolute !important;
            left: 53% !important;
            right: auto !important;
            top: auto !important;
            bottom: 10px !important;
            transform: translateX(-50%) !important;
            margin: 0 !important;
            pointer-events: auto !important;
            z-index: 3 !important;
            white-space: nowrap !important;
            width: max-content !important;
            max-width: 52% !important;
            text-align: center !important;
          }

          .trade-head-v8 .trade-banner-name-v8 {
            width: 100%;
            min-width: 0;
            margin: 0 !important;
            padding: 0 !important;
            text-align: right !important;
          }

          .trade-head-v8 .trade-banner-symbol-v8 {
            display: block;
            width: 100%;
            min-width: 0;
            margin: 0 !important;
            padding: 0 !important;
            color: #fff;
            font-size: 27px !important;
            line-height: 1.02 !important;
            font-weight: 1000 !important;
            direction: ltr;
            text-align: right !important;
            white-space: nowrap !important;
            overflow: visible !important;
            text-overflow: clip !important;
            transform: none !important;
          }

          .trade-head-v8 .trade-banner-company-v8 {
            display: block;
            width: 100%;
            min-width: 0;
            margin-top: 4px !important;
            padding: 0 !important;
            text-align: right !important;
            white-space: nowrap !important;
            overflow: hidden;
            text-overflow: ellipsis;
            font-size: 13px !important;
            line-height: 1.25 !important;
          }

          @media
            (min-width: 1100px)
            and (max-width: 1499px)
            and (hover: hover)
            and (pointer: fine) {
            .trade-head.trade-head-v8 {
              grid-template-columns: 48px 104px minmax(0, 1fr);
              column-gap: 10px;
              padding: 13px 14px !important;
              min-height: 88px;
            }

            .trade-head-v8 .trade-avatar {
              width: 40px !important;
              height: 40px !important;
              min-width: 40px !important;
              flex-basis: 40px !important;
            }

            .trade-head-v8 .trade-favorite-form-v8 {
              width: 40px;
            }

            .trade-head-v8 .trade-banner-star-v8 {
              width: 27px !important;
              height: 27px !important;
              min-width: 27px !important;
              font-size: 24px !important;
            }

            .trade-head-v8 .trade-status-pill-v8 {
              min-width: 90px !important;
              max-width: 104px !important;
              font-size: 9.5px !important;
              padding: 7px 8px !important;
            }

            .trade-head-v8 .trade-banner-symbol-v8 {
              font-size: 24px !important;
            }

            .trade-head-v8 .trade-banner-company-v8 {
              font-size: 12px !important;
            }
          }

          @media (max-width: 560px) {
            .trade-head.trade-head-v8 {
              grid-template-columns: 44px 90px minmax(0, 1fr);
              column-gap: 8px;
              min-height: 82px;
              padding: 12px 10px !important;
            }

            .trade-head-v8 .trade-avatar {
              width: 36px !important;
              height: 36px !important;
              min-width: 36px !important;
              flex-basis: 36px !important;
            }

            .trade-head-v8 .trade-favorite-form-v8 {
              width: 36px;
            }

            .trade-head-v8 .trade-banner-star-v8 {
              width: 24px !important;
              height: 24px !important;
              min-width: 24px !important;
              font-size: 22px !important;
            }

            .trade-head-v8 .trade-status-pill-v8 {
              min-width: 82px !important;
              max-width: 90px !important;
              font-size: 8px !important;
              padding: 6px 6px !important;
            }

            .trade-head-v8 .trade-banner-symbol-v8 {
              font-size: 20px !important;
            }

            .trade-head-v8 .trade-banner-company-v8 {
              font-size: 10.5px !important;
            }
          }

            .trade-head-v8 .trade-banner-symbol-v8 {
              font-size: 17px !important;
            }

            .trade-head-v8 .trade-status-pill-v8 {
              min-width: 76px !important;
              max-width: 96px !important;
              font-size: 8px !important;
            }
          }


          /* =========================================================
             V10 FINAL HEADER TUNING
             - status exactly centered in the whole card
             - GOOGL nudged slightly left
             - Arabic company name centered under GOOGL
             ========================================================= */

          .trade-head.trade-head-v8 {
            position: relative !important;
          }

          /* Center "تم الدخول / تحقق الهدف..." relative to the whole header,
             not relative to the grid column. */
          .trade-head-v8 .trade-head-center {
            position: absolute !important;
            left: 50% !important;
            top: 50% !important;
            transform: translate(-50%, -50%) !important;
            z-index: 5;
            width: auto !important;
            min-width: 0 !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            pointer-events: none;
          }

          .trade-head-v8 .trade-status-pill-v8 {
            margin: 0 !important;
            pointer-events: auto;
          }

          /* Give the ticker area enough room while the status stays centered. */
          .trade-head-v8 .trade-head-right {
            padding-left: 8px;
          }

          /* GOOGL only: move the whole name group slightly left. */
          .trade-head-v8 .trade-banner-name-google {
            width: max-content !important;
            max-width: 116px !important;
            margin-left: auto !important;
            margin-right: 0 !important;
            transform: translateX(-10px) !important;
            text-align: center !important;
          }

          .trade-head-v8
          .trade-banner-name-google
          .trade-banner-symbol-v8 {
            width: auto !important;
            text-align: center !important;
            overflow: visible !important;
            text-overflow: clip !important;
          }

          .trade-head-v8
          .trade-banner-name-google
          .trade-banner-company-v8 {
            width: 100% !important;
            text-align: center !important;
            margin-top: 4px !important;
          }

          @media
            (min-width: 1100px)
            and (max-width: 1499px)
            and (hover: hover)
            and (pointer: fine) {
            .trade-head-v8 .trade-banner-name-google {
              transform: translateX(-8px) !important;
              max-width: 108px !important;
            }
          }

          @media (max-width: 560px) {
            .trade-head-v8 .trade-banner-name-google {
              transform: translateX(-5px) !important;
              max-width: 96px !important;
            }
          }


          /* =========================================================
             V11 - AAPL + AMD ONLY
             GOOGL remains exactly as it was in V10.
             ========================================================= */

          .trade-head-v8 .trade-banner-name-aapl,
          .trade-head-v8 .trade-banner-name-amd {
            width: max-content !important;
            text-align: center !important;
            transform: translateX(-16px) !important;
          }

          .trade-head-v8
          .trade-banner-name-aapl
          .trade-banner-company-v8,
          .trade-head-v8
          .trade-banner-name-amd
          .trade-banner-company-v8 {
            width: 100% !important;
            text-align: center !important;
          }

          @media
            (min-width: 1100px)
            and (max-width: 1499px)
            and (hover: hover)
            and (pointer: fine) {
            .trade-head-v8 .trade-banner-name-aapl,
            .trade-head-v8 .trade-banner-name-amd {
              transform: translateX(-12px) !important;
            }
          }

          @media (max-width: 560px) {
            .trade-head-v8 .trade-banner-name-aapl,
            .trade-head-v8 .trade-banner-name-amd {
              transform: translateX(-8px) !important;
            }
          }


          /* =========================================================
             V12 FINAL
             - Keep AAPL / GOOGL / AMD in their current positions
             - Enlarge ticker symbols slightly
             - Center status pill exactly in the whole card header
             ========================================================= */

          .trade-head.trade-head-v8 {
            position: relative !important;
          }

          /* Exact physical center of the entire header */
          .trade-head-v8 .trade-head-center {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            height: 100% !important;
            transform: none !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            z-index: 6 !important;
            pointer-events: none !important;
          }

          .trade-head-v8 .trade-status-pill-v8 {
            position: absolute !important;
            left: 50% !important;
            right: auto !important;
            top: auto !important;
            bottom: 14px !important;
            transform: translateX(-50%) !important;
            margin: 0 !important;
            pointer-events: auto !important;
            z-index: 3 !important;
            white-space: nowrap !important;
            width: max-content !important;
            max-width: 52% !important;
            text-align: center !important;
          }

          /* Slightly larger ticker text only — no position changes */
          .trade-head-v8 .trade-banner-symbol-v8 {
            font-size: 26px !important;
          }

          @media
            (min-width: 1100px)
            and (max-width: 1499px)
            and (hover: hover)
            and (pointer: fine) {
            .trade-head-v8 .trade-banner-symbol-v8 {
              font-size: 25px !important;
            }
          }

          @media (max-width: 560px) {
            .trade-head-v8 .trade-banner-symbol-v8 {
              font-size: 21px !important;
            }
          }

          /* ===== V13 FINAL TUNING ===== */

          /* حالة الصفقة: أسفل الهيدر وفي المنتصف مع ميل بسيط لليمين */
          .trade-head-v8 .trade-status-pill-v8 {
            position: absolute !important;
            left: 53% !important;
            right: auto !important;
            top: auto !important;
            bottom: 9px !important;
            transform: translateX(-50%) !important;
            margin: 0 !important;
            pointer-events: auto !important;
            z-index: 8 !important;
            white-space: nowrap !important;
            width: max-content !important;
            max-width: 54% !important;
            text-align: center !important;
          }

          /* تصغير قيم تفاصيل الصفقة درجة بسيطة */
          .trade-box strong {
            font-size: 14px !important;
          }

          /* التاريخ و Strike أصغر بدرجة إضافية */
          .trade-box strong.expiry-value,
          .trade-box:has(> span:first-child:nth-last-child(2)) strong {
            line-height: 1.25;
          }


          /* =========================================================
             V14 FINAL TUNING
             ========================================================= */

          /* Raise ticker group slightly so it aligns better with the logo row */
          .trade-head-v8 .trade-banner-name-v8 {
            transform: translateY(-6px) !important;
          }

          /* Keep the previous horizontal positioning for AAPL / AMD / GOOGL */
          .trade-head-v8 .trade-banner-name-google {
            transform: translate(-10px, -6px) !important;
          }

          .trade-head-v8 .trade-banner-name-aapl,
          .trade-head-v8 .trade-banner-name-amd {
            transform: translate(-16px, -6px) !important;
          }

          /* Arabic company name centered exactly under ticker */
          .trade-head-v8 .trade-banner-company-v8 {
            text-align: center !important;
            width: 100% !important;
            margin-top: 4px !important;
          }

          /* Status: lower row, slightly more to the right */
          .trade-head-v8 .trade-status-pill-v8 {
            position: absolute !important;
            left: 56% !important;
            right: auto !important;
            top: auto !important;
            bottom: 9px !important;
            transform: translateX(-50%) !important;
            margin: 0 !important;
            width: max-content !important;
            max-width: 54% !important;
            text-align: center !important;
            white-space: nowrap !important;
            z-index: 8 !important;
            pointer-events: auto !important;
          }

          /* Risk badge: align to the right side of its own box */
          .trade-box:has(.risk-value) {
            align-items: stretch !important;
          }

          .risk-value {
            justify-content: flex-end !important;
            text-align: right !important;
            direction: rtl !important;
            margin-left: auto !important;
            margin-right: 0 !important;
            padding-right: 12px !important;
            padding-left: 8px !important;
          }

          @media
            (min-width: 1100px)
            and (max-width: 1499px)
            and (hover: hover)
            and (pointer: fine) {
            .trade-head-v8 .trade-banner-name-google {
              transform: translate(-8px, -5px) !important;
            }

            .trade-head-v8 .trade-banner-name-aapl,
            .trade-head-v8 .trade-banner-name-amd {
              transform: translate(-12px, -5px) !important;
            }

            .trade-head-v8 .trade-status-pill-v8 {
              left: 55% !important;
            }
          }

          @media (max-width: 560px) {
            .trade-head-v8 .trade-banner-name-google {
              transform: translate(-5px, -4px) !important;
            }

            .trade-head-v8 .trade-banner-name-aapl,
            .trade-head-v8 .trade-banner-name-amd {
              transform: translate(-8px, -4px) !important;
            }

            .trade-head-v8 .trade-status-pill-v8 {
              left: 54% !important;
            }
          }


          /* =========================================================
             V15 FINAL ALIGNMENT
             ========================================================= */

          /* ارفع AAPL / GOOGL / AMD قليلاً فقط */
          .trade-head-v8 .trade-banner-name-v8 {
            transform: translateY(-10px) !important;
          }

          .trade-head-v8 .trade-banner-name-google {
            transform: translate(-10px, -10px) !important;
          }

          .trade-head-v8 .trade-banner-name-aapl,
          .trade-head-v8 .trade-banner-name-amd {
            transform: translate(-16px, -10px) !important;
          }

          /* الاسم العربي يبقى تحت الرمز وفي منتصفه */
          .trade-head-v8 .trade-banner-company-v8 {
            width: 100% !important;
            text-align: center !important;
            margin-top: 3px !important;
          }

          /* تم الدخول / تحقق الهدف: نفس السطر السفلي لكن أكثر إلى اليمين */
          .trade-head-v8 .trade-status-pill-v8 {
            position: absolute !important;
            left: 60% !important;
            right: auto !important;
            bottom: 9px !important;
            top: auto !important;
            transform: translateX(-50%) !important;
            margin: 0 !important;
            width: max-content !important;
            max-width: 54% !important;
            white-space: nowrap !important;
            text-align: center !important;
            z-index: 8 !important;
          }

          /* محاذاة قيمة المخاطرة إلى اليمين داخل مربعها */
          .trade-box:has(.risk-value) {
            text-align: right !important;
          }

          .trade-box:has(.risk-value) .risk-value,
          .risk-value {
            display: flex !important;
            width: max-content !important;
            max-width: 100% !important;
            justify-content: flex-start !important;
            align-items: center !important;
            direction: rtl !important;
            text-align: right !important;
            margin-left: auto !important;
            margin-right: 0 !important;
            padding-right: 10px !important;
            padding-left: 10px !important;
          }

          @media
            (min-width: 1100px)
            and (max-width: 1499px)
            and (hover: hover)
            and (pointer: fine) {

            .trade-head-v8 .trade-banner-name-google {
              transform: translate(-8px, -9px) !important;
            }

            .trade-head-v8 .trade-banner-name-aapl,
            .trade-head-v8 .trade-banner-name-amd {
              transform: translate(-12px, -9px) !important;
            }

            .trade-head-v8 .trade-status-pill-v8 {
              left: 59% !important;
            }
          }

          @media (max-width: 560px) {
            .trade-head-v8 .trade-banner-name-google {
              transform: translate(-5px, -7px) !important;
            }

            .trade-head-v8 .trade-banner-name-aapl,
            .trade-head-v8 .trade-banner-name-amd {
              transform: translate(-8px, -7px) !important;
            }

            .trade-head-v8 .trade-status-pill-v8 {
              left: 57% !important;
            }
          }


          /* =========================================================
             FIX: center Arabic company name exactly under GOOGL
             ========================================================= */
          .trade-head-v8 .trade-banner-name-google {
            display: inline-flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: center !important;
            width: fit-content !important;
            max-width: none !important;
          }

          .trade-head-v8
          .trade-banner-name-google
          .trade-banner-symbol-v8 {
            width: auto !important;
            margin: 0 auto !important;
            text-align: center !important;
          }

          .trade-head-v8
          .trade-banner-name-google
          .trade-banner-company-v8 {
            width: auto !important;
            margin: 3px auto 0 !important;
            text-align: center !important;
            align-self: center !important;
          }


          /* =========================================================
             V16 — GOOGL FINAL POSITION
             نفس التصميم، فقط إصلاح موضع GOOGL وقوقل
             ========================================================= */

          /* مجموعة GOOGL تتحرك لليمين حتى لا يُقص أول حرف */
          .trade-head-v8 .trade-banner-name-google {
            display: inline-flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: center !important;
            width: fit-content !important;
            max-width: none !important;
            transform: translate(8px, -10px) !important;
          }

          /* GOOGL نفسها */
          .trade-head-v8
          .trade-banner-name-google
          .trade-banner-symbol-v8 {
            display: block !important;
            width: auto !important;
            margin: 0 auto !important;
            padding: 0 !important;
            text-align: center !important;
            align-self: center !important;
          }

          /* قوقل في منتصف GOOGL بالضبط */
          .trade-head-v8
          .trade-banner-name-google
          .trade-banner-company-v8 {
            display: block !important;
            width: 100% !important;
            margin: 3px 0 0 !important;
            padding: 0 !important;
            text-align: center !important;
            align-self: center !important;
            white-space: nowrap !important;
          }

          @media
            (min-width: 1100px)
            and (max-width: 1499px)
            and (hover: hover)
            and (pointer: fine) {
            .trade-head-v8 .trade-banner-name-google {
              transform: translate(6px, -9px) !important;
            }
          }

          @media (max-width: 560px) {
            .trade-head-v8 .trade-banner-name-google {
              transform: translate(4px, -7px) !important;
            }
          }


          /* =========================================================
             V17 — ضبط GOOGL + محاذاة مضاربة/شهرية
             ========================================================= */

          /* مضاربة في سطر، وشهرية/أسبوعية في سطر ثانٍ،
             وكل سطر متمركز فوق الآخر */
          .trade-type .trading-style-two-lines {
            display: inline-flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 1px !important;
            min-width: 72px !important;
            margin: 0 !important;
            text-align: center !important;
            line-height: 1.35 !important;
            white-space: nowrap !important;
          }

          .trade-type .trading-style-two-lines > span {
            display: block !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            text-align: center !important;
            white-space: nowrap !important;
          }

          /* تثبيت مجموعة GOOGL داخل البطاقة وعدم قص أول حرف */
          .trade-head-v8 .trade-banner-name-google {
            position: relative !important;
            left: auto !important;
            right: auto !important;
            display: inline-flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: flex-start !important;
            width: max-content !important;
            min-width: max-content !important;
            max-width: none !important;
            margin: 0 !important;
            padding: 0 4px !important;
            transform: translate(14px, -10px) !important;
            overflow: visible !important;
          }

          .trade-head-v8
          .trade-banner-name-google
          .trade-banner-symbol-v8 {
            position: static !important;
            display: block !important;
            width: max-content !important;
            min-width: max-content !important;
            max-width: none !important;
            margin: 0 auto !important;
            padding: 0 !important;
            text-align: center !important;
            overflow: visible !important;
            white-space: nowrap !important;
          }

          /* قوقل تحت GOOGL وفي منتصفها تماماً */
          .trade-head-v8
          .trade-banner-name-google
          .trade-banner-company-v8 {
            position: static !important;
            display: block !important;
            width: 100% !important;
            margin: 4px 0 0 !important;
            padding: 0 !important;
            text-align: center !important;
            align-self: center !important;
            overflow: visible !important;
            white-space: nowrap !important;
          }

          @media
            (min-width: 1100px)
            and (max-width: 1499px)
            and (hover: hover)
            and (pointer: fine) {
            .trade-head-v8 .trade-banner-name-google {
              transform: translate(12px, -9px) !important;
            }
          }

          @media (max-width: 560px) {
            .trade-head-v8 .trade-banner-name-google {
              transform: translate(6px, -7px) !important;
            }
          }

        `}</style>

        <div className="trading-hero">
          <h1>📈 التداول</h1>
          <p>
            الصفقات المنشورة على المنصة مع
            تفاصيل الدخول والأهداف ووقف الخسارة
            وحالة الصفقة وصور الشارت والعقد.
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
            <span>مغلقة / وقف</span>
            <strong>{closedCount}</strong>
          </div>
        </div>

        <div className="trades-grid">
          {trades.length === 0 ? (
            <div className="empty-trades">
              <strong>
                لا توجد صفقات منشورة حاليًا
              </strong>
              عند نشر صفقة إلى الموقع من لوحة
              المدربة ستظهر هنا مباشرة.
            </div>
          ) : (
            trades.map((trade, index) => {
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

              const latestTradeUpdate =
                tradeUpdates[0] || null;

              const olderTradeUpdates =
                tradeUpdates.slice(1);

              const previousUpdatesCount =
                olderTradeUpdates.length +
                (trade.notes ? 1 : 0);

              return (
                <article
                  key={trade.id}
                  className={`trade-card ${tradeAccentClass(
                    index
                  )}`}
                >
                  <div className="trade-head trade-head-v8">
                    <div className="trade-head-left">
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
                      ) : (
                        <div
                          className="trade-avatar trade-avatar-placeholder"
                          aria-hidden="true"
                        />
                      )}

                      <form
                        action={toggleTradeFavorite}
                        className="trade-favorite-form trade-favorite-form-v8"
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
                          className={`trade-banner-star trade-banner-star-v8 ${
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
                    </div>

                    <div className="trade-head-center">
                      <span
                        className={`status-pill trade-status-pill-v8 ${trade.status || "waiting"}`}
                      >
                        {statusLabel(
                          trade.status
                        )}
                      </span>
                    </div>

                    <div className="trade-head-right">
                      <div
                        className={`trade-banner-name trade-banner-name-v8 ${
                          trade.symbol === "GOOGL"
                            ? "trade-banner-name-google"
                            : trade.symbol === "AAPL"
                              ? "trade-banner-name-aapl"
                              : trade.symbol === "AMD"
                                ? "trade-banner-name-amd"
                                : ""
                        }`}
                      >
                        <div className="trade-banner-symbol trade-banner-symbol-v8">
                          {trade.symbol}
                        </div>

                        {trade.company_name ? (
                          <div className="trade-banner-company trade-banner-company-v8">
                            {trade.company_name}
                          </div>
                        ) : null}
                      </div>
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
                      <span className="trading-style-two-lines">
                        <span>مضاربة</span>
                        <span>
                          {trade.trading_style === "weekly"
                            ? "أسبوعية"
                            : trade.trading_style === "swing"
                              ? "شهرية"
                              : trade.trading_style === "investment"
                                ? "استثمار"
                                : "لحظية"}
                        </span>
                      </span>
                    </div>

                    <span
                      className={`option-badge ${optionClass}`}
                    >
                      {optionLabel}
                    </span>
                  </div>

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
                            <strong>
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

                      <div className="trade-box target">
                        <span>الهدف الأول</span>
                        <strong>
                          {priceWithDollar(trade.target_1)}
                        </strong>
                      </div>

                      <div className="trade-box target">
                        <span>الهدف الثاني</span>
                        <strong>
                          {priceWithDollar(trade.target_2)}
                        </strong>
                      </div>

                      <div className="trade-box target">
                        <span>الهدف الثالث</span>
                        <strong>
                          {priceWithDollar(trade.target_3)}
                        </strong>
                      </div>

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
                          الربح المتوقع
                        </span>
                        <strong>
                          {trade.expected_profit ||
                            "—"}
                        </strong>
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

                          <div className="trade-update-text">
                            {
                              latestTradeUpdate.note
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
                                (note) => (
                                  <div
                                    key={
                                      note.id
                                    }
                                    className="trade-update-history-item"
                                  >
                                    <time>
                                      {formatDate(
                                        note.created_at
                                      )}
                                    </time>

                                    <p>
                                      {
                                        note.note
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
                    </div>

                    <div className="trade-meta">
                      نُشرت:{" "}
                      {formatDate(
                        trade.created_at
                      )}
                    </div>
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
