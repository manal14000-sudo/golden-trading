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

  if (profile.role === "admin") {
    redirect("/admin");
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

      case "swing":
        return "مضاربة شهرية";

      case "investment":
        return "استثمار";

      default:
        return style || "-";
    }
  }

  function statusClass(
    status: string | null
  ) {
    if (
      status === "target1" ||
      status === "target2" ||
      status === "target3"
    ) {
      return "green";
    }

    if (status === "stopped") {
      return "red";
    }

    if (
      status === "entered" ||
      status === "open"
    ) {
      return "gold";
    }

    return "";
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

  const completedTrades =
    trades?.filter(
      (trade) =>
        trade.status === "target1" ||
        trade.status === "target2" ||
        trade.status === "target3" ||
        trade.status === "closed"
    ).length || 0;

  const centeredCellStyle = {
    textAlign: "center" as const,
    verticalAlign: "middle" as const,
    padding: "11px 8px",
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
      <section className="page">
        <div className="banner">
          <strong className="gold">
            🎓 منصة التداول الذهبي
          </strong>{" "}
          المحتوى والصفقات المعروضة ضمن
          البرنامج التدريبي ولأغراض تعليمية.
        </div>

        <div
          className="grid4"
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

            <strong>
              {waitingTrades}
            </strong>
          </div>

          <div className="kpi">
            <span>
              صفقات قائمة
            </span>

            <strong className="gold">
              {activeTrades}
            </strong>
          </div>

          <div className="kpi">
            <span>
              صفقات مكتملة
            </span>

            <strong className="green">
              {completedTrades}
            </strong>
          </div>
        </div>

        <div
          className="card"
          style={{ marginTop: 14 }}
        >
          <h2 className="gold">
            📊 الصفقات التدريبية
          </h2>

          <p className="muted">
            تظهر هنا الصفقات التي تنشرها
            الإدارة، ويتم تحديث حالتها عند
            تغير الدخول أو الأهداف أو وقف
            الخسارة.
          </p>

          {!trades ||
          trades.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: 30,
              }}
            >
              <strong className="gold">
                لا توجد صفقات منشورة حاليًا
              </strong>

              <p className="muted">
                ستظهر الصفقات هنا عند نشرها
                من لوحة الإدارة.
              </p>
            </div>
          ) : (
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
                  textAlign: "center",
                }}
              >
                <thead>
                  <tr>
                    <th
                      style={
                        centeredCellStyle
                      }
                    >
                      الرمز
                    </th>

                    <th
                      style={
                        centeredCellStyle
                      }
                    >
                      الأداة
                    </th>

                    <th
                      style={
                        centeredCellStyle
                      }
                    >
                      النوع
                    </th>

                    <th
                      style={
                        centeredCellStyle
                      }
                    >
                      أسلوب التداول
                    </th>

                    <th
                      style={
                        centeredCellStyle
                      }
                    >
                      Strike
                    </th>

                    <th
                      style={
                        centeredCellStyle
                      }
                    >
                      الانتهاء
                    </th>

                    <th
                      style={
                        centeredCellStyle
                      }
                    >
                      الدخول
                    </th>

                    <th
                      style={
                        centeredCellStyle
                      }
                    >
                      منطقة الدخول
                    </th>

                    <th
                      style={
                        centeredCellStyle
                      }
                    >
                      هدف 1
                    </th>

                    <th
                      style={
                        centeredCellStyle
                      }
                    >
                      هدف 2
                    </th>

                    <th
                      style={
                        centeredCellStyle
                      }
                    >
                      هدف 3
                    </th>

                    <th
                      style={
                        centeredCellStyle
                      }
                    >
                      الوقف
                    </th>

                    <th
                      style={
                        centeredCellStyle
                      }
                    >
                      الحالة
                    </th>

                    <th
                      style={
                        centeredCellStyle
                      }
                    >
                      ملاحظات
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {trades.map(
                    (trade) => (
                      <tr key={trade.id}>
                        <td
                          style={
                            centeredCellStyle
                          }
                        >
                          <strong>
                            {trade.symbol}
                          </strong>
                        </td>

                        <td
                          style={
                            centeredCellStyle
                          }
                        >
                          {trade.asset_type ===
                          "option"
                            ? "أوبشن"
                            : "سهم"}
                        </td>

                        <td
                          style={
                            centeredCellStyle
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
                            centeredCellStyle
                          }
                        >
                          {tradingStyleLabel(
                            trade.trading_style
                          )}
                        </td>

                        <td
                          style={
                            centeredCellStyle
                          }
                        >
                          {trade.strike_price ??
                            "-"}
                        </td>

                        <td
                          style={
                            centeredCellStyle
                          }
                        >
                          {trade.expiration_date ||
                            "-"}
                        </td>

                        <td
                          style={
                            centeredCellStyle
                          }
                        >
                          {trade.entry_price ??
                            "-"}
                        </td>

                        <td
                          style={
                            centeredCellStyle
                          }
                        >
                          {trade.entry_zone ||
                            "-"}
                        </td>

                        <td
                          style={
                            centeredCellStyle
                          }
                        >
                          {trade.target_1 ??
                            "-"}
                        </td>

                        <td
                          style={
                            centeredCellStyle
                          }
                        >
                          {trade.target_2 ??
                            "-"}
                        </td>

                        <td
                          style={
                            centeredCellStyle
                          }
                        >
                          {trade.target_3 ??
                            "-"}
                        </td>

                        <td
                          className="red"
                          style={
                            centeredCellStyle
                          }
                        >
                          {trade.stop_loss ??
                            "-"}
                        </td>

                        <td
                          style={
                            centeredCellStyle
                          }
                        >
                          <strong
                            className={statusClass(
                              trade.status
                            )}
                          >
                            {statusLabel(
                              trade.status
                            )}
                          </strong>
                        </td>

                        <td
                          style={{
                            ...centeredCellStyle,
                            minWidth: 160,
                          }}
                        >
                          {trade.notes ||
                            "-"}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div
          className="grid"
          style={{ marginTop: 14 }}
        >
          <div className="card">
            <h3 className="gold">
              👁 قائمة المراقبة
            </h3>

            <p className="muted">
              الصفقات التي ما زالت بانتظار
              الدخول:
            </p>

            {waitingTrades === 0 ? (
              <p>
                لا توجد صفقات في قائمة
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
                    <b>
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
              الصفقات التي تم الدخول فيها أو
              ما زالت مفتوحة:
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
                    <b>
                      {trade.symbol}
                    </b>

                    <span className="gold">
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
              الالتزام بخطة إدارة المخاطر
              ووقف الخسارة جزء أساسي من
              التدريب، ولا توجد صفقة مضمونة.
            </p>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
