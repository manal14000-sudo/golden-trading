import { hideEnteredWatchlist } from "@/lib/watchlist/entered-filter";
import { revalidatePath } from "next/cache";
import { loadAssetAccess } from "@/lib/membership/access";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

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
  note: string | null;
  display_order: number;
  created_at: string | null;
  status_updated_at: string | null;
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
      return "◉";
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

function formatStatusUpdatedAt(
  value: string | null
) {
  if (!value) return "غير متوفر";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "غير متوفر";
  }

  return new Intl.DateTimeFormat(
    "ar-SA-u-ca-gregory",
    {
      timeZone: "Asia/Riyadh",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }
  ).format(date);
}


function watchToneClass(index: number) {
  const tones = [
    "tone-teal",
    "tone-blue",
    "tone-lemon",
    "tone-mint",
    "tone-pink",
    "tone-purple",
    "tone-orange",
  ];

  return tones[index % tones.length];
}

export default async function TraineeWatchlistPage() {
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
      "تعذر قراءة بيانات الحساب."
    );
  }

  if (profile.role !== "trainee") {
    redirect("/admin");
  }

  // قراءة قائمة المراقبة.
  // نحاول أولًا جلب status_updated_at، وإذا لم يكن العمود موجودًا
  // نعيد القراءة بدون هذا العمود حتى لا تتوقف الصفحة بالكامل.
  let itemsData: any[] | null = null;
  let itemsError: any = null;

  {
    const primaryResult = await supabase
      .from("watchlist_items")
      .select(`
        id,
        symbol,
        company_name,
        watch_status,
        important_level,
        note,
        display_order,
        created_at,
        status_updated_at,
        asset_type
      `)
      .eq("is_visible", true)
      .order("display_order", {
        ascending: true,
      })
      .order("created_at", {
        ascending: false,
      });

    itemsData = primaryResult.data;
    itemsError = primaryResult.error;
  }

  if (itemsError) {
    console.error(
      "WATCHLIST PRIMARY READ ERROR:",
      itemsError.message
    );

    const fallbackResult = await supabase
      .from("watchlist_items")
      .select(`
        id,
        symbol,
        company_name,
        watch_status,
        important_level,
        note,
        display_order,
        created_at
      `)
      .eq("is_visible", true)
      .order("display_order", {
        ascending: true,
      })
      .order("created_at", {
        ascending: false,
      });

    if (fallbackResult.error) {
      throw new Error(
        "تعذر تحميل قائمة المراقبة: " +
          fallbackResult.error.message
      );
    }

    itemsData = (fallbackResult.data || []).map(
      (item) => ({
        ...item,
        status_updated_at:
          item.created_at || null,
      })
    );
  }

  // صلاحيات العضويات: الفضية ترى مراقبة الأسهم فقط، والذهبية مراقبة الأوبشن فقط
  const assetAccess = await loadAssetAccess(supabase, user.id);

  // الشركات التي دخلنا فيها تختفي من المراقبة بعد 15 دقيقة من الدخول
  const items = await hideEnteredWatchlist(
    supabase,
    ((itemsData || []) as WatchlistItem[]).filter((item) =>
      (item.asset_type || "option") === "stock"
        ? assetAccess.stocks
        : assetAccess.options
    )
  );

  const {
    data: favoriteRows,
    error: favoritesError,
  } = await supabase
    .from("favorites")
    .select("item_id")
    .eq("user_id", user.id)
    .eq("item_type", "watchlist");

  // تعطل قراءة المفضلة لا يجب أن يمنع فتح قائمة المراقبة.
  if (favoritesError) {
    console.error(
      "WATCHLIST FAVORITES READ ERROR:",
      favoritesError.message
    );
  }

  const favoriteIds = new Set(
    (favoritesError ? [] : favoriteRows || []).map(
      (row) => String(row.item_id)
    )
  );

  async function toggleFavorite(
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
      .select("role")
      .eq("id", actionUser.id)
      .maybeSingle();

    if (
      actionProfileError ||
      !actionProfile ||
      actionProfile.role !== "trainee"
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
        "معرّف العنصر غير موجود."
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
          "تعذر حذف العنصر من المفضلة: " +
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
          "تعذر إضافة العنصر إلى المفضلة: " +
            error.message
        );
      }
    }

    revalidatePath(
      "/dashboard/watchlist"
    );
    revalidatePath(
      "/dashboard/favorites"
    );
    revalidatePath("/dashboard");
  }

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "عضو"
      }
      role="trainee"
    >
      <section className="trainee-watchlist-page">
        <style>{`
          .trainee-watchlist-page {
            width: 100%;
            box-sizing: border-box;
            padding: 28px;
          }

          .trainee-watchlist-hero {
            margin-bottom: 22px;
          }

          .trainee-watchlist-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(30px,3vw,42px);
          }

          .trainee-watchlist-hero p {
            margin: 9px 0 0;
            color: #b8bbc2;
            font-size: 15px;
            line-height: 1.9;
          }

          .trainee-watchlist-grid {
            display: grid;
            grid-template-columns: repeat(3,minmax(0,1fr));
            gap: 16px;
          }

          .trainee-watch-card {
            min-height: 190px;
            display: flex;
            flex-direction: column;
            padding: 18px;
            border-radius: 16px;
            border: 1px solid rgba(216,170,25,.28);
            background:
              radial-gradient(
                circle at 85% 10%,
                rgba(216,170,25,.09),
                transparent 34%
              ),
              linear-gradient(
                180deg,
                rgba(20,22,26,.98),
                rgba(10,12,16,.98)
              );
            box-shadow: 0 12px 26px rgba(0,0,0,.18);
            transition:
              transform .16s ease,
              border-color .18s ease,
              box-shadow .18s ease;
          }

          .trainee-watch-kind {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            margin-top: 6px;
            padding: 3px 10px;
            border-radius: 999px;
            font-size: 12px;
            font-weight: 900;
          }

          .trainee-watch-kind.option {
            border: 1px solid rgba(167,139,250,.55);
            background: rgba(139,92,246,.14);
            color: #c4b5fd;
          }

          .trainee-watch-kind.stock {
            border: 1px solid rgba(96,165,250,.55);
            background: rgba(59,130,246,.14);
            color: #93c5fd;
          }

          .gt-theme-light .trainee-watch-kind.option {
            color: #6d28d9;
          }

          .gt-theme-light .trainee-watch-kind.stock {
            color: #1d4ed8;
          }

          .trainee-watch-card:hover {
            transform: translateY(-2px);
            border-color: rgba(244,211,94,.52);
            box-shadow: 0 15px 30px rgba(0,0,0,.24);
          }

          .trainee-watch-top {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 12px;
            margin-bottom: 14px;
          }

          .trainee-watch-symbol {
            color: #f4d35e;
            font-size: 25px;
            font-weight: 900;
            letter-spacing: .4px;
            line-height: 1;
          }

          .trainee-watch-company {
            margin-top: 6px;
            color: #d7d9de;
            font-size: 13px;
            font-weight: 800;
          }

          .trainee-watch-status {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 6px 9px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 900;
            border: 1px solid rgba(255,255,255,.10);
            white-space: nowrap;
          }

          .trainee-watch-status.support,
          .trainee-watch-status.ready {
            color: #69e58c;
            background: rgba(105,229,140,.07);
            border-color: rgba(105,229,140,.25);
          }

          .trainee-watch-status.resistance {
            color: #ff8a8a;
            background: rgba(255,107,107,.07);
            border-color: rgba(255,107,107,.25);
          }

          .trainee-watch-status.waiting,
          .trainee-watch-status.watching {
            color: #f4d35e;
            background: rgba(244,211,94,.06);
            border-color: rgba(244,211,94,.22);
          }

          .trainee-watch-status.paused {
            color: #aeb1b8;
            background: rgba(174,177,184,.05);
            border-color: rgba(174,177,184,.20);
          }

          .trainee-watch-level {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 11px 12px;
            margin-bottom: 12px;
            border-radius: 11px;
            border: 1px solid rgba(216,170,25,.12);
            background: rgba(216,170,25,.025);
          }

          .trainee-watch-level span {
            color: #8f939c;
            font-size: 11px;
          }

          .trainee-watch-level strong {
            color: #fff;
            font-size: 15px;
          }

          .trainee-watch-note {
            flex: 1;
            color: #eceef2;
            font-size: 14px;
            line-height: 1.9;
            white-space: pre-wrap;
          }

          .trainee-watch-footer {
            margin-top: 14px;
            padding-top: 12px;
            border-top: 1px solid rgba(255,255,255,.055);
            color: #aeb3bc;
            font-size: 11px;
            line-height: 1.8;
          }

          .trainee-watch-updated {
            display: flex;
            align-items: center;
            gap: 7px;
            flex-wrap: wrap;
          }

          .trainee-watch-updated strong {
            color: #f4d35e;
            font-weight: 1000;
          }

          .trainee-watch-actions {
            display: flex;
            align-items: flex-start;
            gap: 8px;
            flex-shrink: 0;
          }

          .trainee-favorite-form {
            margin: 0;
          }

          .trainee-favorite-button {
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

          .trainee-favorite-button:hover {
            transform: translateY(-1px);
            color: #f4d35e;
            border-color: rgba(244,211,94,.62);
            background: rgba(216,170,25,.12);
          }

          .trainee-favorite-button:active {
            transform: scale(.95);
          }

          .trainee-favorite-button.active {
            color: #f4d35e;
            border-color: rgba(244,211,94,.56);
            background: rgba(216,170,25,.13);
            box-shadow: 0 0 16px rgba(216,170,25,.12);
          }

          .trainee-watch-empty {
            padding: 40px 20px;
            border-radius: 15px;
            border: 1px solid rgba(216,170,25,.16);
            background: rgba(255,255,255,.018);
            color: #b7bac1;
            text-align: center;
            line-height: 1.9;
          }


          /* =========================================
             LIGHT THEME — WATCHLIST
             Same identity as the new dashboard/trading theme
             ========================================= */

          .gt-theme-light .trainee-watchlist-page {
            color: #17343a;
          }

          .gt-theme-light .trainee-watchlist-hero {
            padding: 22px 24px;
            border-radius: 18px;
            border: 1px solid rgba(79,191,195,.30);
            background:
              radial-gradient(
                circle at 84% 0%,
                rgba(79,191,195,.18),
                transparent 35%
              ),
              linear-gradient(
                135deg,
                #eef8f8,
                #f7fbfb 52%,
                #f2f4dd
              );
            box-shadow:
              0 12px 28px rgba(47,127,134,.08);
          }

          .gt-theme-light .trainee-watchlist-hero h2 {
            color: #2f7f86 !important;
            font-weight: 1000;
          }

          .gt-theme-light .trainee-watchlist-hero p {
            color: #385b60 !important;
            font-size: 16px;
            font-weight: 700;
          }

          .trainee-watch-banner {
            margin: -18px -18px 14px;
            padding: 16px 18px 14px;
            border-radius: 16px 16px 0 0;
            border-bottom:
              1px solid
              color-mix(
                in srgb,
                var(--watch-accent) 46%,
                transparent
              );
            background:
              linear-gradient(
                135deg,
                var(--watch-banner-a),
                var(--watch-banner-b)
              );
          }

          .trainee-watch-card.tone-teal {
            --watch-accent: #329ea6;
            --watch-banner-a: #9edadd;
            --watch-banner-b: #74c6cb;
          }

          .trainee-watch-card.tone-blue {
            --watch-accent: #5b8fc6;
            --watch-banner-a: #b8d5ee;
            --watch-banner-b: #8ebbe0;
          }

          .trainee-watch-card.tone-lemon {
            --watch-accent: #a9ad43;
            --watch-banner-a: #ece8ad;
            --watch-banner-b: #dcd581;
          }

          .trainee-watch-card.tone-mint {
            --watch-accent: #62a980;
            --watch-banner-a: #bce0c9;
            --watch-banner-b: #91cba7;
          }

          .trainee-watch-card.tone-pink {
            --watch-accent: #bf6f8b;
            --watch-banner-a: #e9b7c8;
            --watch-banner-b: #d98da7;
          }

          .trainee-watch-card.tone-purple {
            --watch-accent: #8a73b8;
            --watch-banner-a: #d4c4ea;
            --watch-banner-b: #b7a0d8;
          }

          .trainee-watch-card.tone-orange {
            --watch-accent: #d08b46;
            --watch-banner-a: #f1c996;
            --watch-banner-b: #e9ad69;
          }

          .gt-theme-light .trainee-watch-card {
            min-height: 225px;
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #f7faf9
              ) !important;
            border-color:
              color-mix(
                in srgb,
                var(--watch-accent) 48%,
                #d7e5e5
              ) !important;
            box-shadow:
              0 12px 28px rgba(47,127,134,.09);
          }

          .gt-theme-light .trainee-watch-card:hover {
            border-color:
              color-mix(
                in srgb,
                var(--watch-accent) 72%,
                #ffffff
              ) !important;
            box-shadow:
              0 16px 34px rgba(47,127,134,.13);
          }

          .gt-theme-light .trainee-watch-top,
          .gt-theme-light .trainee-watch-top > div,
          .gt-theme-light .trainee-watch-symbol,
          .gt-theme-light .trainee-watch-company,
          .gt-theme-light .trainee-watch-actions,
          .gt-theme-light .trainee-favorite-form {
            background: transparent !important;
            box-shadow: none !important;
          }

          .gt-theme-light .trainee-watch-symbol {
            color: #17343a !important;
            font-size: 27px;
            font-weight: 1000;
          }

          .gt-theme-light .trainee-watch-company {
            color: #294b50 !important;
            font-size: 14px;
            font-weight: 900;
          }

          .gt-theme-light .trainee-favorite-button {
            width: 38px;
            height: 38px;
            border-radius: 10px;
            background:
              color-mix(
                in srgb,
                var(--watch-accent) 28%,
                transparent
              ) !important;
            border-color:
              color-mix(
                in srgb,
                var(--watch-accent) 62%,
                transparent
              ) !important;
            color:
              color-mix(
                in srgb,
                var(--watch-accent) 72%,
                #17343a
              ) !important;
            box-shadow: none !important;
          }

          .gt-theme-light .trainee-favorite-button:hover,
          .gt-theme-light .trainee-favorite-button.active {
            background:
              color-mix(
                in srgb,
                var(--watch-accent) 42%,
                transparent
              ) !important;
            border-color:
              color-mix(
                in srgb,
                var(--watch-accent) 78%,
                transparent
              ) !important;
            color: #17343a !important;
          }

          .gt-theme-light .trainee-watch-status {
            font-size: 14px;
            line-height: 1.4;
            padding: 7px 10px;
            font-weight: 1000;
          }

          .gt-theme-light .trainee-watch-status.support,
          .gt-theme-light .trainee-watch-status.ready {
            color: #1f633f !important;
            background: #dcefe4 !important;
            border-color: #82bd98 !important;
          }

          .gt-theme-light .trainee-watch-status.resistance {
            color: #913743 !important;
            background: #f4dfe3 !important;
            border-color: #d8949e !important;
          }

          .gt-theme-light .trainee-watch-status.waiting,
          .gt-theme-light .trainee-watch-status.watching {
            color: #5c4b09 !important;
            background: #eee7b7 !important;
            border-color: #c9b95e !important;
          }

          .gt-theme-light .trainee-watch-status.paused {
            color: #4f5960 !important;
            background: #e4e8ea !important;
            border-color: #adb7bc !important;
          }

          .gt-theme-light .trainee-watch-level {
            background:
              color-mix(
                in srgb,
                var(--watch-accent) 10%,
                #ffffff
              ) !important;
            border-color:
              color-mix(
                in srgb,
                var(--watch-accent) 34%,
                #d9e5e5
              ) !important;
          }

          .gt-theme-light .trainee-watch-level span {
            color: #4a666a !important;
            font-size: 14px;
            font-weight: 800;
          }

          .gt-theme-light .trainee-watch-level strong {
            color: #17343a !important;
            font-size: 17px;
            font-weight: 1000;
          }

          .gt-theme-light .trainee-watch-note {
            color: #294b50 !important;
            font-size: 16px;
            line-height: 1.8;
            font-weight: 700;
          }

          .gt-theme-light .trainee-watch-footer {
            border-top-color: #d7e3e4 !important;
            color: #536d71 !important;
            font-size: 13px;
          }

          .gt-theme-light .trainee-watch-updated strong {
            color: #2f7f86 !important;
          }

          .gt-theme-light .trainee-watch-empty {
            background: #ffffff !important;
            border-color: #9bcacc !important;
            color: #4d686c !important;
          }


          /* SAFE COLOR-ONLY UPDATE — no layout changes */

          .gt-theme-light .trainee-favorite-button {
            background:
              linear-gradient(
                180deg,
                rgba(244,211,94,.34),
                rgba(205,159,35,.24)
              ) !important;
            border-color: rgba(184,134,11,.58) !important;
            color: #735600 !important;
            box-shadow:
              inset 0 0 12px rgba(244,211,94,.16),
              0 3px 8px rgba(135,101,12,.08) !important;
          }

          .gt-theme-light .trainee-favorite-button:hover,
          .gt-theme-light .trainee-favorite-button.active {
            background:
              linear-gradient(
                180deg,
                rgba(244,211,94,.50),
                rgba(205,159,35,.34)
              ) !important;
            border-color: rgba(154,111,5,.72) !important;
            color: #5d4500 !important;
          }

          .gt-theme-light .trainee-watch-status.ready {
            color: #5d4600 !important;
            background:
              linear-gradient(
                180deg,
                rgba(244,211,94,.44),
                rgba(211,169,49,.30)
              ) !important;
            border-color: rgba(171,128,8,.70) !important;
            box-shadow:
              inset 0 0 10px rgba(244,211,94,.14) !important;
          }


          /* =========================================
             TABLET / IPAD LANDSCAPE — SAFE FIX ONLY
             Keep two cards, but stop header/footer overflow
             ========================================= */

          .trainee-watch-symbol {
            white-space: nowrap !important;
            word-break: keep-all !important;
            overflow-wrap: normal !important;
          }

          @media (min-width: 761px) and (max-width: 1150px) {
            .trainee-watch-banner {
              padding-bottom: 13px;
            }

            .trainee-watch-top {
              flex-direction: column;
              align-items: stretch;
              gap: 10px;
            }

            .trainee-watch-top > div:first-child {
              width: 100%;
              min-width: 0;
            }

            .trainee-watch-symbol {
              font-size: 24px !important;
              line-height: 1.1 !important;
            }

            .trainee-watch-company {
              font-size: 13px !important;
              line-height: 1.4 !important;
            }

            .trainee-watch-actions {
              width: 100%;
              min-width: 0;
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 8px;
              flex-wrap: nowrap;
            }

            .trainee-watch-status {
              min-width: 0;
              max-width: calc(100% - 48px);
              white-space: nowrap;
              font-size: 12px !important;
              padding: 6px 8px !important;
            }

            .trainee-favorite-button {
              flex: 0 0 36px;
              width: 36px !important;
              height: 36px !important;
            }

            .trainee-watch-level {
              gap: 8px;
              padding: 10px;
            }

            .trainee-watch-level span {
              font-size: 12px !important;
              white-space: nowrap;
            }

            .trainee-watch-level strong {
              font-size: 16px !important;
              white-space: nowrap;
            }

            .trainee-watch-note {
              font-size: 14px !important;
              line-height: 1.65 !important;
            }

            .trainee-watch-footer {
              font-size: 10.5px !important;
              line-height: 1.55 !important;
            }

            .trainee-watch-updated {
              display: grid !important;
              grid-template-columns: auto minmax(0,1fr);
              align-items: start;
              gap: 6px;
            }

            .trainee-watch-updated > span:last-child {
              min-width: 0;
              white-space: normal;
              overflow-wrap: anywhere;
            }

            .trainee-watch-updated strong {
              white-space: nowrap;
            }
          }


          /* =========================================
             FINAL WATCHLIST LIGHT-THEME CLEANUP
             - remove white boxes behind banner text
             - make "جاهزة للدخول" a stronger gold pill
             ========================================= */

          .gt-shell.gt-theme-light
          .trainee-watchlist-page
          .trainee-watch-banner,
          .gt-shell.gt-theme-light
          .trainee-watchlist-page
          .trainee-watch-top,
          .gt-shell.gt-theme-light
          .trainee-watchlist-page
          .trainee-watch-top > div,
          .gt-shell.gt-theme-light
          .trainee-watchlist-page
          .trainee-watch-symbol,
          .gt-shell.gt-theme-light
          .trainee-watchlist-page
          .trainee-watch-company,
          .gt-shell.gt-theme-light
          .trainee-watchlist-page
          .trainee-watch-actions,
          .gt-shell.gt-theme-light
          .trainee-watchlist-page
          .trainee-favorite-form {
            box-shadow: none !important;
          }

          .gt-shell.gt-theme-light
          .trainee-watchlist-page
          .trainee-watch-symbol,
          .gt-shell.gt-theme-light
          .trainee-watchlist-page
          .trainee-watch-company {
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            border: 0 !important;
            border-radius: 0 !important;
            outline: 0 !important;
            padding: 0 !important;
          }

          .gt-shell.gt-theme-light
          .trainee-watchlist-page
          .trainee-watch-symbol {
            color: #17343a !important;
            font-weight: 1000 !important;
          }

          .gt-shell.gt-theme-light
          .trainee-watchlist-page
          .trainee-watch-company {
            color: #294b50 !important;
            font-weight: 900 !important;
          }

          /* Golden cylinder like the stronger trading status pills */
          .gt-shell.gt-theme-light
          .trainee-watchlist-page
          .trainee-watch-status.ready {
            min-height: 36px !important;
            padding: 8px 13px !important;
            border-radius: 999px !important;
            color: #5b4300 !important;
            background:
              linear-gradient(
                180deg,
                rgba(244,211,94,.60),
                rgba(205,159,35,.40)
              ) !important;
            background-color: transparent !important;
            border:
              1px solid rgba(163,120,8,.78) !important;
            box-shadow:
              inset 0 0 12px rgba(255,235,142,.26),
              0 4px 10px rgba(135,101,12,.12) !important;
            font-size: 15px !important;
            line-height: 1.35 !important;
            font-weight: 1000 !important;
            white-space: nowrap !important;
          }

          /* Keep the favorite star integrated with the banner, not white */
          .gt-shell.gt-theme-light
          .trainee-watchlist-page
          .trainee-favorite-button,
          .gt-shell.gt-theme-light
          .trainee-watchlist-page
          .trainee-favorite-button:hover,
          .gt-shell.gt-theme-light
          .trainee-watchlist-page
          .trainee-favorite-button.active {
            background:
              linear-gradient(
                180deg,
                rgba(244,211,94,.42),
                rgba(205,159,35,.28)
              ) !important;
            background-color: transparent !important;
            background-image: none !important;
            border-color: rgba(163,120,8,.66) !important;
            color: #6a5000 !important;
            box-shadow:
              inset 0 0 10px rgba(255,235,142,.20) !important;
          }


          /* =========================================
             IPAD LANDSCAPE — KEEP TWO CARDS, MAKE THEM WIDER
             Slightly expand the grid horizontally instead of
             switching to one card per row.
             ========================================= */

          /* =========================================
             DESKTOP / LAPTOP — slightly smaller cards
             Keep 2-3 columns, but cap each card width so
             they don't feel oversized on wide screens.
             ========================================= */
          @media (min-width: 1181px) {
            .trainee-watchlist-grid {
              grid-template-columns:
                repeat(3, minmax(260px, 320px)) !important;
              justify-content: start !important;
              gap: 14px !important;
            }

            .trainee-watch-card {
              width: 100% !important;
              max-width: 320px !important;
              min-height: 200px !important;
              padding: 16px !important;
            }

            .trainee-watch-banner {
              margin: -16px -16px 13px !important;
              padding: 14px 16px 13px !important;
            }

            .trainee-watch-symbol {
              font-size: 24px !important;
            }

            .trainee-watch-company {
              font-size: 13px !important;
            }

            .trainee-watch-status {
              font-size: 13px !important;
              padding: 7px 10px !important;
            }

            .trainee-watch-status.ready {
              font-size: 14px !important;
              padding: 7px 11px !important;
            }

            .trainee-watch-level {
              padding: 10px 11px !important;
            }

            .trainee-watch-note {
              font-size: 14px !important;
              line-height: 1.75 !important;
            }

            .trainee-watch-footer {
              font-size: 11px !important;
            }
          }

          @media (min-width: 761px) and (max-width: 1180px) {
            .trainee-watchlist-page {
              padding: 12px 4px !important;
              width: calc(100% + 8px) !important;
              margin-inline: -4px !important;
              box-sizing: border-box !important;
            }

            .trainee-watchlist-grid {
              grid-template-columns: repeat(2, minmax(0, 330px)) !important;
              justify-content: start !important;
              gap: 10px !important;
              transform: translateX(-42px) !important;
              width: 100% !important;
              margin: 0 !important;
            }

            .trainee-watch-card {
              width: 100% !important;
              max-width: 330px !important;
              min-width: 0 !important;
              min-height: 0 !important;
              padding: 11px !important;
              box-sizing: border-box !important;
            }

            .trainee-watch-banner {
              margin: -11px -11px 10px !important;
              padding: 13px 12px 11px !important;
              border-radius: 16px 16px 0 0 !important;
              overflow: hidden !important;
            }

            .trainee-watch-top {
              display: flex !important;
              flex-direction: row !important;
              align-items: center !important;
              justify-content: space-between !important;
              gap: 6px !important;
              margin-bottom: 0 !important;
              min-width: 0 !important;
            }

            .trainee-watch-top > div:first-child {
              flex: 1 1 auto !important;
              min-width: 0 !important;
            }

            .trainee-watch-actions {
              display: flex !important;
              flex-direction: row !important;
              align-items: center !important;
              justify-content: flex-end !important;
              gap: 5px !important;
              flex: 0 0 auto !important;
              min-width: 0 !important;
              max-width: 68% !important;
            }

            .trainee-favorite-button {
              width: 32px !important;
              height: 32px !important;
              min-width: 32px !important;
              flex: 0 0 32px !important;
            }

            .trainee-watch-status,
            .trainee-watch-status.ready {
              position: static !important;
              inset: auto !important;
              transform: none !important;
              margin: 0 !important;
              min-width: 0 !important;
              max-width: 100% !important;
              white-space: nowrap !important;
              font-size: 12px !important;
              line-height: 1.25 !important;
              padding: 6px 6px !important;
              min-height: 32px !important;
              box-sizing: border-box !important;
            }

            .trainee-watch-symbol {
              font-size: 21px !important;
              line-height: 1.1 !important;
              white-space: nowrap !important;
            }

            .trainee-watch-company {
              margin-top: 5px !important;
              font-size: 11px !important;
              line-height: 1.35 !important;
              white-space: nowrap !important;
              overflow: hidden !important;
              text-overflow: ellipsis !important;
            }

            .trainee-watch-level {
              padding: 8px 9px !important;
              gap: 6px !important;
            }

            .trainee-watch-note {
              font-size: 13px !important;
              line-height: 1.65 !important;
            }

            .trainee-watch-footer {
              font-size: 10px !important;
              line-height: 1.55 !important;
              overflow: hidden !important;
            }

            .trainee-watch-updated {
              display: flex !important;
              align-items: flex-start !important;
              gap: 6px !important;
              min-width: 0 !important;
              max-width: 100% !important;
            }

            .trainee-watch-updated > span:last-child {
              flex: 1 1 auto !important;
              min-width: 0 !important;
              max-width: 100% !important;
              white-space: normal !important;
              overflow-wrap: anywhere !important;
            }
          }


          /* =========================================
             DARK THEME RESTORE
             Colored pastel banners belong to LIGHT theme only.
             In dark mode, restore the original black/gold card look.
             ========================================= */
          .gt-shell.gt-theme-dark
          .trainee-watchlist-page
          .trainee-watch-banner {
            margin: 0 0 14px !important;
            padding: 0 !important;
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            border: 0 !important;
            box-shadow: none !important;
          }

          .gt-shell.gt-theme-dark
          .trainee-watchlist-page
          .trainee-watch-top {
            margin-bottom: 14px !important;
          }

          .gt-shell.gt-theme-dark
          .trainee-watchlist-page
          .trainee-watch-symbol {
            color: #f4d35e !important;
          }

          .gt-shell.gt-theme-dark
          .trainee-watchlist-page
          .trainee-watch-company {
            color: #d7d9de !important;
          }

          .gt-shell.gt-theme-dark
          .trainee-watchlist-page
          .trainee-watch-status.ready {
            color: #69e58c !important;
            background: rgba(105,229,140,.07) !important;
            border-color: rgba(105,229,140,.25) !important;
            box-shadow: none !important;
          }

          .gt-shell.gt-theme-dark
          .trainee-watchlist-page
          .trainee-favorite-button {
            border-color: rgba(216,170,25,.28) !important;
            background: rgba(216,170,25,.055) !important;
            color: #8f939c !important;
            box-shadow: none !important;
          }

          .gt-shell.gt-theme-dark
          .trainee-watchlist-page
          .trainee-favorite-button:hover,
          .gt-shell.gt-theme-dark
          .trainee-watchlist-page
          .trainee-favorite-button.active {
            color: #f4d35e !important;
            border-color: rgba(244,211,94,.56) !important;
            background: rgba(216,170,25,.13) !important;
            box-shadow: 0 0 16px rgba(216,170,25,.12) !important;
          }

          @media (max-width: 1150px) {
            .trainee-watchlist-grid {
              grid-template-columns: repeat(2,minmax(0,1fr));
            }
          }

          @media (max-width: 760px) {
            .trainee-watchlist-page {
              padding: 14px;
            }

            .trainee-watchlist-grid {
              grid-template-columns: 1fr;
            }

            .trainee-watch-card {
              min-height: 0;
            }
          }

          @media (max-width: 460px) {
            .trainee-watch-top {
              flex-direction: column;
              align-items: stretch;
            }

            .trainee-watch-status {
              align-self: flex-start;
            }
          }
        `}</style>

        <div className="trainee-watchlist-hero">
          <h2>◉ قائمة المراقبة</h2>
          <p>
            شركات من اختيار التداول الذهبي نتابعها قبل الدخول.
          </p>
        </div>

        {items.length === 0 ? (
          <div className="trainee-watch-empty">
            لا توجد شركات ظاهرة في قائمة المراقبة حاليًا.
          </div>
        ) : (
          <div className="trainee-watchlist-grid">
            {items.map((item, index) => (
              <article
                key={item.id}
                className={`trainee-watch-card ${watchToneClass(index)}`}
              >
                <div className="trainee-watch-banner">
                  <div className="trainee-watch-top">
                    <div>
                    <div className="trainee-watch-symbol">
                      {item.symbol}
                    </div>

                    <div className="trainee-watch-company">
                      {item.company_name || ""}
                    </div>
                    <span
                      className={`trainee-watch-kind ${
                        item.asset_type === "stock"
                          ? "stock"
                          : "option"
                      }`}
                    >
                      {item.asset_type === "stock"
                        ? "📈 أسهم"
                        : "📜 أوبشن"}
                    </span>
                  </div>

                  <div className="trainee-watch-actions">
                    <form
                      action={toggleFavorite}
                      className="trainee-favorite-form"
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
                          favoriteIds.has(
                            String(item.id)
                          )
                            ? "remove"
                            : "add"
                        }
                      />
                      <button
                        type="submit"
                        className={`trainee-favorite-button ${
                          favoriteIds.has(
                            String(item.id)
                          )
                            ? "active"
                            : ""
                        }`}
                        title={
                          favoriteIds.has(
                            String(item.id)
                          )
                            ? "إزالة من المفضلة"
                            : "إضافة إلى المفضلة"
                        }
                        aria-label={
                          favoriteIds.has(
                            String(item.id)
                          )
                            ? "إزالة من المفضلة"
                            : "إضافة إلى المفضلة"
                        }
                      >
                        {favoriteIds.has(
                          String(item.id)
                        )
                          ? "★"
                          : "☆"}
                      </button>
                    </form>

                    <span
                      className={`trainee-watch-status ${statusClass(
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
                </div>

                {item.important_level ? (
                  <div className="trainee-watch-level">
                    <span>المستوى المهم</span>
                    <strong>
                      {item.important_level}
                    </strong>
                  </div>
                ) : null}

                <div className="trainee-watch-note">
                  {item.note ||
                    "تحت المراقبة حاليًا."}
                </div>

                <div className="trainee-watch-footer">
                  <div className="trainee-watch-updated">
                    <span aria-hidden="true">🕒</span>
                    <span>
                      <strong>آخر تحديث للحالة:</strong>{" "}
                      {formatStatusUpdatedAt(
                        item.status_updated_at
                      )}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
