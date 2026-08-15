import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { SubmitTradeButton } from "@/components/submit-trade-button";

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
      "خطأ قراءة ملف الإدارة: " + profileError.message
    );
  }

  if (!profile) {
    throw new Error("لم يتم العثور على ملف الإدارة.");
  }

  if (profile.role !== "admin") {
    redirect("/dashboard");
  }

  async function checkAdmin() {
    "use server";

    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      redirect("/login");
    }

    const {
      data: adminProfile,
      error: adminProfileError,
    } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (
      adminProfileError ||
      !adminProfile ||
      adminProfile.role !== "admin"
    ) {
      throw new Error("ليس لديك صلاحية إدارة الصفقات.");
    }

    return {
      supabase,
      user,
    };
  }

  async function createTrade(formData: FormData) {
    "use server";

    const { supabase, user } = await checkAdmin();

    function numberOrNull(
      value: FormDataEntryValue | null
    ) {
      if (!value || String(value).trim() === "") {
        return null;
      }

      const number = Number(value);

      return Number.isNaN(number) ? null : number;
    }

    const assetType = String(
      formData.get("asset_type") || "option"
    );

    const optionType =
      assetType === "option"
        ? String(formData.get("option_type") || "call")
        : null;

    const symbol = String(
      formData.get("symbol") || ""
    )
      .trim()
      .toUpperCase();

    if (!symbol) {
      throw new Error("رمز الشركة مطلوب.");
    }

    const { error } = await supabase
      .from("trades")
      .insert({
        symbol,

        company_name:
          String(
            formData.get("company_name") || ""
          ).trim() || null,

        asset_type: assetType,

        trading_style: String(
          formData.get("trading_style") || "scalp"
        ),

        option_type: optionType,

        strike_price: numberOrNull(
          formData.get("strike_price")
        ),

        expiration_date:
          String(
            formData.get("expiration_date") || ""
          ) || null,

        entry_price: numberOrNull(
          formData.get("entry_price")
        ),

        entry_zone:
          String(
            formData.get("entry_zone") || ""
          ).trim() || null,

        target_1: numberOrNull(
          formData.get("target_1")
        ),

        target_2: numberOrNull(
          formData.get("target_2")
        ),

        target_3: numberOrNull(
          formData.get("target_3")
        ),

        stop_loss: numberOrNull(
          formData.get("stop_loss")
        ),

        status: String(
          formData.get("status") || "waiting"
        ),

        notes:
          String(
            formData.get("notes") || ""
          ).trim() || null,

        created_by: user.id,
      });

    if (error) {
      throw new Error(
        "تعذر حفظ الصفقة: " + error.message
      );
    }

    revalidatePath("/admin");
  }

  async function updateTrade(formData: FormData) {
    "use server";

    const { supabase } = await checkAdmin();

    function numberOrNull(
      value: FormDataEntryValue | null
    ) {
      if (!value || String(value).trim() === "") {
        return null;
      }

      const number = Number(value);

      return Number.isNaN(number) ? null : number;
    }

    const tradeId = String(
      formData.get("trade_id") || ""
    );

    if (!tradeId) {
      throw new Error("معرّف الصفقة غير موجود.");
    }

    const { error } = await supabase
      .from("trades")
      .update({
        entry_price: numberOrNull(
          formData.get("entry_price")
        ),

        target_1: numberOrNull(
          formData.get("target_1")
        ),

        target_2: numberOrNull(
          formData.get("target_2")
        ),

        target_3: numberOrNull(
          formData.get("target_3")
        ),

        stop_loss: numberOrNull(
          formData.get("stop_loss")
        ),

        status: String(
          formData.get("status") || "waiting"
        ),

        notes:
          String(
            formData.get("notes") || ""
          ).trim() || null,
      })
      .eq("id", tradeId);

    if (error) {
      throw new Error(
        "تعذر تعديل الصفقة: " + error.message
      );
    }

    revalidatePath("/admin");
  }

  async function updateMembership(formData: FormData) {
    "use server";

    const { supabase } = await checkAdmin();

    const memberId = String(
      formData.get("member_id") || ""
    );

    const action = String(
      formData.get("membership_action") || ""
    );

    if (!memberId) {
      throw new Error("معرّف العضو غير موجود.");
    }

    let membershipStatus = "pending";
    let subscriptionStatus = "inactive";

    if (action === "approve" || action === "reactivate") {
      membershipStatus = "approved";
      subscriptionStatus = "active";
    } else if (action === "reject") {
      membershipStatus = "rejected";
      subscriptionStatus = "inactive";
    } else if (action === "suspend") {
      membershipStatus = "suspended";
      subscriptionStatus = "inactive";
    } else {
      throw new Error("إجراء العضوية غير صالح.");
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        membership_status: membershipStatus,
        subscription_status: subscriptionStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", memberId)
      .eq("role", "trainee");

    if (error) {
      throw new Error(
        "تعذر تحديث العضوية: " + error.message
      );
    }

    revalidatePath("/admin");
    revalidatePath("/dashboard");
  }

  async function deleteTrade(formData: FormData) {
    "use server";

    const { supabase } = await checkAdmin();

    const tradeId = String(
      formData.get("trade_id") || ""
    );

    if (!tradeId) {
      throw new Error("معرّف الصفقة غير موجود.");
    }

    const { error } = await supabase
      .from("trades")
      .delete()
      .eq("id", tradeId);

    if (error) {
      throw new Error(
        "تعذر حذف الصفقة: " + error.message
      );
    }

    revalidatePath("/admin");
  }

  const { data: trades, error: tradesError } =
    await supabase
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
      "تعذر قراءة الصفقات: " + tradesError.message
    );
  }

  const { data: members, error: membersError } =
    await supabase
      .from("profiles")
      .select(`
        id,
        full_name,
        role,
        membership_status,
        subscription_status,
        updated_at
      `)
      .eq("role", "trainee")
      .order("updated_at", {
        ascending: false,
      });

  if (membersError) {
    throw new Error(
      "تعذر قراءة العضويات: " + membersError.message
    );
  }

  function membershipLabel(status: string | null) {
    switch (status) {
      case "pending":
        return "بانتظار الموافقة";
      case "approved":
        return "مقبولة";
      case "rejected":
        return "مرفوضة";
      case "suspended":
        return "موقوفة";
      default:
        return status || "-";
    }
  }

  function membershipColor(status: string | null) {
    switch (status) {
      case "approved":
        return "#69e58c";
      case "rejected":
        return "#ff8a8a";
      case "suspended":
        return "#ffb86b";
      default:
        return "#ffd84d";
    }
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
        return status || "-";
    }
  }

  const inputStyle = {
    width: "100%",
    background: "#0d0f13",
    color: "#ffffff",
    border: "1px solid #4a3b20",
    borderRadius: "9px",
    padding: "11px",
    marginTop: "6px",
  };

  const smallInputStyle = {
    width: "100%",
    minWidth: 115,
    background: "#0d0f13",
    color: "#ffffff",
    border: "1px solid #4a3b20",
    borderRadius: "7px",
    padding: "7px",
    marginTop: "5px",
  };

  const centeredCellStyle = {
    textAlign: "center" as const,
    verticalAlign: "middle" as const,
  };

  const tableHeaderStyle = {
    ...centeredCellStyle,
    color: "#f4d35e",
    fontWeight: 800,
    fontSize: "14px",
    padding: "12px 8px",
    borderBottom: "1px solid #7a6425",
    background: "rgba(216, 170, 25, 0.08)",
    whiteSpace: "nowrap" as const,
  };

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "الإدارة"
      }
      role="admin"
    >
      <section className="page">
        <h2 className="gold">
          🐯 لوحة إدارة التداول الذهبي
        </h2>

        <p className="muted">
          إدارة الصفقات والمحتوى المخصص للمتدربين.
        </p>

        <div className="grid4">
          <div className="kpi">
            <span>حالة الحساب</span>
            <strong className="green">
              فعّال
            </strong>
          </div>

          <div className="kpi">
            <span>الصلاحية</span>
            <strong className="gold">
              Admin
            </strong>
          </div>

          <div className="kpi">
            <span>قاعدة البيانات</span>
            <strong className="green">
              متصلة
            </strong>
          </div>

          <div className="kpi">
            <span>إجمالي المعروض</span>
            <strong>
              {trades?.length || 0}
            </strong>
          </div>
        </div>

        <div
          className="card"
          style={{ marginTop: 14 }}
        >
          <h3 className="gold">
            👥 إدارة العضويات
          </h3>

          <p className="muted">
            الحسابات الجديدة تبدأ بانتظار الموافقة.
            من هنا يمكنك قبول العضوية أو رفضها أو إيقافها وإعادة تفعيلها.
          </p>

          {!members || members.length === 0 ? (
            <p className="muted">
              لا توجد حسابات متدربين حتى الآن.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  minWidth: 760,
                  textAlign: "center",
                }}
              >
                <thead>
                  <tr>
                    <th style={centeredCellStyle}>المتدرب</th>
                    <th style={centeredCellStyle}>حالة العضوية</th>
                    <th style={centeredCellStyle}>الاشتراك</th>
                    <th style={centeredCellStyle}>الإجراء</th>
                  </tr>
                </thead>

                <tbody>
                  {members.map((member) => (
                    <tr key={member.id}>
                      <td style={centeredCellStyle}>
                        <strong>
                          {member.full_name || "متدرب"}
                        </strong>
                      </td>

                      <td style={centeredCellStyle}>
                        <strong
                          style={{
                            color: membershipColor(
                              member.membership_status
                            ),
                          }}
                        >
                          {membershipLabel(
                            member.membership_status
                          )}
                        </strong>
                      </td>

                      <td style={centeredCellStyle}>
                        <span
                          style={{
                            color:
                              member.subscription_status === "active"
                                ? "#69e58c"
                                : "#c8c8c8",
                          }}
                        >
                          {member.subscription_status === "active"
                            ? "نشط"
                            : "غير نشط"}
                        </span>
                      </td>

                      <td style={centeredCellStyle}>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 7,
                            justifyContent: "center",
                            alignItems: "center",
                          }}
                        >
                          {member.membership_status !== "approved" && (
                            <form action={updateMembership}>
                              <input
                                type="hidden"
                                name="member_id"
                                value={member.id}
                              />
                              <input
                                type="hidden"
                                name="membership_action"
                                value={
                                  member.membership_status === "suspended"
                                    ? "reactivate"
                                    : "approve"
                                }
                              />
                              <button
                                type="submit"
                                style={{
                                  background: "#15351f",
                                  color: "#7ff29c",
                                  border: "1px solid #2c7440",
                                  borderRadius: 8,
                                  padding: "7px 11px",
                                  cursor: "pointer",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {member.membership_status === "suspended"
                                  ? "▶️ إعادة تفعيل"
                                  : "✅ قبول"}
                              </button>
                            </form>
                          )}

                          {member.membership_status === "pending" && (
                            <form action={updateMembership}>
                              <input
                                type="hidden"
                                name="member_id"
                                value={member.id}
                              />
                              <input
                                type="hidden"
                                name="membership_action"
                                value="reject"
                              />
                              <button
                                type="submit"
                                style={{
                                  background: "#351515",
                                  color: "#ff8a8a",
                                  border: "1px solid #733",
                                  borderRadius: 8,
                                  padding: "7px 11px",
                                  cursor: "pointer",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                ❌ رفض
                              </button>
                            </form>
                          )}

                          {member.membership_status === "approved" && (
                            <form action={updateMembership}>
                              <input
                                type="hidden"
                                name="member_id"
                                value={member.id}
                              />
                              <input
                                type="hidden"
                                name="membership_action"
                                value="suspend"
                              />
                              <button
                                type="submit"
                                style={{
                                  background: "#3b3012",
                                  color: "#ffd84d",
                                  border: "1px solid #75601f",
                                  borderRadius: 8,
                                  padding: "7px 11px",
                                  cursor: "pointer",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                ⏸ إيقاف
                              </button>
                            </form>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div
          className="card"
          style={{ marginTop: 14 }}
        >
          <h3 className="gold">
            🚀 إضافة صفقة جديدة
          </h3>

          <form action={createTrade}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(210px, 1fr))",
                gap: 12,
              }}
            >
              <label>
                رمز الشركة *
                <input
                  name="symbol"
                  placeholder="NVDA"
                  required
                  style={inputStyle}
                />
              </label>

              <label>
                اسم الشركة
                <input
                  name="company_name"
                  placeholder="NVIDIA"
                  style={inputStyle}
                />
              </label>

              <label>
                نوع الأداة *
                <select
                  name="asset_type"
                  defaultValue="option"
                  style={inputStyle}
                >
                  <option value="option">
                    أوبشن
                  </option>

                  <option value="stock">
                    سهم
                  </option>
                </select>
              </label>

              <label>
                أسلوب التداول *
                <select
                  name="trading_style"
                  defaultValue="scalp"
                  style={inputStyle}
                >
                  <option value="scalp">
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

              <label>
                نوع العقد
                <select
                  name="option_type"
                  defaultValue="call"
                  style={inputStyle}
                >
                  <option value="call">
                    Call
                  </option>

                  <option value="put">
                    Put
                  </option>
                </select>
              </label>

              <label>
                سعر التنفيذ Strike
                <input
                  name="strike_price"
                  type="number"
                  step="0.01"
                  placeholder="220"
                  style={inputStyle}
                />
              </label>

              <label>
                تاريخ الانتهاء
                <input
                  name="expiration_date"
                  type="date"
                  style={inputStyle}
                />
              </label>

              <label>
                سعر الدخول
                <input
                  name="entry_price"
                  type="number"
                  step="0.01"
                  placeholder="2.20"
                  style={inputStyle}
                />
              </label>

              <label>
                منطقة الدخول
                <input
                  name="entry_zone"
                  placeholder="2.10 - 2.20"
                  style={inputStyle}
                />
              </label>

              <label>
                الهدف الأول
                <input
                  name="target_1"
                  type="number"
                  step="0.01"
                  placeholder="2.60"
                  style={inputStyle}
                />
              </label>

              <label>
                الهدف الثاني
                <input
                  name="target_2"
                  type="number"
                  step="0.01"
                  placeholder="3.10"
                  style={inputStyle}
                />
              </label>

              <label>
                الهدف الثالث
                <input
                  name="target_3"
                  type="number"
                  step="0.01"
                  placeholder="3.80"
                  style={inputStyle}
                />
              </label>

              <label>
                وقف الخسارة
                <input
                  name="stop_loss"
                  type="number"
                  step="0.01"
                  placeholder="1.80"
                  style={inputStyle}
                />
              </label>

              <label>
                حالة الصفقة
                <select
                  name="status"
                  defaultValue="waiting"
                  style={inputStyle}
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
            </div>

            <label
              style={{
                display: "block",
                marginTop: 14,
              }}
            >
              الملاحظات

              <textarea
                name="notes"
                placeholder="مثال: انتباه، الشركة عند مقاومة..."
                rows={4}
                style={{
                  ...inputStyle,
                  resize: "vertical",
                }}
              />
            </label>

            <SubmitTradeButton />
          </form>
        </div>

        <div
          className="card"
          style={{ marginTop: 14 }}
        >
          <h3 className="gold">
            📋 آخر الصفقات
          </h3>

          {!trades || trades.length === 0 ? (
            <p className="muted">
              لا توجد صفقات حتى الآن. يمكن إضافة
              أول صفقة من النموذج أعلاه.
            </p>
          ) : (
            <div
              style={{
                overflowX: "auto",
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  minWidth: 1150,
                  textAlign: "center",
                }}
              >
                <thead>
                  <tr>
                    <th style={tableHeaderStyle}>
                      الرمز
                    </th>

                    <th style={tableHeaderStyle}>
                      الأداة
                    </th>

                    <th style={tableHeaderStyle}>
                      النوع
                    </th>

                    <th style={tableHeaderStyle}>
                      الدخول
                    </th>

                    <th style={tableHeaderStyle}>
                      هدف 1
                    </th>

                    <th style={tableHeaderStyle}>
                      هدف 2
                    </th>

                    <th style={tableHeaderStyle}>
                      هدف 3
                    </th>

                    <th style={tableHeaderStyle}>
                      الوقف
                    </th>

                    <th style={tableHeaderStyle}>
                      الحالة
                    </th>

                    <th style={tableHeaderStyle}>
                      ملاحظات
                    </th>

                    <th style={tableHeaderStyle}>
                      إجراء
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {trades.map((trade) => (
                    <tr key={trade.id}>
                      <td style={centeredCellStyle}>
                        <strong>
                          {trade.symbol}
                        </strong>
                      </td>

                      <td style={centeredCellStyle}>
                        {trade.asset_type ===
                        "option"
                          ? "أوبشن"
                          : "سهم"}
                      </td>

                      <td style={centeredCellStyle}>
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

                      <td style={centeredCellStyle}>
                        {trade.entry_price ?? "-"}
                      </td>

                      <td style={centeredCellStyle}>
                        {trade.target_1 ?? "-"}
                      </td>

                      <td style={centeredCellStyle}>
                        {trade.target_2 ?? "-"}
                      </td>

                      <td style={centeredCellStyle}>
                        {trade.target_3 ?? "-"}
                      </td>

                      <td
                        className="red"
                        style={centeredCellStyle}
                      >
                        {trade.stop_loss ?? "-"}
                      </td>

                      <td style={centeredCellStyle}>
                        {statusLabel(trade.status)}
                      </td>

                      <td style={centeredCellStyle}>
                        {trade.notes || "-"}
                      </td>

                      <td
                        style={{
                          ...centeredCellStyle,
                          position: "relative",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            gap: 7,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <details>
                            <summary
                              style={{
                                cursor: "pointer",
                                background: "#3b3012",
                                color: "#ffd84d",
                                border:
                                  "1px solid #75601f",
                                borderRadius: 8,
                                padding: "7px 10px",
                                whiteSpace: "nowrap",
                              }}
                            >
                              ✏️ تعديل
                            </summary>

                            <div
                              style={{
                                position: "absolute",
                                zIndex: 20,
                                background: "#111318",
                                border:
                                  "1px solid #6a5620",
                                borderRadius: 12,
                                padding: 14,
                                width: 310,
                                marginTop: 7,
                                boxShadow:
                                  "0 10px 30px rgba(0,0,0,.5)",
                                textAlign: "right",
                              }}
                            >
                              <form
                                action={updateTrade}
                              >
                                <input
                                  type="hidden"
                                  name="trade_id"
                                  value={trade.id}
                                />

                                <label>
                                  سعر الدخول

                                  <input
                                    type="number"
                                    step="0.01"
                                    name="entry_price"
                                    defaultValue={
                                      trade.entry_price ??
                                      ""
                                    }
                                    style={
                                      smallInputStyle
                                    }
                                  />
                                </label>

                                <label>
                                  الهدف الأول

                                  <input
                                    type="number"
                                    step="0.01"
                                    name="target_1"
                                    defaultValue={
                                      trade.target_1 ??
                                      ""
                                    }
                                    style={
                                      smallInputStyle
                                    }
                                  />
                                </label>

                                <label>
                                  الهدف الثاني

                                  <input
                                    type="number"
                                    step="0.01"
                                    name="target_2"
                                    defaultValue={
                                      trade.target_2 ??
                                      ""
                                    }
                                    style={
                                      smallInputStyle
                                    }
                                  />
                                </label>

                                <label>
                                  الهدف الثالث

                                  <input
                                    type="number"
                                    step="0.01"
                                    name="target_3"
                                    defaultValue={
                                      trade.target_3 ??
                                      ""
                                    }
                                    style={
                                      smallInputStyle
                                    }
                                  />
                                </label>

                                <label>
                                  وقف الخسارة

                                  <input
                                    type="number"
                                    step="0.01"
                                    name="stop_loss"
                                    defaultValue={
                                      trade.stop_loss ??
                                      ""
                                    }
                                    style={
                                      smallInputStyle
                                    }
                                  />
                                </label>

                                <label>
                                  حالة الصفقة

                                  <select
                                    name="status"
                                    defaultValue={
                                      trade.status ||
                                      "waiting"
                                    }
                                    style={
                                      smallInputStyle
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

                                <label>
                                  الملاحظات

                                  <textarea
                                    name="notes"
                                    rows={3}
                                    defaultValue={
                                      trade.notes || ""
                                    }
                                    style={{
                                      ...smallInputStyle,
                                      resize:
                                        "vertical",
                                    }}
                                  />
                                </label>

                                <button
                                  type="submit"
                                  style={{
                                    width: "100%",
                                    marginTop: 10,
                                    background:
                                      "#d8aa19",
                                    color: "#111",
                                    border: "none",
                                    borderRadius: 8,
                                    padding: 9,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  💾 حفظ التعديل
                                </button>
                              </form>
                            </div>
                          </details>

                          <form
                            action={deleteTrade}
                          >
                            <input
                              type="hidden"
                              name="trade_id"
                              value={trade.id}
                            />

                            <button
                              type="submit"
                              style={{
                                background:
                                  "#351515",
                                color: "#ff8a8a",
                                border:
                                  "1px solid #733",
                                borderRadius: 8,
                                padding:
                                  "7px 10px",
                                cursor: "pointer",
                                whiteSpace:
                                  "nowrap",
                              }}
                            >
                              🗑 حذف
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </AppShell>
  );
}
