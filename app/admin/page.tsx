import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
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
    .select(
      "setting_key, setting_value"
    )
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
    successfulTrades +
    stoppedTrades;

  const successRate =
    closedTrades > 0
      ? Math.round(
          (successfulTrades /
            closedTrades) *
            100
        )
      : 0;

  const latestTrade =
    trades && trades.length > 0
      ? trades[0]
      : null;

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
              clamp(
                30px,
                3vw,
                40px
              );
            font-weight: 1000;
          }

          .admin-header p {
            margin: 7px 0 0;
            color: #aeb3bc;
            font-size: 14px;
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
            font-size: 12px;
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
                auto-fit,
                minmax(165px, 1fr)
              );
            gap: 12px;
          }

          .admin-stat {
            min-height: 105px;
            padding: 16px;
            box-sizing: border-box;
            border-radius: 15px;
            border:
              1px solid
              rgba(216,170,25,.18);
            background:
              radial-gradient(
                circle at 85% 10%,
                rgba(216,170,25,.07),
                transparent 35%
              ),
              linear-gradient(
                180deg,
                #17191f,
                #101217
              );
          }

          .admin-stat span {
            display: block;
            color: #aab0b9;
            font-size: 12px;
            font-weight: 900;
            margin-bottom: 10px;
          }

          .admin-stat strong {
            display: block;
            color: #f4d35e;
            font-size: 27px;
            line-height: 1.1;
            font-weight: 1000;
          }

          .admin-stat small {
            display: block;
            margin-top: 6px;
            color: #777d86;
            font-size: 10px;
          }

          .admin-stat.green strong {
            color: #69e58c;
          }

          .admin-stat.red strong {
            color: #ff6f7b;
          }

          .admin-stat.market-negative strong {
            color: #ff6f7b;
          }

          .admin-stat.market-neutral strong {
            color: #f4d35e;
          }

          .admin-market-updated {
            margin-top: 7px;
            color: #8e949e;
            font-size: 9px;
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
            min-height: 52px;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            padding: 9px 12px;
            box-sizing: border-box;
            border-radius: 12px;
            border:
              1px solid
              rgba(216,170,25,.26);
            background:
              rgba(216,170,25,.055);
            color: #f4d35e;
            text-decoration: none;
            font-size: 13px;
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
              rgba(216,170,25,.11);
            border-color:
              rgba(244,211,94,.62);
          }

          .admin-summary-grid {
            display: grid;
            grid-template-columns:
              repeat(
                3,
                minmax(0, 1fr)
              );
            gap: 14px;
          }

          .admin-summary-card,
          .admin-open-card {
            border-radius: 17px;
            border:
              1px solid
              rgba(216,170,25,.18);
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
            min-height: 220px;
            padding: 17px;
          }

          .admin-summary-card.latest {
            border-color:
              rgba(244,211,94,.48);
          }

          .admin-summary-head {
            display: flex;
            justify-content:
              space-between;
            align-items: center;
            gap: 10px;
            margin-bottom: 12px;
            padding-bottom: 9px;
            border-bottom:
              1px solid
              rgba(255,255,255,.045);
          }

          .admin-summary-head h3 {
            margin: 0;
            color: #f4d35e;
            font-size: 17px;
            font-weight: 1000;
          }

          .admin-view-all {
            color: #f4d35e;
            text-decoration: none;
            font-size: 11px;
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
            gap: 12px;
            padding: 12px 3px;
            border-bottom:
              1px solid #272a30;
          }

          .admin-mini-row:last-child {
            border-bottom: 0;
          }

          .admin-mini-symbol {
            color: #f7f8fa;
            font-size: 14px;
            font-weight: 1000;
          }

          .admin-mini-value {
            color: #d9dce2;
            font-size: 11px;
            font-weight: 800;
            text-align: left;
          }

          .admin-empty {
            color: #8e949e;
            font-size: 12px;
            padding: 20px 0;
            text-align: center;
          }

          .admin-latest-symbol {
            color: #69e58c;
            font-size: 23px;
            font-weight: 1000;
            margin-top: 9px;
          }

          .admin-latest-status {
            margin-top: 11px;
            color: #e6e8ec;
            font-weight: 900;
          }

          .admin-latest-note {
            margin-top: 13px;
            padding: 10px 11px;
            border-radius: 10px;
            background:
              rgba(216,170,25,.08);
            color: #e0c976;
            border:
              1px solid
              rgba(216,170,25,.20);
            font-size: 11px;
            line-height: 1.7;
          }

          .admin-open-card {
            padding: 17px;
            overflow-x: auto;
          }

          .admin-open-table {
            width: 100%;
            min-width: 650px;
            border-collapse: collapse;
            margin-top: 5px;
          }

          .admin-open-table th,
          .admin-open-table td {
            padding: 11px 9px;
            text-align: right;
            border-bottom:
              1px solid #292c31;
            font-size: 12px;
          }

          .admin-open-table th {
            color: #b8bbc2;
            font-weight: 900;
          }

          .admin-open-table td {
            color: #e8eaed;
          }

          @media (max-width: 980px) {
            .admin-summary-grid {
              grid-template-columns: 1fr;
            }

            .admin-quick-actions {
              grid-template-columns: 1fr;
            }
          }

          @media (max-width: 700px) {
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
              min-height: 96px;
              padding: 13px;
            }

            .admin-stat strong {
              font-size: 23px;
            }
          }

          @media (max-width: 440px) {
            .admin-stats {
              grid-template-columns: 1fr;
            }
          }
        `}</style>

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
          title="تنبيه الإدارة"
          message="تابعي اتجاه السوق والصفقات المفتوحة وقائمة المراقبة من هذه الصفحة."
        />

        <div className="admin-stats">
          {marketDirectionVisible && (
            <div
              className={`admin-stat ${
                marketDirection ===
                "negative"
                  ? "market-negative"
                  : marketDirection ===
                      "neutral"
                    ? "market-neutral"
                    : "green"
              }`}
            >
              <span>
                اتجاه السوق
              </span>

              <strong>
                {
                  marketDirectionLabel
                }
              </strong>

              <small>
                {
                  marketMomentumTypeLabel
                }{" "}
                {
                  marketMomentumStrengthLabel
                }
              </small>

              <div className="admin-market-updated">
                آخر تحديث:{" "}
                {
                  marketDirectionUpdatedLabel
                }
              </div>
            </div>
          )}

          <div className="admin-stat green">
            <span>
              صفقات رابحة
            </span>

            <strong>
              {successfulTrades}
            </strong>

            <small>
              نتائج محققة
            </small>
          </div>

          <div className="admin-stat red">
            <span>
              وقف خسارة
            </span>

            <strong>
              {stoppedTrades}
            </strong>

            <small>
              صفقات موقوفة
            </small>
          </div>

          <div className="admin-stat">
            <span>
              صفقات مفتوحة
            </span>

            <strong>
              {activeTrades}
            </strong>

            <small>
              قيد المتابعة
            </small>
          </div>

          <div className="admin-stat">
            <span>
              نسبة النجاح
            </span>

            <strong>
              {successRate}%
            </strong>

            <small>
              للصفقات المحسوبة
            </small>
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

                    <span className="admin-mini-value">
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
                )
              )
            )}
          </div>

          <div className="admin-summary-card latest">
            <div className="admin-summary-head">
              <h3>
                🕘 آخر تحديث صفقة
              </h3>
            </div>

            {latestTrade ? (
              <>
                <div className="admin-latest-symbol">
                  {
                    latestTrade.symbol
                  }

                  {latestTrade.option_type
                    ? ` — ${latestTrade.option_type.toUpperCase()}`
                    : ""}
                </div>

                <div className="admin-latest-status">
                  {statusLabel(
                    latestTrade.status
                  )}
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
            <h3>
              🚀 الصفقات المفتوحة
            </h3>

            <Link
              className="admin-view-all"
              href="/admin/manage-trades"
            >
              إدارة الصفقات
            </Link>
          </div>

          {openPreview.length === 0 ? (
            <div className="admin-empty">
              لا توجد صفقات مفتوحة
              حاليًا.
            </div>
          ) : (
            <table className="admin-open-table">
              <thead>
                <tr>
                  <th>
                    الشركة / النوع
                  </th>

                  <th>
                    الدخول
                  </th>

                  <th>
                    الوقف
                  </th>

                  <th>
                    الأهداف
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
                        <strong>
                          {
                            trade.symbol
                          }

                          {trade.option_type
                            ? ` - ${trade.option_type.toUpperCase()}`
                            : ""}
                        </strong>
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
                        {[
                          trade.target_1,
                          trade.target_2,
                          trade.target_3,
                        ]
                          .filter(
                            (value) =>
                              value !==
                                null &&
                              value !==
                                undefined
                          )
                          .join(" | ") ||
                          "—"}
                      </td>

                      <td>
                        {statusLabel(
                          trade.status
                        )}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </AppShell>
  );
}
