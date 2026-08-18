import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { AdminActionButton } from "@/components/admin-action-button";
import {
  createWatchlistItem,
  updateWatchlistItem,
  updateWatchlistStatus,
  updateWatchlistVisibility,
  deleteWatchlistItem,
} from "./actions";

type WatchlistItem = {
  id: string;
  symbol: string;
  company_name: string | null;
  watch_status:
    | "watching"
    | "near_support"
    | "near_resistance"
    | "waiting_confirmation"
    | "ready_entry"
    | "paused";
  important_level: string | null;
  note: string | null;
  is_visible: boolean;
  display_order: number;
  created_at: string | null;
};

function statusLabel(
  status: WatchlistItem["watch_status"]
) {
  switch (status) {
    case "near_support":
      return "🟢 قرب الدعم";
    case "near_resistance":
      return "🔴 قرب المقاومة";
    case "waiting_confirmation":
      return "🟡 انتظار تأكيد";
    case "ready_entry":
      return "✅ جاهزة للدخول";
    case "paused":
      return "⏸ إيقاف المراقبة";
    default:
      return "◉ تحت المراقبة";
  }
}

function statusClass(
  status: WatchlistItem["watch_status"]
) {
  switch (status) {
    case "near_support":
      return "support";
    case "near_resistance":
      return "resistance";
    case "waiting_confirmation":
      return "waiting";
    case "ready_entry":
      return "ready";
    case "paused":
      return "paused";
    default:
      return "watching";
  }
}

function formatDate(
  value: string | null
) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "ar-SA-u-ca-gregory",
    {
      timeZone: "Asia/Riyadh",
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }
  ).format(date);
}

export default async function ManageWatchlistPage() {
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

  if (profileError || !profile) {
    throw new Error(
      "تعذر قراءة بيانات الإدارة."
    );
  }

  if (profile.role !== "admin") {
    redirect("/dashboard");
  }

  const {
    data: itemsData,
    error: itemsError,
  } = await supabase
    .from("watchlist_items")
    .select(`
      id,
      symbol,
      company_name,
      watch_status,
      important_level,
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
    });

  if (itemsError) {
    throw new Error(
      "تعذر قراءة قائمة المراقبة: " +
        itemsError.message
    );
  }

  const items =
    (itemsData || []) as WatchlistItem[];

  const total = items.length;
  const visible = items.filter(
    (item) => item.is_visible
  ).length;
  const ready = items.filter(
    (item) =>
      item.watch_status ===
      "ready_entry"
  ).length;
  const paused = items.filter(
    (item) =>
      item.watch_status ===
      "paused"
  ).length;

  const inputStyle = {
    width: "100%",
    boxSizing:
      "border-box" as const,
    padding: "11px 12px",
    borderRadius: "10px",
    border:
      "1px solid #4a3b20",
    background: "#0d0f13",
    color: "#ffffff",
    outline: "none",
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
      <section className="watchlist-page">
        <style>{`
          .watchlist-page {
            width: 100%;
            box-sizing: border-box;
            padding: 26px;
          }

          .watchlist-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(
              28px,
              3vw,
              40px
            );
          }

          .watchlist-hero p {
            margin: 8px 0 18px;
            color: #aeb1b8;
            line-height: 1.8;
          }

          .watchlist-kpis {
            display: grid;
            grid-template-columns:
              repeat(
                4,
                minmax(0, 1fr)
              );
            gap: 12px;
            margin-bottom: 18px;
          }

          .watch-kpi {
            padding: 16px;
            border-radius: 14px;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .18
              );
            background:
              rgba(
                255,
                255,
                255,
                .02
              );
          }

          .watch-kpi span {
            display: block;
            color: #9ea2aa;
            font-size: 12px;
            margin-bottom: 7px;
          }

          .watch-kpi strong {
            font-size: 27px;
          }

          .watch-kpi.total strong {
            color: #f4d35e;
          }

          .watch-kpi.visible strong {
            color: #69e58c;
          }

          .watch-kpi.ready strong {
            color: #78b7ff;
          }

          .watch-kpi.paused strong {
            color: #aeb1b8;
          }

          .watch-card {
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .22
              );
            background:
              rgba(
                255,
                255,
                255,
                .018
              );
            border-radius: 16px;
            padding: 18px;
            margin-bottom: 18px;
          }

          .watch-card-title {
            margin: 0 0 14px;
            color: #f4d35e;
            font-size: 20px;
          }

          .watch-form-grid {
            display: grid;
            grid-template-columns:
              repeat(
                3,
                minmax(0, 1fr)
              );
            gap: 12px;
          }

          .watch-form-grid label,
          .watch-edit-grid label {
            color: #d8d9dd;
            font-size: 13px;
            font-weight: 800;
          }

          .watch-form-grid label span,
          .watch-edit-grid label span {
            display: block;
            margin-bottom: 6px;
          }

          .watch-wide {
            grid-column: span 2;
          }

          .watch-full {
            grid-column: 1 / -1;
          }

          .watch-textarea {
            min-height: 110px;
            resize: vertical;
          }

          .watch-hint {
            margin-top: 6px;
            color: #91969f;
            font-size: 11px;
            line-height: 1.7;
          }

          .watch-submit-row,
          .watch-actions {
            display: flex;
            align-items: center;
            gap: 8px;
            flex-wrap: wrap;
            margin-top: 14px;
          }

          .watch-primary {
            min-height: 44px;
            padding: 10px 18px;
            border-radius: 10px;
            border:
              1px solid #f4d35e;
            background:
              linear-gradient(
                135deg,
                #c99508,
                #f4d35e
              );
            color: #18130a;
            font-weight: 900;
            cursor: pointer;
            transition:
              transform .13s ease,
              filter .18s ease,
              box-shadow .18s ease;
          }

          .watch-primary:hover {
            filter: brightness(1.08);
            transform: translateY(-1px);
            box-shadow:
              0 8px 20px
              rgba(
                216,
                170,
                25,
                .18
              );
          }

          .watch-primary:active {
            transform: scale(.97);
          }

          .watch-list {
            display: grid;
            gap: 14px;
          }

          .watch-item {
            border:
              1px solid
              rgba(
                255,
                255,
                255,
                .07
              );
            background:
              rgba(
                255,
                255,
                255,
                .015
              );
            border-radius: 15px;
            overflow: hidden;
          }

          .watch-item-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            flex-wrap: wrap;
            padding: 14px 16px;
            border-bottom:
              1px solid
              rgba(
                255,
                255,
                255,
                .06
              );
          }

          .watch-company {
            display: flex;
            align-items: center;
            gap: 10px;
            flex-wrap: wrap;
          }

          .watch-symbol {
            color: #f4d35e;
            font-size: 22px;
            font-weight: 900;
            letter-spacing: .5px;
          }

          .watch-company-name {
            color: #ffffff;
            font-size: 14px;
            font-weight: 800;
          }

          .watch-status {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 6px 10px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 900;
            border:
              1px solid
              rgba(
                255,
                255,
                255,
                .12
              );
          }

          .watch-status.support,
          .watch-status.ready {
            color: #69e58c;
            background:
              rgba(
                105,
                229,
                140,
                .07
              );
            border-color:
              rgba(
                105,
                229,
                140,
                .25
              );
          }

          .watch-status.resistance {
            color: #ff8a8a;
            background:
              rgba(
                255,
                107,
                107,
                .07
              );
            border-color:
              rgba(
                255,
                107,
                107,
                .25
              );
          }

          .watch-status.waiting,
          .watch-status.watching {
            color: #f4d35e;
            background:
              rgba(
                244,
                211,
                94,
                .06
              );
            border-color:
              rgba(
                244,
                211,
                94,
                .22
              );
          }

          .watch-status.paused {
            color: #aeb1b8;
            background:
              rgba(
                174,
                177,
                184,
                .05
              );
            border-color:
              rgba(
                174,
                177,
                184,
                .20
              );
          }

          .watch-item-body {
            padding: 16px;
          }

          .watch-summary {
            display: grid;
            grid-template-columns:
              repeat(
                3,
                minmax(0, 1fr)
              );
            gap: 10px;
            margin-bottom: 14px;
          }

          .watch-summary-box {
            padding: 12px;
            border-radius: 11px;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .12
              );
            background:
              rgba(
                216,
                170,
                25,
                .025
              );
          }

          .watch-summary-box span {
            display: block;
            color: #8f939c;
            font-size: 11px;
            margin-bottom: 6px;
          }

          .watch-summary-box strong {
            color: #fff;
            font-size: 14px;
          }

          .watch-note {
            padding: 13px;
            border-radius: 11px;
            border:
              1px solid
              rgba(
                255,
                255,
                255,
                .06
              );
            background:
              rgba(
                255,
                255,
                255,
                .015
              );
            color: #d7d9de;
            line-height: 1.9;
            white-space: pre-wrap;
            margin-bottom: 14px;
          }

          .watch-edit-grid {
            display: grid;
            grid-template-columns:
              repeat(
                3,
                minmax(0, 1fr)
              );
            gap: 10px;
          }

          .empty-watch {
            padding: 34px;
            text-align: center;
            color: #aeb1b8;
          }

          @media (
            max-width: 1100px
          ) {
            .watchlist-kpis {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0, 1fr)
                );
            }

            .watch-form-grid,
            .watch-edit-grid {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0, 1fr)
                );
            }

            .watch-summary {
              grid-template-columns:
                repeat(
                  2,
                  minmax(0, 1fr)
                );
            }
          }

          @media (
            max-width: 760px
          ) {
            .watchlist-page {
              padding: 14px;
            }

            .watch-form-grid,
            .watch-edit-grid,
            .watch-summary {
              grid-template-columns: 1fr;
            }

            .watch-wide,
            .watch-full {
              grid-column: auto;
            }

            .watch-actions {
              align-items: stretch;
              flex-direction: column;
            }

            .watch-actions form,
            .watch-actions button {
              width: 100%;
            }
          }

          @media (
            max-width: 460px
          ) {
            .watchlist-kpis {
              grid-template-columns: 1fr;
            }
          }
        `}</style>

        <div className="watchlist-hero">
          <h2>
            ◉ إدارة المراقبة
          </h2>

          <p>
            أضيفي الشركات التي تحتاج متابعة قبل الدخول،
            وحددي الحالة والمستوى المهم والملاحظة التي ستظهر للمتدربات.
          </p>
        </div>

        <div className="watchlist-kpis">
          <div className="watch-kpi total">
            <span>إجمالي الشركات</span>
            <strong>{total}</strong>
          </div>

          <div className="watch-kpi visible">
            <span>الظاهرة للمتدربات</span>
            <strong>{visible}</strong>
          </div>

          <div className="watch-kpi ready">
            <span>جاهزة للدخول</span>
            <strong>{ready}</strong>
          </div>

          <div className="watch-kpi paused">
            <span>موقوفة</span>
            <strong>{paused}</strong>
          </div>
        </div>

        <div className="watch-card">
          <h3 className="watch-card-title">
            ➕ إضافة شركة للمراقبة
          </h3>

          <form action={createWatchlistItem}>
            <div className="watch-form-grid">
              <label>
                <span>
                  رمز الشركة *
                </span>
                <input
                  name="symbol"
                  placeholder="مثال: NVDA"
                  required
                  style={inputStyle}
                />
              </label>

              <label>
                <span>
                  اسم الشركة
                </span>
                <input
                  name="company_name"
                  placeholder="مثال: NVIDIA"
                  style={inputStyle}
                />
              </label>

              <label>
                <span>
                  حالة المراقبة
                </span>
                <select
                  name="watch_status"
                  defaultValue="watching"
                  style={inputStyle}
                >
                  <option value="watching">
                    ◉ تحت المراقبة
                  </option>
                  <option value="near_support">
                    🟢 قرب الدعم
                  </option>
                  <option value="near_resistance">
                    🔴 قرب المقاومة
                  </option>
                  <option value="waiting_confirmation">
                    🟡 انتظار تأكيد
                  </option>
                  <option value="ready_entry">
                    ✅ جاهزة للدخول
                  </option>
                  <option value="paused">
                    ⏸ إيقاف المراقبة
                  </option>
                </select>
              </label>

              <label>
                <span>
                  المستوى المهم
                </span>
                <input
                  name="important_level"
                  placeholder="مثال: 355 أو دعم 165"
                  style={inputStyle}
                />
              </label>

              <label>
                <span>
                  ترتيب العرض
                </span>
                <input
                  name="display_order"
                  type="number"
                  defaultValue="0"
                  style={inputStyle}
                />
              </label>

              <label>
                <span>
                  الظهور للمتدربات
                </span>
                <select
                  name="is_visible"
                  defaultValue="true"
                  style={inputStyle}
                >
                  <option value="true">
                    ظاهرة
                  </option>
                  <option value="false">
                    مخفية
                  </option>
                </select>
              </label>

              <label className="watch-full">
                <span>
                  الملاحظة
                </span>
                <textarea
                  name="note"
                  placeholder="مثال: ننتظر اختراق المقاومة ثم تأكيد الحركة قبل الدخول."
                  className="watch-textarea"
                  style={inputStyle}
                />
              </label>
            </div>

            <div className="watch-submit-row">
              <button
                type="submit"
                className="watch-primary"
              >
                💾 إضافة للمراقبة
              </button>
            </div>
          </form>
        </div>

        <div className="watch-card">
          <h3 className="watch-card-title">
            📋 الشركات تحت المراقبة
          </h3>

          {items.length === 0 ? (
            <div className="empty-watch">
              لا توجد شركات في قائمة المراقبة حتى الآن.
            </div>
          ) : (
            <div className="watch-list">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="watch-item"
                >
                  <div className="watch-item-header">
                    <div className="watch-company">
                      <span className="watch-symbol">
                        {item.symbol}
                      </span>

                      <span className="watch-company-name">
                        {item.company_name ||
                          "بدون اسم"}
                      </span>

                      <span
                        className={`watch-status ${statusClass(
                          item.watch_status
                        )}`}
                      >
                        {statusLabel(
                          item.watch_status
                        )}
                      </span>
                    </div>

                    <span
                      className={`watch-status ${
                        item.is_visible
                          ? "support"
                          : "paused"
                      }`}
                    >
                      {item.is_visible
                        ? "👁 ظاهرة"
                        : "🙈 مخفية"}
                    </span>
                  </div>

                  <div className="watch-item-body">
                    <div className="watch-summary">
                      <div className="watch-summary-box">
                        <span>المستوى المهم</span>
                        <strong>
                          {item.important_level ||
                            "—"}
                        </strong>
                      </div>

                      <div className="watch-summary-box">
                        <span>ترتيب العرض</span>
                        <strong>
                          {item.display_order}
                        </strong>
                      </div>

                      <div className="watch-summary-box">
                        <span>تاريخ الإضافة</span>
                        <strong>
                          {formatDate(
                            item.created_at
                          )}
                        </strong>
                      </div>
                    </div>

                    <div className="watch-note">
                      {item.note ||
                        "لا توجد ملاحظة."}
                    </div>

                    <form
                      action={updateWatchlistItem}
                      className="watch-edit-grid"
                    >
                      <input
                        type="hidden"
                        name="item_id"
                        value={item.id}
                      />

                      <label>
                        <span>
                          الرمز
                        </span>
                        <input
                          name="symbol"
                          defaultValue={
                            item.symbol
                          }
                          style={inputStyle}
                        />
                      </label>

                      <label>
                        <span>
                          اسم الشركة
                        </span>
                        <input
                          name="company_name"
                          defaultValue={
                            item.company_name ||
                            ""
                          }
                          style={inputStyle}
                        />
                      </label>

                      <label>
                        <span>
                          الحالة
                        </span>
                        <select
                          name="watch_status"
                          defaultValue={
                            item.watch_status
                          }
                          style={inputStyle}
                        >
                          <option value="watching">
                            تحت المراقبة
                          </option>
                          <option value="near_support">
                            قرب الدعم
                          </option>
                          <option value="near_resistance">
                            قرب المقاومة
                          </option>
                          <option value="waiting_confirmation">
                            انتظار تأكيد
                          </option>
                          <option value="ready_entry">
                            جاهزة للدخول
                          </option>
                          <option value="paused">
                            إيقاف المراقبة
                          </option>
                        </select>
                      </label>

                      <label>
                        <span>
                          المستوى المهم
                        </span>
                        <input
                          name="important_level"
                          defaultValue={
                            item.important_level ||
                            ""
                          }
                          style={inputStyle}
                        />
                      </label>

                      <label>
                        <span>
                          ترتيب العرض
                        </span>
                        <input
                          name="display_order"
                          type="number"
                          defaultValue={
                            item.display_order
                          }
                          style={inputStyle}
                        />
                      </label>

                      <label>
                        <span>
                          الظهور
                        </span>
                        <select
                          name="is_visible"
                          defaultValue={
                            item.is_visible
                              ? "true"
                              : "false"
                          }
                          style={inputStyle}
                        >
                          <option value="true">
                            ظاهرة
                          </option>
                          <option value="false">
                            مخفية
                          </option>
                        </select>
                      </label>

                      <label className="watch-full">
                        <span>
                          الملاحظة
                        </span>
                        <textarea
                          name="note"
                          defaultValue={
                            item.note ||
                            ""
                          }
                          className="watch-textarea"
                          style={inputStyle}
                        />
                      </label>

                      <div className="watch-full watch-actions">
                        <AdminActionButton
                          variant="success"
                          pendingText="جاري حفظ التعديل..."
                        >
                          💾 حفظ التعديل
                        </AdminActionButton>
                      </div>
                    </form>

                    <div className="watch-actions">
                      {item.watch_status !==
                      "ready_entry" ? (
                        <form action={updateWatchlistStatus}>
                          <input
                            type="hidden"
                            name="item_id"
                            value={item.id}
                          />
                          <input
                            type="hidden"
                            name="watch_status"
                            value="ready_entry"
                          />

                          <AdminActionButton
                            variant="success"
                            pendingText="جاري التحديث..."
                          >
                            ✅ جاهزة للدخول
                          </AdminActionButton>
                        </form>
                      ) : null}

                      {item.watch_status !==
                      "paused" ? (
                        <form action={updateWatchlistStatus}>
                          <input
                            type="hidden"
                            name="item_id"
                            value={item.id}
                          />
                          <input
                            type="hidden"
                            name="watch_status"
                            value="paused"
                          />

                          <AdminActionButton
                            variant="warning"
                            pendingText="جاري الإيقاف..."
                          >
                            ⏸ إيقاف المراقبة
                          </AdminActionButton>
                        </form>
                      ) : null}

                      <form action={updateWatchlistVisibility}>
                        <input
                          type="hidden"
                          name="item_id"
                          value={item.id}
                        />
                        <input
                          type="hidden"
                          name="is_visible"
                          value={
                            item.is_visible
                              ? "false"
                              : "true"
                          }
                        />

                        <AdminActionButton
                          variant={
                            item.is_visible
                              ? "warning"
                              : "success"
                          }
                          pendingText="جاري التحديث..."
                        >
                          {item.is_visible
                            ? "🙈 إخفاء"
                            : "👁 إظهار"}
                        </AdminActionButton>
                      </form>

                      <form action={deleteWatchlistItem}>
                        <input
                          type="hidden"
                          name="item_id"
                          value={item.id}
                        />

                        <AdminActionButton
                          variant="danger"
                          pendingText="جاري الحذف..."
                        >
                          🗑 حذف
                        </AdminActionButton>
                      </form>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </AppShell>
  );
}
