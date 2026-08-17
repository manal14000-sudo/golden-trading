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

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "المتدرب"
      }
      role="trainee"
    >
      <style>{`
        .trainee-summary-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
        }

        .desktop-trades-table {
          display: block;
        }

        .mobile-trades-list {
          display: none;
        }

        .trainee-bottom-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }

        .training-trade-card {
          border: 1px solid #3b321d;
          border-radius: 14px;
          padding: 15px;
          background:
            linear-gradient(
              180deg,
              #121419,
              #0e1014
            );
          margin-bottom: 11px;
        }

        .trade-card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 14px;
          padding-bottom: 12px;
          border-bottom: 1px solid #292b30;
        }

        .trade-card-symbol {
          font-size: 21px;
          font-weight: 800;
          color: #f1cf69;
        }

        .trade-card-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .trade-card-field {
          background: #0d0f13;
          border: 1px solid #292b30;
          border-radius: 9px;
          padding: 10px;
        }

        .trade-card-note {
          margin-top: 12px;
          padding: 11px;
          background: #17150f;
          border-right: 3px solid #c9a94e;
          border-radius: 8px;
        }

        @media (max-width: 1100px) {
          .trainee-summary-grid {
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
          }

          .trainee-bottom-grid {
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
          }

          .trainee-bottom-grid > div:last-child {
            grid-column: 1 / -1;
          }
        }

        @media (max-width: 760px) {
          .desktop-trades-table {
            display: none;
          }

          .mobile-trades-list {
            display: block;
          }

          .trainee-summary-grid {
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
          }

          .trainee-bottom-grid {
            grid-template-columns: 1fr;
          }

          .trainee-bottom-grid > div:last-child {
            grid-column: auto;
          }
        }

        @media (max-width: 480px) {
          .trainee-summary-grid {
            grid-template-columns: 1fr;
          }

          .trade-card-grid {
            grid-template-columns: 1fr;
          }

          .trade-card-symbol {
            font-size: 19px;
          }
        }
      `}</style>

      <section className="page">
        <div
          className="banner"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 9,
          }}
        >
          <strong className="gold">
            🎓 التداول الذهبي
          </strong>

          <span>
            المحتوى والصفقات المعروضة ضمن
            البرنامج التدريبي ولأغراض
            تعليمية.
          </span>
        </div>

        <div
          className="trainee-summary-grid"
          style={{ marginTop: 14 }}
        >
          <div className="kpi">
            <span>
              إجمالي الصفقات
            </span>

            <strong className="gold">
              {totalTrades}
            </strong>
          </div>

          <div className="kpi">
            <span>
              قائمة المراقبة
            </span>

            <strong className="gold">
              {waitingTrades}
            </strong>
          </div>

          <div className="kpi">
            <span>
              صفقات قائمة
            </span>

            <strong>
              {activeTrades}
            </strong>
          </div>

          <div className="kpi">
            <span>
              تحقق أهداف
            </span>

            <strong className="green">
              {successfulTrades}
            </strong>
          </div>
        </div>

        <div
          className="card"
          style={{ marginTop: 14 }}
        >
          <div
            style={{
              display: "flex",
              justifyContent:
                "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 8,
            }}
          >
            <div>
              <h2
                className="gold"
                style={{
                  marginBottom: 4,
                }}
              >
                📊 الصفقات التدريبية
              </h2>

              <p
                className="muted"
                style={{ margin: 0 }}
              >
                يتم تحديث بيانات الصفقة
                وحالتها مباشرة من إدارة
                البرنامج.
              </p>
            </div>

            {stoppedTrades > 0 ? (
              <span
                style={{
                  color: "#ff8a92",
                  border:
                    "1px solid #6c2c31",
                  background: "#321517",
                  padding: "6px 9px",
                  borderRadius: 999,
                  fontSize: 12,
                }}
              >
                🛑 وقف خسارة:{" "}
                {stoppedTrades}
              </span>
            ) : null}
          </div>

          {!trades ||
          trades.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: 35,
              }}
            >
              <strong
                className="gold"
                style={{
                  fontSize: 17,
                }}
              >
                لا توجد صفقات منشورة حاليًا
              </strong>

              <p className="muted">
                ستظهر الصفقات هنا عند نشرها
                من إدارة البرنامج.
              </p>
            </div>
          ) : (
            <>
              <div className="desktop-trades-table">
                <div
                  style={{
                    overflowX: "auto",
                  }}
                >
                  <table
                    style={{
                      width: "100%",
                      borderCollapse:
                        "collapse",
                      minWidth: 1250,
                    }}
                  >
                    <thead>
                      <tr>
                        <th
                          style={
                            tableHeaderStyle
                          }
                        >
                          الرمز
                        </th>

                        <th
                          style={
                            tableHeaderStyle
                          }
                        >
                          الأداة
                        </th>

                        <th
                          style={
                            tableHeaderStyle
                          }
                        >
                          النوع
                        </th>

                        <th
                          style={
                            tableHeaderStyle
                          }
                        >
                          أسلوب التداول
                        </th>

                        <th
                          style={
                            tableHeaderStyle
                          }
                        >
                          Strike
                        </th>

                        <th
                          style={
                            tableHeaderStyle
                          }
                        >
                          الانتهاء
                        </th>

                        <th
                          style={
                            tableHeaderStyle
                          }
                        >
                          الدخول
                        </th>

                        <th
                          style={
                            tableHeaderStyle
                          }
                        >
                          منطقة الدخول
                        </th>

                        <th
                          style={
                            tableHeaderStyle
                          }
                        >
                          هدف 1
                        </th>

                        <th
                          style={
                            tableHeaderStyle
                          }
                        >
                          هدف 2
                        </th>

                        <th
                          style={
                            tableHeaderStyle
                          }
                        >
                          هدف 3
                        </th>

                        <th
                          style={
                            tableHeaderStyle
                          }
                        >
                          الوقف
                        </th>

                        <th
                          style={
                            tableHeaderStyle
                          }
                        >
                          الحالة
                        </th>

                        <th
                          style={
                            tableHeaderStyle
                          }
                        >
                          ملاحظات
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {trades.map(
                        (trade) => {
                          const colors =
                            statusColors(
                              trade.status
                            );

                          return (
                            <tr
                              key={
                                trade.id
                              }
                            >
                              <td
                                style={
                                  tableCellStyle
                                }
                              >
                                <strong
                                  style={{
                                    color:
                                      "#f1cf69",
                                  }}
                                >
                                  {
                                    trade.symbol
                                  }
                                </strong>
                              </td>

                              <td
                                style={
                                  tableCellStyle
                                }
                              >
                                {trade.asset_type ===
                                "option"
                                  ? "أوبشن"
                                  : "سهم"}
                              </td>

                              <td
                                style={
                                  tableCellStyle
                                }
                              >
                                {trade.asset_type ===
                                "option" ? (
                                  <strong
                                    className={
                                      trade.option_type ===
                                      "call"
                                        ? "green"
                                        : "red"
                                    }
                                  >
                                    {trade.option_type ===
                                    "call"
                                      ? "CALL"
                                      : "PUT"}
                                  </strong>
                                ) : (
                                  <span className="gold">
                                    سهم
                                  </span>
                                )}
                              </td>

                              <td
                                style={
                                  tableCellStyle
                                }
                              >
                                {tradingStyleLabel(
                                  trade.trading_style
                                )}
                              </td>

                              <td
                                style={
                                  tableCellStyle
                                }
                              >
                                {trade.strike_price ??
                                  "-"}
                              </td>

                              <td
                                style={
                                  tableCellStyle
                                }
                              >
                                {trade.expiration_date ||
                                  "-"}
                              </td>

                              <td
                                style={
                                  tableCellStyle
                                }
                              >
                                {trade.entry_price ??
                                  "-"}
                              </td>

                              <td
                                style={
                                  tableCellStyle
                                }
                              >
                                {trade.entry_zone ||
                                  "-"}
                              </td>

                              <td
                                style={{
                                  ...tableCellStyle,
                                  color:
                                    "#72e7a0",
                                }}
                              >
                                {trade.target_1 ??
                                  "-"}
                              </td>

                              <td
                                style={{
                                  ...tableCellStyle,
                                  color:
                                    "#72e7a0",
                                }}
                              >
                                {trade.target_2 ??
                                  "-"}
                              </td>

                              <td
                                style={{
                                  ...tableCellStyle,
                                  color:
                                    "#72e7a0",
                                }}
                              >
                                {trade.target_3 ??
                                  "-"}
                              </td>

                              <td
                                style={{
                                  ...tableCellStyle,
                                  color:
                                    "#ff7f88",
                                }}
                              >
                                {trade.stop_loss ??
                                  "-"}
                              </td>

                              <td
                                style={
                                  tableCellStyle
                                }
                              >
                                <span
                                  style={{
                                    color:
                                      colors.color,
                                    background:
                                      colors.background,
                                    border: `1px solid ${colors.border}`,
                                    padding:
                                      "5px 8px",
                                    borderRadius:
                                      999,
                                    whiteSpace:
                                      "nowrap",
                                    fontSize:
                                      11,
                                    fontWeight:
                                      700,
                                  }}
                                >
                                  {statusLabel(
                                    trade.status
                                  )}
                                </span>
                              </td>

                              <td
                                style={{
                                  ...tableCellStyle,
                                  minWidth:
                                    160,
                                  color:
                                    "#aeb3bc",
                                }}
                              >
                                {trade.notes ||
                                  "-"}
                              </td>
                            </tr>
                          );
                        }
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mobile-trades-list">
                {trades.map((trade) => {
                  const colors =
                    statusColors(
                      trade.status
                    );

                  return (
                    <article
                      key={trade.id}
                      className="training-trade-card"
                    >
                      <div className="trade-card-top">
                        <div>
                          <div className="trade-card-symbol">
                            {trade.symbol}
                          </div>

                          <div
                            className="muted"
                            style={{
                              fontSize: 12,
                            }}
                          >
                            {trade.company_name ||
                              "—"}
                          </div>
                        </div>

                        <span
                          style={{
                            color:
                              colors.color,
                            background:
                              colors.background,
                            border: `1px solid ${colors.border}`,
                            padding:
                              "6px 9px",
                            borderRadius:
                              999,
                            fontSize: 11,
                            fontWeight: 700,
                          }}
                        >
                          {statusLabel(
                            trade.status
                          )}
                        </span>
                      </div>

                      <div className="trade-card-grid">
                        <div className="trade-card-field">
                          <div
                            style={
                              fieldLabelStyle
                            }
                          >
                            الأداة
                          </div>

                          <div
                            style={
                              fieldValueStyle
                            }
                          >
                            {trade.asset_type ===
                            "option"
                              ? "أوبشن"
                              : "سهم"}
                          </div>
                        </div>

                        <div className="trade-card-field">
                          <div
                            style={
                              fieldLabelStyle
                            }
                          >
                            النوع
                          </div>

                          <div
                            style={
                              fieldValueStyle
                            }
                          >
                            {trade.asset_type ===
                            "option" ? (
                              <strong
                                className={
                                  trade.option_type ===
                                  "call"
                                    ? "green"
                                    : "red"
                                }
                              >
                                {trade.option_type ===
                                "call"
                                  ? "CALL"
                                  : "PUT"}
                              </strong>
                            ) : (
                              <span className="gold">
                                سهم
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="trade-card-field">
                          <div
                            style={
                              fieldLabelStyle
                            }
                          >
                            الأسلوب
                          </div>

                          <div
                            style={
                              fieldValueStyle
                            }
                          >
                            {tradingStyleLabel(
                              trade.trading_style
                            )}
                          </div>
                        </div>

                        <div className="trade-card-field">
                          <div
                            style={
                              fieldLabelStyle
                            }
                          >
                            Strike
                          </div>

                          <div
                            style={
                              fieldValueStyle
                            }
                          >
                            {trade.strike_price ??
                              "-"}
                          </div>
                        </div>

                        <div className="trade-card-field">
                          <div
                            style={
                              fieldLabelStyle
                            }
                          >
                            سعر الدخول
                          </div>

                          <div
                            style={
                              fieldValueStyle
                            }
                          >
                            {trade.entry_price ??
                              "-"}
                          </div>
                        </div>

                        <div className="trade-card-field">
                          <div
                            style={
                              fieldLabelStyle
                            }
                          >
                            منطقة الدخول
                          </div>

                          <div
                            style={
                              fieldValueStyle
                            }
                          >
                            {trade.entry_zone ||
                              "-"}
                          </div>
                        </div>

                        <div className="trade-card-field">
                          <div
                            style={
                              fieldLabelStyle
                            }
                          >
                            الهدف الأول
                          </div>

                          <div
                            style={{
                              ...fieldValueStyle,
                              color:
                                "#72e7a0",
                            }}
                          >
                            {trade.target_1 ??
                              "-"}
                          </div>
                        </div>

                        <div className="trade-card-field">
                          <div
                            style={
                              fieldLabelStyle
                            }
                          >
                            الهدف الثاني
                          </div>

                          <div
                            style={{
                              ...fieldValueStyle,
                              color:
                                "#72e7a0",
                            }}
                          >
                            {trade.target_2 ??
                              "-"}
                          </div>
                        </div>

                        <div className="trade-card-field">
                          <div
                            style={
                              fieldLabelStyle
                            }
                          >
                            الهدف الثالث
                          </div>

                          <div
                            style={{
                              ...fieldValueStyle,
                              color:
                                "#72e7a0",
                            }}
                          >
                            {trade.target_3 ??
                              "-"}
                          </div>
                        </div>

                        <div className="trade-card-field">
                          <div
                            style={
                              fieldLabelStyle
                            }
                          >
                            وقف الخسارة
                          </div>

                          <div
                            style={{
                              ...fieldValueStyle,
                              color:
                                "#ff7f88",
                            }}
                          >
                            {trade.stop_loss ??
                              "-"}
                          </div>
                        </div>

                        <div className="trade-card-field">
                          <div
                            style={
                              fieldLabelStyle
                            }
                          >
                            تاريخ الانتهاء
                          </div>

                          <div
                            style={
                              fieldValueStyle
                            }
                          >
                            {trade.expiration_date ||
                              "-"}
                          </div>
                        </div>
                      </div>

                      {trade.notes ? (
                        <div className="trade-card-note">
                          <div
                            style={
                              fieldLabelStyle
                            }
                          >
                            ملاحظات
                          </div>

                          <div
                            style={{
                              ...fieldValueStyle,
                              color:
                                "#c8ccd3",
                            }}
                          >
                            {trade.notes}
                          </div>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div
          className="trainee-bottom-grid"
          style={{ marginTop: 14 }}
        >
          <div className="card">
            <h3 className="gold">
              👁 قائمة المراقبة
            </h3>

            <p className="muted">
              فرص ما زالت بانتظار الدخول.
            </p>

            {waitingTrades === 0 ? (
              <p>
                لا توجد فرص في قائمة
                المراقبة حاليًا.
              </p>
            ) : (
              trades
                ?.filter(
                  (trade) =>
                    trade.status ===
                    "waiting"
                )
                .slice(0, 5)
                .map((trade) => (
                  <div
                    className="row"
                    key={trade.id}
                  >
                    <b className="gold">
                      {trade.symbol}
                    </b>

                    <span>
                      {trade.entry_zone ||
                        trade.entry_price ||
                        "بانتظار التحديث"}
                    </span>
                  </div>
                ))
            )}
          </div>

          <div className="card">
            <h3 className="gold">
              🚀 الصفقات القائمة
            </h3>

            <p className="muted">
              الصفقات التي تم الدخول فيها.
            </p>

            {activeTrades === 0 ? (
              <p>
                لا توجد صفقات قائمة حاليًا.
              </p>
            ) : (
              trades
                ?.filter(
                  (trade) =>
                    trade.status ===
                      "entered" ||
                    trade.status ===
                      "open"
                )
                .slice(0, 5)
                .map((trade) => (
                  <div
                    className="row"
                    key={trade.id}
                  >
                    <b className="gold">
                      {trade.symbol}
                    </b>

                    <span>
                      {statusLabel(
                        trade.status
                      )}
                    </span>
                  </div>
                ))
            )}
          </div>

          <div className="card">
            <h3 className="gold">
              ✨ تذكير تدريبي
            </h3>

            <p>
              الالتزام بإدارة المخاطر ووقف
              الخسارة جزء أساسي من البرنامج
              التدريبي، ولا توجد صفقة
              مضمونة.
            </p>
          </div>
        </div>
      </section>
    </AppShell>
  );
}

