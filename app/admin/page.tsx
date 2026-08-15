import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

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

  async function createTrade(formData: FormData) {
    "use server";

    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      redirect("/login");
    }

    const assetType = String(
      formData.get("asset_type") || "option"
    );

    const optionType =
      assetType === "option"
        ? String(
            formData.get("option_type") || "call"
          )
        : null;

    function numberOrNull(value: FormDataEntryValue | null) {
      if (!value || String(value).trim() === "") {
        return null;
      }

      const number = Number(value);

      return Number.isNaN(number)
        ? null
        : number;
    }

    const { error } = await supabase
      .from("trades")
      .insert({
        symbol: String(
          formData.get("symbol") || ""
        )
          .trim()
          .toUpperCase(),

        company_name:
          String(
            formData.get("company_name") || ""
          ).trim() || null,

        asset_type: assetType,

        trading_style: String(
          formData.get("trading_style") ||
            "scalp"
        ),

        option_type: optionType,

        strike_price: numberOrNull(
          formData.get("strike_price")
        ),

        expiration_date:
          String(
            formData.get("expiration_date") ||
              ""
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
        "تعذر حفظ الصفقة: " +
          error.message
      );
    }

    revalidatePath("/admin");
  }

  const { data: trades, error: tradesError } =
    await supabase
      .from("trades")
      .select(
        `
          id,
          symbol,
          asset_type,
          trading_style,
          option_type,
          entry_price,
          target_1,
          target_2,
          target_3,
          stop_loss,
          status,
          notes,
          created_at
        `
      )
      .order("created_at", {
        ascending: false,
      })
      .limit(10);

  if (tradesError) {
    throw new Error(
      "تعذر قراءة الصفقات: " +
        tradesError.message
    );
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
          إدارة الصفقات والمحتوى المخصص
          للمتدربين.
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

            <button
              type="submit"
              className="btn"
              style={{
                marginTop: 14,
                maxWidth: 260,
              }}
            >
              🚀 حفظ الصفقة
            </button>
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
              لا توجد صفقات حتى الآن.
              أضيفي أول صفقة من النموذج أعلاه.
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
                  minWidth: 900,
                }}
              >
                <thead>
                  <tr>
                    <th>الرمز</th>
                    <th>الأداة</th>
                    <th>النوع</th>
                    <th>الدخول</th>
                    <th>هدف 1</th>
                    <th>هدف 2</th>
                    <th>هدف 3</th>
                    <th>الوقف</th>
                    <th>الحالة</th>
                    <th>ملاحظات</th>
                  </tr>
                </thead>

                <tbody>
                  {trades.map((trade) => (
                    <tr key={trade.id}>
                      <td>
                        <strong>
                          {trade.symbol}
                        </strong>
                      </td>

                      <td>
                        {trade.asset_type ===
                        "option"
                          ? "أوبشن"
                          : "سهم"}
                      </td>

                      <td>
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

                      <td>
                        {trade.entry_price ??
                          "-"}
                      </td>

                      <td>
                        {trade.target_1 ?? "-"}
                      </td>

                      <td>
                        {trade.target_2 ?? "-"}
                      </td>

                      <td>
                        {trade.target_3 ?? "-"}
                      </td>

                      <td className="red">
                        {trade.stop_loss ?? "-"}
                      </td>

                      <td>
                        {trade.status}
                      </td>

                      <td>
                        {trade.notes || "-"}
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
