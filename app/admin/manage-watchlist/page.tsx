import { ENTERED_HIDE_AFTER_MS, loadEnteredTimes } from "@/lib/watchlist/entered-filter";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { AdminActionButton } from "@/components/admin-action-button";
import { getArabicCompanyNameBySymbol } from "@/lib/company-names";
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
  asset_type?: string | null;
  important_level: string | null;
  option_bias: "call" | "put" | null;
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
      return "قرب الدعم";
    case "near_resistance":
      return "قرب المقاومة";
    case "waiting_confirmation":
      return "انتظار تأكيد";
    case "ready_entry":
      return "جاهزة للدخول";
    case "paused":
      return "موقوفة";
    default:
      return "تحت المراقبة";
  }
}

function statusEmoji(
  status: WatchlistItem["watch_status"]
) {
  switch (status) {
    case "near_support":
      return "🟢";
    case "near_resistance":
      return "🔴";
    case "waiting_confirmation":
      return "🟡";
    case "ready_entry":
      return "✅";
    case "paused":
      return "⏸";
    default:
      return "👀";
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

function optionBiasLabel(
  value: WatchlistItem["option_bias"]
) {
  if (value === "call") return "CALL";
  if (value === "put") return "PUT";
  return "غير محدد";
}

function optionBiasClass(
  value: WatchlistItem["option_bias"]
) {
  if (value === "call") return "call";
  if (value === "put") return "put";
  return "unset";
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
      asset_type,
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
    });

  if (itemsError) {
    throw new Error(
      "تعذر قراءة قائمة المراقبة: " +
        itemsError.message
    );
  }

  const items =
    (itemsData || []) as WatchlistItem[];

  // الشركات التي دخلنا فيها صفقة: مخفية عن المتدربين بعد 15 دقيقة من الدخول
  const enteredTimes = await loadEnteredTimes(supabase, items);

  const {
    data: favoriteRows,
    error: favoritesError,
  } = await supabase
    .from("favorites")
    .select("item_id")
    .eq("user_id", user.id)
    .eq("item_type", "watchlist");

  if (favoritesError) {
    throw new Error(
      "تعذر قراءة المفضلة: " +
        favoritesError.message
    );
  }

  const favoriteWatchlistIds =
    new Set(
      (favoriteRows || []).map(
        (row) => String(row.item_id)
      )
    );

  async function toggleWatchlistFavorite(
    formData: FormData
  ) {
    "use server";

    const actionSupabase =
      await createClient();

    const {
      data: { user: actionUser },
      error: actionUserError,
    } =
      await actionSupabase.auth.getUser();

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
      .select("role")
      .eq("id", actionUser.id)
      .maybeSingle();

    if (
      actionProfileError ||
      !actionProfile ||
      actionProfile.role !== "admin"
    ) {
      throw new Error(
        "ليس لديك صلاحية تعديل المفضلة."
      );
    }

    const itemId = String(
      formData.get("item_id") || ""
    ).trim();

    const favoriteAction = String(
      formData.get("favorite_action") || ""
    ).trim();

    if (!itemId) {
      throw new Error(
        "معرّف عنصر المراقبة غير موجود."
      );
    }

    if (favoriteAction === "remove") {
      const { error } =
        await actionSupabase
          .from("favorites")
          .delete()
          .eq("user_id", actionUser.id)
          .eq("item_type", "watchlist")
          .eq("item_id", itemId);

      if (error) {
        throw new Error(
          "تعذر حذف الشركة من المفضلة: " +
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
              item_type: "watchlist",
              item_id: itemId,
            },
            {
              onConflict:
                "user_id,item_type,item_id",
              ignoreDuplicates: true,
            }
          );

      if (error) {
        throw new Error(
          "تعذر إضافة الشركة إلى المفضلة: " +
            error.message
        );
      }
    }

    revalidatePath(
      "/admin/manage-watchlist"
    );
    revalidatePath(
      "/admin/favorites"
    );
  }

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
    padding: "13px 14px",
    borderRadius: "11px",
    border:
      "1px solid #4a3b20",
    background: "#0d0f13",
    color: "#ffffff",
    outline: "none",
    fontSize: "15px",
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
            padding: 28px;
          }

          .watchlist-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(30px, 3vw, 42px);
          }

          .watchlist-hero p {
            margin: 10px 0 20px;
            color: #c0c3ca;
            line-height: 1.9;
            font-size: 16px;
          }

          .watchlist-kpis {
            display: grid;
            grid-template-columns: repeat(4,minmax(0,1fr));
            gap: 14px;
            margin-bottom: 20px;
          }

          .watch-kpi {
            padding: 18px;
            border-radius: 15px;
            border: 1px solid rgba(216,170,25,.18);
            background: rgba(255,255,255,.02);
          }

          .watch-kpi span {
            display: block;
            color: #a6aab2;
            font-size: 14px;
            margin-bottom: 8px;
            font-weight: 800;
          }

          .watch-kpi strong {
            font-size: 30px;
          }

          .watch-kpi.total strong { color: #f4d35e; }
          .watch-kpi.visible strong { color: #69e58c; }
          .watch-kpi.ready strong { color: #78b7ff; }
          .watch-kpi.paused strong { color: #aeb1b8; }

          .watch-card {
            border: 1px solid rgba(216,170,25,.22);
            background: rgba(255,255,255,.018);
            border-radius: 17px;
            padding: 20px;
            margin-bottom: 20px;
          }

          .watch-card-title {
            margin: 0 0 16px;
            color: #f4d35e;
            font-size: 23px;
          }

          .watch-form-grid {
            display: grid;
            grid-template-columns: repeat(3,minmax(0,1fr));
            gap: 14px;
          }

          .watch-form-grid label,
          .watch-edit-grid label {
            color: #e0e2e7;
            font-size: 15px;
            font-weight: 900;
          }

          .watch-form-grid label span,
          .watch-edit-grid label span {
            display: block;
            margin-bottom: 7px;
          }

          .watch-auto-name {
            display: flex;
            align-items: center;
            min-height: 48px;
            box-sizing: border-box;
            padding: 11px 13px;
            border-radius: 11px;
            border: 1px solid rgba(216,170,25,.24);
            background: rgba(216,170,25,.055);
            color: #f4d35e;
            font-size: 13px;
            font-weight: 900;
            line-height: 1.5;
          }

          .watch-full {
            grid-column: 1 / -1;
          }

          .watch-textarea {
            min-height: 120px;
            resize: vertical;
            line-height: 1.8;
          }

          .watch-submit-row,
          .watch-actions {
            display: flex;
            align-items: center;
            gap: 9px;
            flex-wrap: wrap;
            margin-top: 15px;
          }

          .watch-primary {
            min-height: 46px;
            padding: 11px 20px;
            border-radius: 11px;
            border: 1px solid #f4d35e;
            background: linear-gradient(135deg,#c99508,#f4d35e);
            color: #18130a;
            font-weight: 900;
            font-size: 15px;
            cursor: pointer;
            transition: transform .13s ease,filter .18s ease,box-shadow .18s ease;
          }

          .watch-primary:hover {
            filter: brightness(1.08);
            transform: translateY(-1px);
            box-shadow: 0 8px 20px rgba(216,170,25,.18);
          }

          .watch-primary:active {
            transform: scale(.97);
          }

          .watch-grid {
            display: grid;
            grid-template-columns: repeat(4,minmax(0,1fr));
            gap: 12px;
          }

          .watch-mini-card {
            position: relative;
            min-height: 215px;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            border-radius: 18px;
            border: 1px solid rgba(216,170,25,.28);
            background:
              radial-gradient(circle at 85% 10%,rgba(216,170,25,.11),transparent 32%),
              linear-gradient(180deg,rgba(20,22,26,.99),rgba(10,12,16,.99));
            box-shadow: 0 14px 32px rgba(0,0,0,.22);
            transition: transform .16s ease,border-color .18s ease,box-shadow .18s ease;
          }

          .watch-mini-card:hover {
            transform: translateY(-2px);
            border-color: rgba(244,211,94,.52);
            box-shadow: 0 16px 34px rgba(0,0,0,.26);
          }

          .watch-mini-top {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 14px;
            padding: 14px 14px 9px;
          }

          .watch-mini-symbol {
            color: #f4d35e;
            font-size: 24px;
            font-weight: 900;
            letter-spacing: .5px;
            line-height: 1;
          }

          .watch-mini-company {
            margin-top: 5px;
            color: #f0f1f4;
            font-size: 13px;
            font-weight: 900;
          }

          .watch-mini-favorite-form {
            margin: 0;
            flex: 0 0 auto;
          }

          .watch-mini-status-actions {
            display: flex;
            align-items: center;
            gap: 7px;
            flex: 0 0 auto;
          }

          .watch-mini-favorite {
            width: 34px;
            height: 34px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 0;
            border-radius: 9px;
            border: 1px solid rgba(244,211,94,.30);
            background: rgba(244,211,94,.055);
            color: #8d9199;
            font-size: 22px;
            line-height: 1;
            cursor: pointer;
            transition:
              transform .14s ease,
              background .18s ease,
              color .18s ease,
              box-shadow .18s ease;
          }

          .watch-mini-favorite:hover {
            transform: translateY(-1px);
            background: rgba(244,211,94,.11);
          }

          .watch-mini-favorite.active {
            color: #f4d35e;
            background: rgba(244,211,94,.10);
            box-shadow:
              0 0 14px rgba(244,211,94,.12);
          }

          .watch-mini-status {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            padding: 5px 8px;
            border-radius: 999px;
            font-size: 10px;
            font-weight: 900;
            border: 1px solid rgba(255,255,255,.10);
            white-space: nowrap;
          }

          .watch-mini-status.support,
          .watch-mini-status.ready {
            color: #69e58c;
            background: rgba(105,229,140,.08);
            border-color: rgba(105,229,140,.28);
          }

          .watch-mini-status.resistance {
            color: #ff8a8a;
            background: rgba(255,107,107,.08);
            border-color: rgba(255,107,107,.28);
          }

          .watch-mini-status.waiting,
          .watch-mini-status.watching {
            color: #f4d35e;
            background: rgba(244,211,94,.07);
            border-color: rgba(244,211,94,.25);
          }

          .watch-mini-status.paused {
            color: #b8bbc2;
            background: rgba(174,177,184,.06);
            border-color: rgba(174,177,184,.22);
          }

          .watch-signal-banner {
            margin: 0 14px 10px;
            padding: 11px 12px;
            border-radius: 12px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            border: 1px solid rgba(255,255,255,.10);
            font-weight: 1000;
          }

          .watch-signal-banner.support {
            color: #b7ffd0;
            background: linear-gradient(135deg,rgba(24,116,60,.72),rgba(34,92,54,.38));
            border-color: rgba(105,229,140,.42);
          }

          .watch-signal-banner.resistance {
            color: #ffd0d0;
            background: linear-gradient(135deg,rgba(132,36,43,.78),rgba(86,28,33,.44));
            border-color: rgba(255,138,138,.46);
          }

          .watch-signal-banner.neutral {
            color: #ffe996;
            background: rgba(216,170,25,.07);
            border-color: rgba(244,211,94,.24);
          }

          .watch-signal-banner strong {
            font-size: 15px;
            font-weight: 1000;
          }

          .watch-option-bias {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 78px;
            padding: 6px 9px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 1000;
            border: 1px solid transparent;
          }

          .watch-option-bias.call {
            color: #a8ffd0;
            background: rgba(42,175,100,.14);
            border-color: rgba(86,229,151,.42);
          }

          .watch-option-bias.put {
            color: #ffc0c5;
            background: rgba(205,67,80,.14);
            border-color: rgba(255,112,126,.42);
          }

          .watch-option-bias.unset {
            color: #c8ccd3;
            background: rgba(170,174,181,.08);
            border-color: rgba(170,174,181,.22);
          }

          .watch-mini-content {
            padding: 0 14px 10px;
            flex: 1;
          }

          .watch-mini-level {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            padding: 9px 10px;
            margin-bottom: 8px;
            border-radius: 12px;
            border: 1px solid rgba(216,170,25,.14);
            background: rgba(216,170,25,.03);
          }

          .watch-mini-level span {
            color: #a7abb3;
            font-size: 10px;
            font-weight: 800;
          }

          .watch-mini-level strong {
            color: #fff;
            font-size: 14px;
          }

          .watch-mini-note {
            min-height: 48px;
            color: #eceef2;
            font-size: 12px;
            line-height: 1.7;
            white-space: pre-wrap;
          }

          .watch-mini-meta {
            margin-top: 8px;
            color: #979ca5;
            font-size: 9px;
            font-weight: 700;
          }

          .watch-mini-footer {
            display: grid;
            grid-template-columns: repeat(2,minmax(0,1fr));
            gap: 6px;
            padding: 9px 12px 11px;
            border-top: 1px solid rgba(255,255,255,.055);
            background: rgba(255,255,255,.012);
          }

          .watch-mini-footer form,
          .watch-mini-footer button {
            width: 100%;
          }

          .watch-mini-footer button {
            min-height: 34px !important;
            padding: 6px 8px !important;
            font-size: 11px !important;
            border-radius: 8px !important;
          }

          .watch-edit-details {
            grid-column: 1 / -1;
            width: 100%;
            margin-top: 2px;
          }

          .watch-edit-details summary {
            list-style: none;
            cursor: pointer;
            user-select: none;
            min-height: 34px;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 5px;
            padding: 6px 8px;
            border-radius: 10px;
            border: 1px solid rgba(120,183,255,.30);
            background: rgba(120,183,255,.07);
            color: #a9d0ff;
            font-size: 11px;
            font-weight: 900;
            transition: transform .12s ease,background .18s ease,border-color .18s ease;
          }

          .watch-edit-details summary::-webkit-details-marker {
            display: none;
          }

          .watch-edit-details summary:hover {
            background: rgba(120,183,255,.12);
            border-color: rgba(120,183,255,.52);
            transform: translateY(-1px);
          }

          .watch-edit-panel {
            margin-top: 12px;
            padding: 15px;
            border-radius: 12px;
            border: 1px solid rgba(255,255,255,.07);
            background: rgba(0,0,0,.14);
          }

          .watch-edit-grid {
            display: grid;
            grid-template-columns: repeat(2,minmax(0,1fr));
            gap: 11px;
          }

          .watch-visibility {
            position: absolute;
            top: 13px;
            left: 13px;
            width: 12px;
            height: 12px;
            border-radius: 50%;
            box-shadow: 0 0 12px currentColor;
          }

          .watch-visibility.visible {
            color: #69e58c;
            background: #69e58c;
          }

          .watch-visibility.hidden {
            color: #7d828c;
            background: #7d828c;
          }

          .empty-watch {
            padding: 36px;
            text-align: center;
            color: #b8bbc2;
            font-size: 15px;
          }

          @media (max-width: 1350px) {
            .watch-grid {
              grid-template-columns: repeat(3,minmax(0,1fr));
            }
          }

          @media (max-width: 1180px) {
            .watch-form-grid {
              grid-template-columns: repeat(2,minmax(0,1fr));
            }

            .watchlist-kpis {
              grid-template-columns: repeat(2,minmax(0,1fr));
            }

            .watch-grid {
              grid-template-columns: repeat(2,minmax(0,1fr));
            }
          }

          @media (max-width: 760px) {
            .watch-grid {
              grid-template-columns: 1fr;
            }

            .watch-mini-card {
              min-height: 0;
            }
          }

          @media (max-width: 760px) {
            .watchlist-page {
              padding: 14px;
            }

            .watch-form-grid,
            .watch-edit-grid {
              grid-template-columns: 1fr;
            }

            .watch-full {
              grid-column: auto;
            }

            .watch-mini-top {
              padding: 18px 16px 10px;
            }

            .watch-mini-content {
              padding: 0 16px 15px;
            }

            .watch-mini-footer {
              grid-template-columns: 1fr;
              padding: 13px 16px 16px;
            }

            .watch-edit-details {
              grid-column: auto;
            }

            .watch-mini-symbol {
              font-size: 28px;
            }

            .watch-mini-company,
            .watch-mini-note {
              font-size: 15px;
            }
          }

          @media (max-width: 460px) {
            .watchlist-kpis {
              grid-template-columns: 1fr;
            }

            .watch-mini-top {
              flex-direction: column;
              align-items: stretch;
            }

            .watch-mini-status-actions {
              align-self: flex-start;
            }

            .watch-mini-status {
              align-self: auto;
            }
          }
        `}</style>

        <div className="watchlist-hero">
          <h2>👀 إدارة المراقبة</h2>
          <p>
            إضافة الشركات التي تحتاج متابعة قبل الدخول،
            وتحديد الحالة والمستوى المهم والملاحظة التي ستظهر للمتدربين.
          </p>
        </div>

        <div className="watchlist-kpis">
          <div className="watch-kpi total">
            <span>إجمالي الشركات</span>
            <strong>{total}</strong>
          </div>

          <div className="watch-kpi visible">
            <span>👁️ الظاهرة للمتدربين</span>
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
                <span>رمز الشركة *</span>
                <input
                  name="symbol"
                  placeholder="مثال: NVDA"
                  required
                  style={inputStyle}
                />
              </label>

              <label>
                <span>اسم الشركة بالعربي</span>
                <div className="watch-auto-name">
                  يُحدد تلقائيًا من رمز الشركة بعد الحفظ
                </div>
              </label>

              <label>
                <span>حالة المراقبة</span>
                <select
                  name="watch_status"
                  defaultValue="watching"
                  style={inputStyle}
                >
                  <option value="watching">
                    👀 تحت المراقبة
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
                <span>النوع</span>
                <select
                  name="asset_type"
                  defaultValue="option"
                  style={inputStyle}
                >
                  <option value="option">📜 أوبشن</option>
                  <option value="stock">📈 أسهم</option>
                </select>
              </label>

              <label>
                <span>مناسب للعقد</span>
                <select
                  name="option_bias"
                  defaultValue=""
                  style={inputStyle}
                >
                  <option value="">⚪ غير محدد</option>
                  <option value="call">🟢 CALL</option>
                  <option value="put">🔴 PUT</option>
                </select>
              </label>

              <label>
                <span>المستوى المهم</span>
                <input
                  name="important_level"
                  placeholder="مثال: 355 أو دعم 165"
                  style={inputStyle}
                />
              </label>

              <label>
                <span>ترتيب العرض</span>
                <input
                  name="display_order"
                  type="number"
                  defaultValue="0"
                  style={inputStyle}
                />
              </label>

              <label>
                <span>الظهور للمتدربين</span>
                <select
                  name="is_visible"
                  defaultValue="true"
                  style={inputStyle}
                >
                  <option value="true">
                    👁️ ظاهرة
                  </option>
                  <option value="false">
                    🙈 مخفية
                  </option>
                </select>
              </label>

              <label className="watch-full">
                <span>الملاحظة</span>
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
            <div className="watch-grid">
              {items.map((item) => {
                const isFavorite =
                  favoriteWatchlistIds.has(
                    item.id
                  );

                return (
                <article
                  key={item.id}
                  className="watch-mini-card"
                >
                  <span
                    className={`watch-visibility ${
                      item.is_visible
                        ? "visible"
                        : "hidden"
                    }`}
                    title={
                      item.is_visible
                        ? "ظاهرة للمتدربين"
                        : "مخفية عن المتدربين"
                    }
                  />

                  <div className="watch-mini-top">
                    <div>
                      <div className="watch-mini-symbol">
                        {item.symbol}
                      </div>
                      <div className="watch-mini-company">
                        {getArabicCompanyNameBySymbol(
                          item.symbol,
                          item.company_name
                        )}
                      </div>
                      <WatchKindBadge
                        kind={item.asset_type}
                      />
                    </div>

                    <div className="watch-mini-status-actions">
                      <form
                        action={toggleWatchlistFavorite}
                        className="watch-mini-favorite-form"
                      >
                        <input
                          type="hidden"
                          name="item_id"
                          value={item.id}
                        />
                        <input
                          type="hidden"
                          name="favorite_action"
                          value={
                            isFavorite
                              ? "remove"
                              : "add"
                          }
                        />
                        <button
                          type="submit"
                          className={`watch-mini-favorite ${
                            isFavorite
                              ? "active"
                              : ""
                          }`}
                          title={
                            isFavorite
                              ? "إزالة من المفضلة"
                              : "إضافة إلى المفضلة"
                          }
                          aria-label={
                            isFavorite
                              ? "إزالة من المفضلة"
                              : "إضافة إلى المفضلة"
                          }
                        >
                          {isFavorite ? "★" : "☆"}
                        </button>
                      </form>

                      <span
                        className={`watch-mini-status ${statusClass(
                          item.watch_status
                        )}`}
                      >
                        <span>
                          {statusEmoji(
                            item.watch_status
                          )}
                        </span>
                        {statusLabel(
                          item.watch_status
                        )}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`watch-signal-banner ${
                      item.watch_status === "near_support"
                        ? "support"
                        : item.watch_status === "near_resistance"
                          ? "resistance"
                          : "neutral"
                    }`}
                  >
                    {enteredTimes.has(item) ? (
                      <strong style={{ display: "block", marginBottom: 6, color: "#60a5fa" }}>
                        🔵 تم الدخول — {Date.now() - (enteredTimes.get(item) || 0) >= ENTERED_HIDE_AFTER_MS
                          ? "مخفية الآن عن المتدربين"
                          : "تختفي عن المتدربين بعد 15 دقيقة من الدخول"}
                      </strong>
                    ) : null}
                    <strong>
                      {item.watch_status === "near_support"
                        ? "🟢 قرب منطقة الدعم"
                        : item.watch_status === "near_resistance"
                          ? "🔴 قرب منطقة المقاومة"
                          : `${statusEmoji(item.watch_status)} ${statusLabel(item.watch_status)}`}
                    </strong>

                    <span
                      className={`watch-option-bias ${optionBiasClass(
                        item.option_bias
                      )}`}
                    >
                      مناسب {optionBiasLabel(item.option_bias)}
                    </span>
                  </div>

                  <div className="watch-mini-content">
                    <div className="watch-mini-level">
                      <span>المستوى المهم</span>
                      <strong>
                        {item.important_level || "—"}
                      </strong>
                    </div>

                    <div className="watch-mini-level">
                      <span>مناسب للعقد</span>
                      <strong>
                        {optionBiasLabel(item.option_bias)}
                      </strong>
                    </div>

                    <div className="watch-mini-note">
                      {item.note || "لا توجد ملاحظة."}
                    </div>

                    <div className="watch-mini-meta">
                      أضيفت: {formatDate(item.created_at)}
                    </div>
                  </div>

                  <div className="watch-mini-footer">
                    {item.watch_status !== "ready_entry" ? (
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

                    {item.watch_status !== "paused" ? (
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
                          ⏸ إيقاف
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

                    <details className="watch-edit-details">
                      <summary>
                        ✏️ تعديل البطاقة
                      </summary>

                      <div className="watch-edit-panel">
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
                            <span>الرمز</span>
                            <input
                              name="symbol"
                              defaultValue={item.symbol}
                              style={inputStyle}
                            />
                          </label>

                          <label>
                            <span>اسم الشركة بالعربي</span>
                            <div className="watch-auto-name">
                              {getArabicCompanyNameBySymbol(
                                item.symbol,
                                item.company_name
                              )}
                            </div>
                          </label>

                          <label>
                            <span>الحالة</span>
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
                            <span>النوع</span>
                            <select
                              name="asset_type"
                              defaultValue={
                                item.asset_type === "stock"
                                  ? "stock"
                                  : "option"
                              }
                              style={inputStyle}
                            >
                              <option value="option">📜 أوبشن</option>
                              <option value="stock">📈 أسهم</option>
                            </select>
                          </label>

                          <label>
                            <span>مناسب للعقد</span>
                            <select
                              name="option_bias"
                              defaultValue={
                                item.option_bias || ""
                              }
                              style={inputStyle}
                            >
                              <option value="">⚪ غير محدد</option>
                              <option value="call">🟢 CALL</option>
                              <option value="put">🔴 PUT</option>
                            </select>
                          </label>

                          <label>
                            <span>المستوى المهم</span>
                            <input
                              name="important_level"
                              defaultValue={
                                item.important_level || ""
                              }
                              style={inputStyle}
                            />
                          </label>

                          <label>
                            <span>ترتيب العرض</span>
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
                            <span>الظهور</span>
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
                                👁️ ظاهرة
                              </option>
                              <option value="false">
                                🙈 مخفية
                              </option>
                            </select>
                          </label>

                          <label className="watch-full">
                            <span>الملاحظة</span>
                            <textarea
                              name="note"
                              defaultValue={
                                item.note || ""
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
                      </div>
                    </details>
                  </div>
                </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </AppShell>
  );
}

// شريط النوع على بطاقة المراقبة: أوبشن (بنفسجي) أو أسهم (أزرق)
function WatchKindBadge({ kind }: { kind?: string | null }) {
  const isStock = kind === "stock";

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        marginTop: 6,
        padding: "3px 10px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 900,
        border: isStock
          ? "1px solid rgba(96,165,250,.55)"
          : "1px solid rgba(167,139,250,.55)",
        background: isStock
          ? "rgba(59,130,246,.14)"
          : "rgba(139,92,246,.14)",
        color: isStock ? "#93c5fd" : "#c4b5fd",
      }}
    >
      {isStock ? "📈 أسهم" : "📜 أوبشن"}
    </span>
  );
}
