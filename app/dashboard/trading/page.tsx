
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
  entry_price: number | null;
  entry_zone: string | null;
  target_1: number | null;
  target_2: number | null;
  target_3: number | null;
  stop_loss: number | null;
  status: string | null;
  notes: string | null;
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
        entry_price,
        entry_zone,
        target_1,
        target_2,
        target_3,
        stop_loss,
        status,
        notes,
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

  const paths = Array.from(
    new Set(
      trades
        .flatMap((trade) => [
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

    revalidatePath(
      "/dashboard/trading"
    );
    revalidatePath(
      "/dashboard/favorites"
    );
    revalidatePath("/dashboard");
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
            gap: 16px;
          }

          .trade-card {
            overflow: hidden;
            border-radius: 18px;
            border: 1px solid rgba(216,170,25,.25);
            background:
              linear-gradient(
                180deg,
                rgba(20,22,26,.99),
                rgba(10,12,16,.99)
              );
            box-shadow:
              0 13px 30px
              rgba(0,0,0,.20);
            transition:
              transform .16s ease,
              border-color .18s ease,
              box-shadow .18s ease;
          }

          .trade-card:hover {
            transform: translateY(-2px);
            border-color: rgba(244,211,94,.50);
            box-shadow:
              0 18px 38px
              rgba(0,0,0,.27);
          }

          .trade-head {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 12px;
            padding: 16px;
            border-bottom: 1px solid rgba(255,255,255,.06);
          }

          .trade-symbol {
            color: #fff;
            font-size: 26px;
            font-weight: 1000;
            direction: ltr;
          }

          .trade-company {
            margin-top: 4px;
            color: #c9ccd2;
            font-size: 13px;
            font-weight: 800;
          }

          .trade-head-actions {
            display: flex;
            align-items: center;
            gap: 8px;
            flex: 0 0 auto;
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
            padding: 9px 10px;
            border-radius: 10px;
            border: 1px solid rgba(216,170,25,.13);
            background: rgba(216,170,25,.025);
          }

          .trade-box span {
            display: block;
            margin-bottom: 4px;
            color: #a8acb4;
            font-size: 11px;
            font-weight: 800;
          }

          .trade-box strong {
            color: #fff;
            font-size: 15px;
            font-weight: 1000;
          }

          .trade-box.stop strong {
            color: #ff8a8a;
          }

          .trade-box.target strong {
            color: #69e58c;
          }

          .trade-result {
            margin-top: 12px;
            padding: 14px;
            border-radius: 13px;
            border: 1px solid rgba(216,170,25,.24);
            background:
              linear-gradient(
                180deg,
                rgba(216,170,25,.055),
                rgba(255,255,255,.018)
              );
          }

          .trade-result-title {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            flex-wrap: wrap;
            margin-bottom: 10px;
          }

          .trade-result-title strong {
            color: #f4d35e;
            font-size: 14px;
            font-weight: 1000;
          }

          .realized-return {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 92px;
            padding: 7px 11px;
            border-radius: 999px;
            font-size: 16px;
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
            trades.map((trade) => {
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

              return (
                <article
                  key={trade.id}
                  className="trade-card"
                >
                  <div className="trade-head">
                    <div>
                      <div className="trade-symbol">
                        {trade.symbol}
                      </div>

                      {trade.company_name ? (
                        <div className="trade-company">
                          {trade.company_name}
                        </div>
                      ) : null}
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

                      <span
                        className={`status-pill ${trade.status || "waiting"}`}
                      >
                        {statusLabel(
                          trade.status
                        )}
                      </span>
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
                          {trade.entry_price ?? "—"}
                        </strong>
                      </div>

                      <div className="trade-box">
                        <span>منطقة الدخول</span>
                        <strong>
                          {trade.entry_zone || "—"}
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
                        </>
                      ) : null}

                      <div className="trade-box target">
                        <span>الهدف الأول</span>
                        <strong>
                          {trade.target_1 ?? "—"}
                        </strong>
                      </div>

                      <div className="trade-box target">
                        <span>الهدف الثاني</span>
                        <strong>
                          {trade.target_2 ?? "—"}
                        </strong>
                      </div>

                      <div className="trade-box target">
                        <span>الهدف الثالث</span>
                        <strong>
                          {trade.target_3 ?? "—"}
                        </strong>
                      </div>

                      <div className="trade-box stop">
                        <span>وقف الخسارة</span>
                        <strong>
                          {trade.stop_loss ?? "—"}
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
                          <strong>
                            📊 النتيجة الفعلية للصفقة
                          </strong>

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

                    {trade.notes ? (
                      <div className="trade-note">
                        📝 {trade.notes}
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
