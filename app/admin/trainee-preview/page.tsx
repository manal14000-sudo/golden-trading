import { redirect } from "next/navigation";
import { StatSplit } from "@/components/stat-split";
import { loadHomeTradeStats } from "@/lib/trading/home-stats";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { DashboardAlert } from "@/components/dashboard-alert";

export default async function TraineePreviewPage({
  searchParams,
}: {
  searchParams?: Promise<{
    section?: string;
  }>;
}) {
  const params = searchParams
    ? await searchParams
    : {};

  const requestedSection =
    params.section || "";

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
      "خطأ قراءة ملف المستخدم: " +
        profileError.message
    );
  }

  if (!profile) {
    throw new Error(
      "لم يتم العثور على ملف المستخدم."
    );
  }

  if (profile.role !== "admin") {
    redirect("/dashboard");
  }

  const {
    data: latestPlatformAlerts,
    error: latestPlatformAlertsError,
  } = await supabase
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
    .limit(50);

  if (latestPlatformAlertsError) {
    throw new Error(
      "تعذر قراءة تنبيهات المنصة: " +
        latestPlatformAlertsError.message
    );
  }

  const {
    data: trades,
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
    .order("created_at", {
      ascending: false,
    })
    .limit(50);

  if (tradesError) {
    throw new Error(
      "تعذر قراءة الصفقات: " +
        tradesError.message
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
    .eq("is_visible", true)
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

  function latestTargetStatus(
    trade: any
  ) {
    const hits: {
      label: string;
      hitAt: string;
    }[] = [];

    for (let index = 1; index <= 6; index++) {
      const chartHit =
        trade[`chart_target_${index}_hit_at`];

      if (chartHit) {
        hits.push({
          label: `تم تحقيق الهدف ${index} للشارت`,
          hitAt: chartHit,
        });
      }

      const contractHit =
        trade[`contract_target_${index}_hit_at`];

      if (contractHit) {
        hits.push({
          label: `تم تحقيق الهدف ${index} للعقد`,
          hitAt: contractHit,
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

    return hits[0].label;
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

  const homeStats = await loadHomeTradeStats(supabase);

  const totalTrades =
    trades?.length || 0;

  const waitingTrades =
    trades?.filter(
      (trade) =>
        trade.status === "waiting"
    ).length || 0;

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

  const closedTrades =
    successfulTrades + stoppedTrades;

  const successRate =
    closedTrades > 0
      ? Math.round(
          (successfulTrades / closedTrades) * 100
        )
      : 0;

  const latestTrade =
    trades && trades.length > 0
      ? trades[0]
      : null;

  const firstName =
    (
      profile.full_name ||
      user.email ||
      "المتدربة"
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
      .slice(0, 4) || [];

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "المتدربة"
      }
      role="admin"
      previewMode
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
          margin: 6px 0 0;
          color: #9fa4ad;
          font-size: 14px;
        }

        .member-active {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 7px 11px;
          border-radius: 999px;
          color: #9cf0bd;
          background: rgba(16,41,27,.82);
          border: 1px solid #235b3b;
          font-size: 12px;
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
            repeat(auto-fit,minmax(170px,1fr));
          gap: 10px;
        }

        .stat-card {
          text-align: center;
          min-height: 112px;
          padding: 15px 16px;
          border-radius: 14px;
          border: 1px solid #30333a;
          background:
            linear-gradient(
              180deg,
              rgba(22,24,29,.98),
              rgba(15,17,21,.98)
            );
        }

        .stat-card span {
          display: block;
          color: #9fa5ae;
          font-size: 12px;
          margin-bottom: 10px;
          font-weight: 800;
        }

        .stat-card strong {
          display: block;
          color: #f1cf69;
          font-size: 26px;
          line-height: 1.1;
          font-weight: 1000;
        }

        .stat-card small {
          display: block;
          margin-top: 7px;
          color: #7f858f;
          font-size: 10px;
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

        .stat-card.red strong {
          color: #ff6f7b;
        }

        .dashboard-grid {
          display: grid;
          grid-template-columns: repeat(3,minmax(0,1fr));
          gap: 12px;
        }

        .summary-card {
          min-height: 235px;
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
          gap: 12px;
          padding: 11px 0;
          border-bottom: 1px solid #272a30;
        }

        .mini-row:last-child {
          border-bottom: 0;
        }

        .mini-symbol {
          color: #f0f2f4;
          font-weight: 1000;
        }

        .mini-value {
          color: #d7d9de;
          font-size: 12px;
          text-align: left;
        }

        .empty-mini {
          color: #8e949e;
          font-size: 13px;
          padding: 22px 0;
          text-align: center;
        }

        .latest-symbol {
          margin-top: 6px;
          color: #6fe0a0;
          font-size: 21px;
          font-weight: 1000;
        }

        .latest-action {
          margin-top: 12px;
          color: #e6e8ec;
          font-size: 15px;
          font-weight: 900;
        }

        .latest-note {
          margin-top: 10px;
          padding: 8px 10px;
          border-radius: 9px;
          background: rgba(216,170,25,.08);
          color: #d8bd67;
          border: 1px solid rgba(216,170,25,.14);
          font-size: 11px;
        }

        .bottom-dashboard-grid {
          display: grid;
          grid-template-columns:
            minmax(0,2fr)
            minmax(240px,.65fr);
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

        .open-trades-table {
          width: 100%;
          min-width: 680px;
          border-collapse: collapse;
          margin-top: 8px;
        }

        .open-trades-table th {
          color: #b8bbc2;
          font-size: 11px;
          padding: 10px 8px;
          text-align: right;
          border-bottom: 1px solid #2c2f35;
        }

        .open-trades-table td {
          color: #e8eaed;
          font-size: 12px;
          padding: 11px 8px;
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

        .session-body {
          margin-top: 10px;
          color: #d8d9dd;
          line-height: 1.7;
          font-size: 13px;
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

        @media (max-width:1180px) {
          .stats-grid {
            grid-template-columns: repeat(3,minmax(0,1fr));
          }

          .dashboard-grid {
            grid-template-columns: repeat(2,minmax(0,1fr));
          }

          .dashboard-grid > div:last-child {
            grid-column: 1 / -1;
          }

          .bottom-dashboard-grid {
            grid-template-columns: 1fr;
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

          .dashboard-grid > div:last-child {
            grid-column: auto;
          }

          .summary-card {
            min-height: 0;
          }
        }
      `}</style>

      <section className="page home-dashboard">
        <div className="home-title-row">
          <div>
            <h1>الرئيسية</h1>
            <p>ملخص بسيط لأهم ما يهمك اليوم.</p>
          </div>

          <span className="member-active">
            <span className="member-dot" />
            👁️ معاينة حساب المتدربة
          </span>
        </div>

        {requestedSection ? (
          <div
            style={{
              padding: "11px 14px",
              borderRadius: 12,
              border:
                "1px solid rgba(244,211,94,.28)",
              background:
                "rgba(216,170,25,.06)",
              color: "#f4d35e",
              fontSize: 13,
              fontWeight: 900,
              lineHeight: 1.7,
            }}
          >
            👁️ المعاينة الحالية تعرض الصفحة
            الرئيسية للمتدربة. سنراجع بقية
            الأقسام وربط معاينتها واحدًا واحدًا
            أثناء الرتوش.
          </div>
        ) : null}

        <DashboardAlert
          initialAlerts={
            latestPlatformAlerts || []
          }
          href="/dashboard/alerts"
          hrefLabel="عرض التنبيهات"
        />

        <div className="stats-grid">
          {marketDirectionVisible && (
            <div
              className={`stat-card market ${
                marketDirection === "negative"
                  ? "negative"
                  : marketDirection === "neutral"
                    ? "neutral"
                    : ""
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

              <div className="market-updated">
                آخر تحديث:{" "}
                {marketDirectionUpdatedLabel}
              </div>
            </div>
          )}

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

        <div className="dashboard-grid">
          <div className="summary-card">
            <div className="summary-card-head">
              <h3>⭐ المفضلة</h3>
              <a
                className="view-all"
                href="/dashboard/favorites"
              >
                عرض الكل
              </a>
            </div>

            {favoritePreview.length === 0 ? (
              <div className="empty-mini">
                لا توجد عناصر مفضلة حاليًا.
              </div>
            ) : (
              favoritePreview.map((item) => (
                <div
                  className="mini-row"
                  key={item.id}
                >
                  <span className="mini-symbol">
                    {item.symbol}
                  </span>

                  <span className="mini-value">
                    {item.option_bias === "call"
                      ? "CALL"
                      : item.option_bias === "put"
                        ? "PUT"
                        : item.watch_status === "near_support"
                          ? "قرب الدعم"
                          : item.watch_status === "near_resistance"
                            ? "قرب المقاومة"
                            : "تحت المراقبة"}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="summary-card">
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
                  <span className="mini-symbol">
                    {item.symbol}
                  </span>

                  <span className="mini-value">
                    👀{" "}
                    {item.important_level ||
                      item.note ||
                      "تحت المراقبة"}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="summary-card latest">
            <div className="summary-card-head">
              <h3>🕘 آخر تحديث</h3>
            </div>

            {latestTrade ? (
              <>
                <div className="latest-symbol">
                  {latestTrade.symbol}
                  {latestTrade.option_type
                    ? ` — ${latestTrade.option_type.toUpperCase()}`
                    : ""}
                </div>

                <div className="latest-action">
                  {statusLabel(
                    latestTrade.status
                  )}
                </div>

                <div className="latest-note">
                  {latestTrade.notes ||
                    "تم تحديث بيانات الصفقة مؤخرًا."}
                </div>
              </>
            ) : (
              <div className="empty-mini">
                لا توجد تحديثات حاليًا.
              </div>
            )}
          </div>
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
                        <span
                          className={
                            trade.option_type === "put"
                              ? "trade-put"
                              : "trade-call"
                          }
                        >
                          {trade.symbol}
                          {trade.option_type
                            ? ` - ${trade.option_type.toUpperCase()}`
                            : ""}
                        </span>
                      </td>

                      <td>
                        {trade.entry_price ?? "—"}
                      </td>

                      <td>
                        {trade.stop_loss ?? "—"}
                      </td>

                      <td>
                        <div
                          style={{
                            display: "grid",
                            gap: 4,
                            minWidth: 180,
                          }}
                        >
                          <div>
                            <span
                              style={{
                                color: "#f4d35e",
                                fontWeight: 900,
                              }}
                            >
                              🎯 الشارت:
                            </span>{" "}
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
                          </div>

                          <div>
                            <span
                              style={{
                                color: "#6ee7b7",
                                fontWeight: 900,
                              }}
                            >
                              💰 العقد:
                            </span>{" "}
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
                          </div>
                        </div>
                      </td>

                      <td>
                        {latestTargetStatus(trade) ||
                          statusLabel(trade.status)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="session-card">
            <div>
              <h3>جلسة Zoom القادمة</h3>

              <div className="session-body">
                جلسة التحليل الأسبوعية / بث مباشر.
                عند إضافة جلسة من الأكاديمية
                ستظهر تفاصيلها هنا.
              </div>
            </div>

            <span className="session-tag">
              قريبًا
            </span>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
