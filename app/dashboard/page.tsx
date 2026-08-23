import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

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
    .select("full_name, role, subscription_status, membership_status")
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
    .limit(50);

  if (tradesError) {
    throw new Error(
      "تعذر قراءة الصفقات: " +
        tradesError.message
    );
  }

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

  const favoritePreview =
    trades
      ?.filter(
        (trade) =>
          trade.status === "waiting" ||
          trade.status === "entered" ||
          trade.status === "open"
      )
      .slice(0, 3) || [];

  const watchPreview =
    trades
      ?.filter(
        (trade) =>
          trade.status === "waiting"
      )
      .slice(0, 3) || [];

  const openPreview =
    trades
      ?.filter(
        (trade) =>
          trade.status === "entered" ||
          trade.status === "open"
      )
      .slice(0, 4) || [];

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "المتدربة"
      }
      role="trainee"
    >
      <style>{`
        .home-dashboard {
          display: grid;
          gap: 14px;
        }

        .home-welcome {
          padding: 20px;
          border: 1px solid #3b321d;
          border-radius: 18px;
          background:
            radial-gradient(
              circle at top right,
              rgba(201,169,78,.12),
              transparent 34%
            ),
            linear-gradient(180deg,#15171c,#101216);
        }

        .home-welcome-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 14px;
          flex-wrap: wrap;
        }

        .home-welcome h1 {
          margin: 0 0 6px;
          color: #f1cf69;
          font-size: 25px;
        }

        .member-active {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 7px 11px;
          border-radius: 999px;
          color: #9cf0bd;
          background: #10291b;
          border: 1px solid #235b3b;
          font-size: 12px;
          font-weight: 800;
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
          align-items: flex-start;
          gap: 10px;
          padding: 13px 15px;
          border: 1px solid #59491f;
          border-radius: 14px;
          background: #201c10;
          color: #e7dcae;
        }

        .academy-alert strong {
          color: #f1cf69;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(4,minmax(0,1fr));
          gap: 10px;
        }

        .stat-card {
          min-height: 100px;
          padding: 15px;
          border-radius: 15px;
          border: 1px solid #30333a;
          background: linear-gradient(180deg,#15171c,#101216);
        }

        .stat-card span {
          display: block;
          color: #9fa5ae;
          font-size: 12px;
          margin-bottom: 9px;
        }

        .stat-card strong {
          color: #f1cf69;
          font-size: 25px;
        }

        .stat-card.green strong {
          color: #72e7a0;
        }

        .stat-card.red strong {
          color: #ff8a92;
        }

        .dashboard-grid {
          display: grid;
          grid-template-columns: repeat(3,minmax(0,1fr));
          gap: 12px;
        }

        .summary-card {
          min-height: 220px;
          padding: 16px;
          border-radius: 16px;
          border: 1px solid #30333a;
          background: linear-gradient(180deg,#15171c,#101216);
        }

        .summary-card-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          margin-bottom: 13px;
        }

        .summary-card-head h3 {
          margin: 0;
          color: #f1cf69;
          font-size: 16px;
        }

        .view-all {
          color: #d7b34b;
          text-decoration: none;
          font-size: 12px;
          font-weight: 800;
        }

        .view-all:hover {
          color: #f7db80;
          text-decoration: underline;
        }

        .mini-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 10px 0;
          border-bottom: 1px solid #272a30;
        }

        .mini-row:last-child {
          border-bottom: 0;
        }

        .mini-symbol {
          color: #f1cf69;
          font-weight: 900;
        }

        .mini-value {
          color: #c8ccd3;
          font-size: 12px;
          text-align: left;
        }

        .empty-mini {
          color: #8e949e;
          font-size: 13px;
          padding: 18px 0;
          text-align: center;
        }

        .market-card {
          position: relative;
          overflow: hidden;
        }

        .market-direction {
          margin-top: 10px;
          font-size: 27px;
          font-weight: 900;
          color: #72e7a0;
        }

        .market-momentum {
          margin-top: 8px;
          color: #c9a94e;
          font-weight: 700;
        }

        .optional-note {
          margin-top: 13px;
          color: #777d86;
          font-size: 11px;
        }

        .open-trades-card {
          padding: 16px;
          border-radius: 16px;
          border: 1px solid #3b321d;
          background: linear-gradient(180deg,#15171c,#101216);
        }

        .open-trades-grid {
          display: grid;
          grid-template-columns: repeat(4,minmax(0,1fr));
          gap: 10px;
          margin-top: 12px;
        }

        .open-trade {
          padding: 13px;
          border-radius: 12px;
          border: 1px solid #30333a;
          background: #0e1014;
        }

        .open-trade strong {
          color: #f1cf69;
          font-size: 16px;
        }

        .open-trade p {
          margin: 7px 0 0;
          color: #9fa5ae;
          font-size: 12px;
        }

        .session-card {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 16px;
          border-radius: 16px;
          border: 1px dashed #4a4130;
          background: #121318;
        }

        .session-card h3 {
          color: #f1cf69;
          margin: 0 0 5px;
        }

        @media (max-width: 1050px) {
          .stats-grid {
            grid-template-columns: repeat(2,minmax(0,1fr));
          }

          .dashboard-grid {
            grid-template-columns: repeat(2,minmax(0,1fr));
          }

          .dashboard-grid > div:last-child {
            grid-column: 1 / -1;
          }

          .open-trades-grid {
            grid-template-columns: repeat(2,minmax(0,1fr));
          }
        }

        @media (max-width: 680px) {
          .home-welcome {
            padding: 16px;
          }

          .home-welcome h1 {
            font-size: 21px;
          }

          .stats-grid {
            grid-template-columns: repeat(2,minmax(0,1fr));
          }

          .stat-card {
            min-height: 88px;
            padding: 12px;
          }

          .stat-card strong {
            font-size: 21px;
          }

          .dashboard-grid {
            grid-template-columns: 1fr;
          }

          .dashboard-grid > div:last-child {
            grid-column: auto;
          }

          .open-trades-grid {
            grid-template-columns: 1fr;
          }

          .session-card {
            align-items: flex-start;
            flex-direction: column;
          }
        }
      `}</style>

      <section className="page home-dashboard">
        <div className="home-welcome">
          <div className="home-welcome-top">
            <div>
              <h1>
                مرحبًا {firstName} 👋
              </h1>
              <div className="muted">
                هذه نظرة سريعة على أهم ما يحدث في التداول الذهبي.
              </div>
            </div>

            <span className="member-active">
              <span className="member-dot" />
              عضوة نشطة
            </span>
          </div>
        </div>

        <div className="academy-alert">
          <span>🔔</span>
          <div>
            <strong>تنبيه التداول الذهبي</strong>
            <div style={{ marginTop: 3, fontSize: 13 }}>
              تابعي تحديثات المراقبة والصفقات المفتوحة قبل اتخاذ أي قرار تدريبي.
            </div>
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <span>الصفقات القائمة</span>
            <strong>{activeTrades}</strong>
          </div>

          <div className="stat-card green">
            <span>الصفقات الرابحة</span>
            <strong>{successfulTrades}</strong>
          </div>

          <div className="stat-card red">
            <span>الصفقات الخاسرة</span>
            <strong>{stoppedTrades}</strong>
          </div>

          <div className="stat-card">
            <span>نسبة نجاح الصفقات المغلقة</span>
            <strong>{successRate}%</strong>
          </div>
        </div>

        <div className="dashboard-grid">
          <div className="summary-card">
            <div className="summary-card-head">
              <h3>⭐ المفضلة</h3>
              <a
                className="view-all"
                href="/dashboard#favorites"
              >
                عرض الكل ←
              </a>
            </div>

            {favoritePreview.length === 0 ? (
              <div className="empty-mini">
                لا توجد عناصر للعرض حاليًا.
              </div>
            ) : (
              favoritePreview.map((trade) => (
                <div
                  className="mini-row"
                  key={trade.id}
                >
                  <span className="mini-symbol">
                    {trade.symbol}
                  </span>
                  <span className="mini-value">
                    {statusLabel(trade.status)}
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
                عرض الكل ←
              </a>
            </div>

            {watchPreview.length === 0 ? (
              <div className="empty-mini">
                لا توجد فرص تحت المراقبة حاليًا.
              </div>
            ) : (
              watchPreview.map((trade) => (
                <div
                  className="mini-row"
                  key={trade.id}
                >
                  <span className="mini-symbol">
                    {trade.symbol}
                  </span>
                  <span className="mini-value">
                    {trade.entry_zone ||
                      trade.entry_price ||
                      "بانتظار التحديث"}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="summary-card">
            <div className="summary-card-head">
              <h3>🕘 آخر تحديث</h3>
            </div>

            {latestTrade ? (
              <>
                <div
                  className="mini-symbol"
                  style={{ fontSize: 23 }}
                >
                  {latestTrade.symbol}
                </div>

                <div
                  style={{
                    marginTop: 10,
                    color: "#e3e5e8",
                    fontWeight: 700,
                  }}
                >
                  {statusLabel(
                    latestTrade.status
                  )}
                </div>

                <div
                  className="muted"
                  style={{
                    marginTop: 8,
                    fontSize: 12,
                  }}
                >
                  {latestTrade.notes ||
                    "تم تحديث بيانات الصفقة."}
                </div>
              </>
            ) : (
              <div className="empty-mini">
                لا توجد تحديثات حاليًا.
              </div>
            )}
          </div>
        </div>

        <div className="dashboard-grid">
          <div className="summary-card market-card">
            <div className="summary-card-head">
              <h3>📈 اتجاه السوق</h3>
            </div>

            <div className="market-direction">
              إيجابي
            </div>

            <div className="market-momentum">
              زخم شرائي متوسط
            </div>

            <div className="optional-note">
              هذا القسم اختياري، ويمكن لاحقًا التحكم في ظهوره من لوحة المدربة.
            </div>
          </div>

          <div
            className="summary-card"
            style={{ gridColumn: "span 2" }}
          >
            <div className="summary-card-head">
              <h3>🎓 الجلسة القادمة</h3>
            </div>

            <div className="session-card">
              <div>
                <h3>جلسة Zoom / تحليل مباشر</h3>
                <div className="muted">
                  لا توجد جلسة مجدولة حاليًا. عند إضافة جلسة من الأكاديمية ستظهر هنا تلقائيًا.
                </div>
              </div>

              <span className="member-active">
                قريبًا
              </span>
            </div>
          </div>
        </div>

        <div className="open-trades-card">
          <div className="summary-card-head">
            <h3>🚀 الصفقات المفتوحة</h3>
            <a
              className="view-all"
              href="/dashboard#trades"
            >
              عرض الكل ←
            </a>
          </div>

          {openPreview.length === 0 ? (
            <div className="empty-mini">
              لا توجد صفقات مفتوحة حاليًا.
            </div>
          ) : (
            <div className="open-trades-grid">
              {openPreview.map((trade) => (
                <div
                  className="open-trade"
                  key={trade.id}
                >
                  <strong>
                    {trade.symbol}
                  </strong>

                  <p>
                    {trade.company_name || "—"}
                  </p>

                  <p>
                    {statusLabel(trade.status)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </AppShell>
  );
}
