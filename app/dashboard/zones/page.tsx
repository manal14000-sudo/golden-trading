import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

type Zone = {
  id: string;
  symbol: string;
  company_name: string | null;
  zone_type: "support" | "resistance";
  option_bias: "call" | "put" | null;
  price_from: number | null;
  price_to: number | null;
  timeframe: string | null;
  importance: "low" | "medium" | "high";
  status: "active" | "inactive";
  is_visible: boolean;
  entry_signal_status:
    | "waiting"
    | "ready"
    | "entered"
    | "blocked"
    | "archived";
  entry_signal_note: string | null;
  entry_signal_updated_at: string | null;
  notes: string | null;
  chart_image_path: string | null;
  created_at: string | null;
};

function timeframeLabel(value: string | null) {
  switch (value) {
    case "1m":
      return "1 دقيقة";
    case "5m":
      return "5 دقائق";
    case "15m":
      return "15 دقيقة";
    case "30m":
      return "30 دقيقة";
    case "1h":
      return "ساعة";
    case "4h":
      return "4 ساعات";
    case "weekly":
      return "أسبوعي";
    case "monthly":
      return "شهري";
    default:
      return "يومي";
  }
}

function importanceLabel(value: string | null) {
  switch (value) {
    case "high":
      return "عالية";
    case "low":
      return "منخفضة";
    default:
      return "متوسطة";
  }
}

function entrySignalLabel(value: string | null) {
  switch (value) {
    case "ready":
      return "صالحة للدخول";
    case "entered":
      return "تم الدخول";
    case "blocked":
      return "ممنوع الدخول";
    case "archived":
      return "منتهية / مؤرشفة";
    default:
      return "انتظار / مراقبة";
  }
}

function optionBiasLabel(value: string | null) {
  switch (value) {
    case "call":
      return "CALL";
    case "put":
      return "PUT";
    default:
      return "غير محدد";
  }
}

function priceText(
  from: number | null,
  to: number | null
) {
  if (from === null || from === undefined) {
    return "—";
  }

  if (
    to === null ||
    to === undefined ||
    Number(to) === Number(from)
  ) {
    return String(from);
  }

  return `${from} - ${to}`;
}

function formatDateTime(value: string | null) {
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
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }
  ).format(date);
}

export default async function TraineeZonesPage() {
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
    .select(
      "full_name, role, subscription_status, membership_status"
    )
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
    data: zonesData,
    error: zonesError,
  } = await supabase
    .from("market_zones")
    .select(`
      id,
      symbol,
      company_name,
      zone_type,
      option_bias,
      price_from,
      price_to,
      timeframe,
      importance,
      status,
      is_visible,
      entry_signal_status,
      entry_signal_note,
      entry_signal_updated_at,
      notes,
      chart_image_path,
      created_at
    `)
    .eq("status", "active")
    .eq("is_visible", true)
    .order("created_at", {
      ascending: false,
    });

  if (zonesError) {
    throw new Error(
      "تعذر قراءة مناطق الدعم والمقاومة: " +
        zonesError.message
    );
  }

  const zones =
    (zonesData || []) as Zone[];

  const chartPaths = Array.from(
    new Set(
      zones
        .map(
          (zone) =>
            zone.chart_image_path
        )
        .filter(
          (path): path is string =>
            Boolean(path)
        )
    )
  );

  const signedUrlMap =
    new Map<string, string>();

  if (chartPaths.length > 0) {
    const {
      data: signedData,
      error: signedError,
    } = await supabase.storage
      .from("trade-charts")
      .createSignedUrls(
        chartPaths,
        60 * 60
      );

    if (!signedError && signedData) {
      signedData.forEach(
        (item, index) => {
          const path =
            chartPaths[index];

          if (
            path &&
            item?.signedUrl
          ) {
            signedUrlMap.set(
              path,
              item.signedUrl
            );
          }
        }
      );
    }
  }

  const {
    data: favoriteRows,
    error: favoritesError,
  } = await supabase
    .from("favorites")
    .select("item_id")
    .eq("user_id", user.id)
    .eq("item_type", "zone");

  if (favoritesError) {
    throw new Error(
      "تعذر قراءة المفضلة: " +
        favoritesError.message
    );
  }

  const favoriteZoneIds = new Set(
    (favoriteRows || []).map(
      (row) => String(row.item_id)
    )
  );

  async function toggleZoneFavorite(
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
      .select(
        "role, membership_status, subscription_status"
      )
      .eq("id", actionUser.id)
      .maybeSingle();

    if (
      actionProfileError ||
      !actionProfile ||
      actionProfile.role !== "trainee" ||
      actionProfile.membership_status !== "approved" ||
      actionProfile.subscription_status !== "active"
    ) {
      throw new Error(
        "ليس لديك صلاحية تعديل المفضلة."
      );
    }

    const zoneId = String(
      formData.get("zone_id") || ""
    ).trim();

    const favoriteAction = String(
      formData.get("favorite_action") || ""
    ).trim();

    if (!zoneId) {
      throw new Error(
        "معرّف المنطقة غير موجود."
      );
    }

    if (favoriteAction === "remove") {
      const { error } =
        await actionSupabase
          .from("favorites")
          .delete()
          .eq("user_id", actionUser.id)
          .eq("item_type", "zone")
          .eq("item_id", zoneId);

      if (error) {
        throw new Error(
          "تعذر حذف المنطقة من المفضلة: " +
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
              item_type: "zone",
              item_id: zoneId,
            },
            {
              onConflict:
                "user_id,item_type,item_id",
              ignoreDuplicates: true,
            }
          );

      if (error) {
        throw new Error(
          "تعذر إضافة المنطقة إلى المفضلة: " +
            error.message
        );
      }
    }

    revalidatePath(
      "/dashboard/zones"
    );
    revalidatePath(
      "/dashboard/favorites"
    );
    revalidatePath("/dashboard");
  }

  const supportCount =
    zones.filter(
      (zone) =>
        zone.zone_type === "support"
    ).length;

  const resistanceCount =
    zones.filter(
      (zone) =>
        zone.zone_type === "resistance"
    ).length;

  const readyCount =
    zones.filter(
      (zone) =>
        zone.entry_signal_status === "ready"
    ).length;

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "عضو"
      }
      role="trainee"
    >
      <section className="trainee-zones-page">
        <style>{`
          .trainee-zones-page {
            width: 100%;
            box-sizing: border-box;
            padding: 24px;
          }

          .zones-hero {
            position: relative;
            overflow: hidden;
            padding: 25px;
            margin-bottom: 18px;
            border-radius: 19px;
            border: 1px solid rgba(216,170,25,.28);
            background:
              radial-gradient(
                circle at 84% 0%,
                rgba(216,170,25,.15),
                transparent 34%
              ),
              linear-gradient(
                180deg,
                #17191e,
                #0e1014
              );
          }

          .zones-hero::after {
            content: "📍";
            position: absolute;
            left: 24px;
            top: 5px;
            font-size: 80px;
            opacity: .05;
            pointer-events: none;
          }

          .zones-hero h1 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(30px,4vw,42px);
            font-weight: 1000;
          }

          .zones-hero p {
            max-width: 780px;
            margin: 9px 0 0;
            color: #c4c7cd;
            font-size: 15px;
            line-height: 1.9;
          }

          .zones-kpis {
            display: grid;
            grid-template-columns:
              repeat(4, minmax(0,1fr));
            gap: 11px;
            margin-bottom: 18px;
          }

          .zone-kpi {
            padding: 15px 17px;
            border-radius: 14px;
            border: 1px solid rgba(255,255,255,.075);
            background:
              linear-gradient(
                180deg,
                rgba(22,24,29,.98),
                rgba(14,16,20,.98)
              );
          }

          .zone-kpi span {
            display: block;
            margin-bottom: 7px;
            color: #9fa4ad;
            font-size: 12px;
            font-weight: 800;
          }

          .zone-kpi strong {
            display: block;
            font-size: 25px;
            font-weight: 1000;
          }

          .zone-kpi.total strong {
            color: #f4d35e;
          }

          .zone-kpi.support strong {
            color: #69e58c;
          }

          .zone-kpi.resistance strong {
            color: #ff8a8a;
          }

          .zone-kpi.ready strong {
            color: #78b7ff;
          }

          .zones-grid {
            display: grid;
            grid-template-columns:
              repeat(3, minmax(0,1fr));
            gap: 14px;
          }

          .zone-card {
            overflow: hidden;
            border-radius: 17px;
            background:
              linear-gradient(
                180deg,
                rgba(20,22,26,.99),
                rgba(10,12,16,.99)
              );
            box-shadow:
              0 12px 28px
              rgba(0,0,0,.18);
            transition:
              transform .16s ease,
              box-shadow .18s ease;
          }

          .zone-card.support {
            border: 1px solid rgba(105,229,140,.34);
          }

          .zone-card.resistance {
            border: 1px solid rgba(255,138,138,.36);
          }

          .zone-card:hover {
            transform: translateY(-2px);
            box-shadow:
              0 17px 36px
              rgba(0,0,0,.26);
          }

          .zone-head {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 10px;
            padding: 15px;
            border-bottom: 1px solid rgba(255,255,255,.06);
          }

          .zone-symbol {
            color: #fff;
            font-size: 25px;
            font-weight: 1000;
            direction: ltr;
          }

          .zone-company {
            margin-top: 3px;
            color: #bfc3cb;
            font-size: 12px;
            font-weight: 800;
          }

          .zone-head-actions {
            display: flex;
            align-items: center;
            gap: 8px;
            flex: 0 0 auto;
          }

          .zone-favorite-form {
            margin: 0;
          }

          .zone-favorite-button {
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

          .zone-favorite-button:hover {
            transform: translateY(-1px);
            color: #f4d35e;
            border-color: rgba(244,211,94,.62);
            background: rgba(216,170,25,.12);
          }

          .zone-favorite-button:active {
            transform: scale(.95);
          }

          .zone-favorite-button.active {
            color: #f4d35e;
            border-color: rgba(244,211,94,.56);
            background: rgba(216,170,25,.13);
            box-shadow: 0 0 16px rgba(216,170,25,.12);
          }

          .zone-type {
            flex: 0 0 auto;
            padding: 6px 9px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 1000;
          }

          .zone-type.support {
            color: #a8ffd0;
            border: 1px solid rgba(86,229,151,.38);
            background: rgba(42,175,100,.10);
          }

          .zone-type.resistance {
            color: #ffc0c5;
            border: 1px solid rgba(255,112,126,.38);
            background: rgba(205,67,80,.10);
          }

          .zone-banner {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 9px;
            margin: 12px 12px 0;
            padding: 12px 13px;
            border-radius: 12px;
          }

          .zone-banner.support {
            color: #b7ffd0;
            border: 1px solid rgba(105,229,140,.44);
            background:
              linear-gradient(
                135deg,
                rgba(24,116,60,.70),
                rgba(34,92,54,.40)
              );
          }

          .zone-banner.resistance {
            color: #ffd0d0;
            border: 1px solid rgba(255,138,138,.48);
            background:
              linear-gradient(
                135deg,
                rgba(132,36,43,.74),
                rgba(86,28,33,.45)
              );
          }

          .zone-banner strong {
            font-size: 17px;
            font-weight: 1000;
          }

          .bias {
            min-width: 70px;
            padding: 6px 9px;
            border-radius: 999px;
            text-align: center;
            font-size: 11px;
            font-weight: 1000;
          }

          .bias.call {
            color: #a8ffd0;
            border: 1px solid rgba(86,229,151,.42);
            background: rgba(42,175,100,.13);
          }

          .bias.put {
            color: #ffc0c5;
            border: 1px solid rgba(255,112,126,.42);
            background: rgba(205,67,80,.13);
          }

          .bias.unset {
            color: #c8ccd3;
            border: 1px solid rgba(170,174,181,.22);
            background: rgba(170,174,181,.08);
          }

          .signal-panel {
            margin-top: 12px;
            padding: 12px 14px;
            border-top: 1px solid rgba(255,255,255,.055);
            border-bottom: 1px solid rgba(255,255,255,.055);
            background: rgba(255,255,255,.012);
          }

          .signal-status {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            font-size: 14px;
            font-weight: 1000;
          }

          .signal-status::before {
            content: "";
            width: 9px;
            height: 9px;
            border-radius: 50%;
            box-shadow: 0 0 10px currentColor;
          }

          .signal-status.waiting {
            color: #f4d35e;
          }

          .signal-status.ready {
            color: #69e58c;
          }

          .signal-status.entered {
            color: #78b7ff;
          }

          .signal-status.blocked {
            color: #ff6f6f;
          }

          .signal-status.archived {
            color: #aeb1b8;
          }

          .signal-note {
            margin: 8px 0 0;
            color: #fff;
            font-size: 14px;
            line-height: 1.65;
            font-weight: 900;
          }

          .zone-body {
            padding: 13px;
          }

          .zone-summary {
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0,1fr));
            gap: 8px;
          }

          .summary-box {
            padding: 9px;
            border-radius: 10px;
            border: 1px solid rgba(216,170,25,.14);
            background: rgba(216,170,25,.025);
          }

          .summary-box span {
            display: block;
            margin-bottom: 3px;
            color: #bfc3ca;
            font-size: 11px;
            font-weight: 800;
          }

          .summary-box strong {
            color: #fff;
            font-size: 15px;
            font-weight: 1000;
          }

          .zone-notes {
            margin: 10px 0 0;
            padding: 10px 11px;
            border-radius: 10px;
            color: #fff;
            background: rgba(255,255,255,.025);
            border: 1px solid rgba(255,255,255,.055);
            font-size: 14px;
            line-height: 1.7;
            font-weight: 800;
            white-space: pre-wrap;
          }

          .zone-image-wrap {
            margin-top: 11px;
            min-height: 150px;
            max-height: 280px;
            overflow: hidden;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 12px;
            border: 1px solid rgba(216,170,25,.18);
            background: #080a0e;
          }

          .zone-image {
            width: 100%;
            height: auto;
            max-height: 280px;
            object-fit: contain;
            display: block;
          }

          .zone-no-image {
            padding: 28px 18px;
            color: #777c85;
            text-align: center;
            font-size: 12px;
          }

          .zone-meta {
            margin-top: 10px;
            color: #858a94;
            font-size: 10px;
            line-height: 1.6;
          }

          .empty-zones {
            grid-column: 1 / -1;
            padding: 58px 20px;
            text-align: center;
            border-radius: 17px;
            border: 1px dashed rgba(216,170,25,.27);
            color: #9ea3ac;
            background: rgba(255,255,255,.015);
          }

          .empty-zones strong {
            display: block;
            margin-bottom: 7px;
            color: #f4d35e;
            font-size: 20px;
          }


          /* =========================================
             LIGHT THEME — ZONES
             Colors only. Typography and sizing stay unchanged.
             Support stays GREEN / Resistance stays RED.
             ========================================= */

          .gt-shell.gt-theme-light .trainee-zones-page {
            color: #17343a;
          }

          .gt-shell.gt-theme-light .zones-hero {
            border-color: rgba(79,191,195,.30) !important;
            background:
              radial-gradient(
                circle at 84% 0%,
                rgba(79,191,195,.18),
                transparent 34%
              ),
              linear-gradient(
                135deg,
                #eef8f8,
                #f7fbfb 54%,
                #f2f4dd
              ) !important;
            box-shadow:
              0 12px 28px rgba(47,127,134,.08) !important;
          }

          .gt-shell.gt-theme-light .zones-hero h1 {
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .zones-hero p {
            color: #385b60 !important;
          }

          /* KPI cards */
          .gt-shell.gt-theme-light .zone-kpi {
            border-color: rgba(79,191,195,.22) !important;
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #f5f9f9
              ) !important;
            box-shadow:
              0 8px 20px rgba(47,127,134,.06) !important;
          }

          .gt-shell.gt-theme-light .zone-kpi span {
            color: #526d72 !important;
          }

          .gt-shell.gt-theme-light .zone-kpi {
            text-align: center !important;
          }

          .gt-shell.gt-theme-light .zone-kpi span,
          .gt-shell.gt-theme-light .zone-kpi strong {
            text-align: center !important;
          }

          /* Top four KPI boxes use decorative pastel colors only.
             They are intentionally NOT tied to support/resistance semantics. */
          .gt-shell.gt-theme-light .zone-kpi.total {
            background:
              linear-gradient(
                180deg,
                #d8eff1,
                #bfe1e4
              ) !important;
            border-color: rgba(47,127,134,.30) !important;
          }

          .gt-shell.gt-theme-light .zone-kpi.total strong {
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .zone-kpi.support {
            background:
              linear-gradient(
                180deg,
                #dce8f5,
                #bfd4eb
              ) !important;
            border-color: rgba(91,143,198,.30) !important;
          }

          .gt-shell.gt-theme-light .zone-kpi.support strong {
            color: #426f9f !important;
          }

          .gt-shell.gt-theme-light .zone-kpi.resistance {
            background:
              linear-gradient(
                180deg,
                #f2ecc8,
                #e4d997
              ) !important;
            border-color: rgba(169,173,67,.32) !important;
          }

          .gt-shell.gt-theme-light .zone-kpi.resistance strong {
            color: #7f7621 !important;
          }

          .gt-shell.gt-theme-light .zone-kpi.ready {
            background:
              linear-gradient(
                180deg,
                #e7def3,
                #cec0e4
              ) !important;
            border-color: rgba(138,115,184,.30) !important;
          }

          .gt-shell.gt-theme-light .zone-kpi.ready strong {
            color: #725b9c !important;
          }

          /* Main cards */
          .gt-shell.gt-theme-light .zone-card {
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #f7faf9
              ) !important;
            box-shadow:
              0 12px 28px rgba(47,127,134,.08) !important;
          }

          .gt-shell.gt-theme-light .zone-card.support {
            border-color: rgba(72,157,104,.52) !important;
          }

          .gt-shell.gt-theme-light .zone-card.resistance {
            border-color: rgba(190,78,91,.50) !important;
          }

          .gt-shell.gt-theme-light .zone-card:hover {
            box-shadow:
              0 16px 34px rgba(47,127,134,.12) !important;
          }

          /* Card header: cool pastel banner, while type color remains semantic */
          .gt-shell.gt-theme-light .zone-card.support .zone-head {
            background:
              linear-gradient(
                135deg,
                #bce0c9,
                #91cba7
              ) !important;
            border-bottom-color: rgba(72,157,104,.34) !important;
          }

          .gt-shell.gt-theme-light .zone-card.resistance .zone-head {
            background:
              linear-gradient(
                135deg,
                #e9b7c0,
                #d98d9a
              ) !important;
            border-bottom-color: rgba(190,78,91,.34) !important;
          }

          .gt-shell.gt-theme-light .zone-head,
          .gt-shell.gt-theme-light .zone-head > div,
          .gt-shell.gt-theme-light .zone-symbol,
          .gt-shell.gt-theme-light .zone-company,
          .gt-shell.gt-theme-light .zone-head-actions,
          .gt-shell.gt-theme-light .zone-favorite-form {
            box-shadow: none !important;
          }

          .gt-shell.gt-theme-light .zone-symbol,
          .gt-shell.gt-theme-light .zone-company {
            background: transparent !important;
            background-color: transparent !important;
            background-image: none !important;
            border: 0 !important;
            border-radius: 0 !important;
            outline: 0 !important;
            padding: 0 !important;
          }

          .gt-shell.gt-theme-light .zone-symbol {
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light .zone-company {
            color: #294b50 !important;
          }

          /* Favorite: gold, no white square */
          .gt-shell.gt-theme-light .zone-favorite-button,
          .gt-shell.gt-theme-light .zone-favorite-button:hover,
          .gt-shell.gt-theme-light .zone-favorite-button.active {
            background:
              linear-gradient(
                180deg,
                rgba(244,211,94,.42),
                rgba(205,159,35,.28)
              ) !important;
            border-color: rgba(163,120,8,.66) !important;
            color: #6a5000 !important;
            box-shadow:
              inset 0 0 10px rgba(255,235,142,.20) !important;
          }

          /* Support / Resistance pills — semantic colors preserved */
          .gt-shell.gt-theme-light .zone-type.support {
            color: #1f633f !important;
            border-color: #78b58e !important;
            background: #dcefe4 !important;
          }

          .gt-shell.gt-theme-light .zone-type.resistance {
            color: #913743 !important;
            border-color: #d8949e !important;
            background: #f4dfe3 !important;
          }

          /* Main zone banner: KEEP GREEN for support / RED for resistance */
          .gt-shell.gt-theme-light .zone-banner.support {
            color: #174f35 !important;
            border-color: rgba(72,157,104,.52) !important;
            background:
              linear-gradient(
                135deg,
                #b8dfc6,
                #88c69f
              ) !important;
          }

          .gt-shell.gt-theme-light .zone-banner.resistance {
            color: #7e2f3a !important;
            border-color: rgba(190,78,91,.50) !important;
            background:
              linear-gradient(
                135deg,
                #efc4ca,
                #df98a3
              ) !important;
          }

          .gt-shell.gt-theme-light .bias.call {
            color: #1f633f !important;
            border-color: #78b58e !important;
            background: #dcefe4 !important;
          }

          .gt-shell.gt-theme-light .bias.put {
            color: #913743 !important;
            border-color: #d8949e !important;
            background: #f4dfe3 !important;
          }

          .gt-shell.gt-theme-light .bias.unset {
            color: #53656a !important;
            border-color: #b8c6c9 !important;
            background: #e8eef0 !important;
          }

          /* Signal panel */
          .gt-shell.gt-theme-light .signal-panel {
            border-top-color: rgba(79,191,195,.18) !important;
            border-bottom-color: rgba(79,191,195,.18) !important;
            background: #f5f9f9 !important;
          }

          .gt-shell.gt-theme-light .signal-status {
            padding: 7px 11px !important;
            border-radius: 999px !important;
            border: 1px solid transparent !important;
            box-shadow: 0 4px 10px rgba(34,65,70,.08) !important;
          }

          .gt-shell.gt-theme-light .signal-status.waiting {
            color: #5f4a08 !important;
            background: #eee7b7 !important;
            border-color: #c9b95e !important;
          }

          .gt-shell.gt-theme-light .signal-status.ready {
            color: #1f633f !important;
            background: #dcefe4 !important;
            border-color: #82bd98 !important;
          }

          .gt-shell.gt-theme-light .signal-status.entered {
            color: #315f91 !important;
            background: #dce9f6 !important;
            border-color: #8fb3d6 !important;
          }

          .gt-shell.gt-theme-light .signal-status.blocked {
            color: #913743 !important;
            background: #f4dfe3 !important;
            border-color: #d8949e !important;
          }

          .gt-shell.gt-theme-light .signal-status.archived {
            color: #556167 !important;
            background: #e5eaec !important;
            border-color: #b6c0c4 !important;
          }

          .gt-shell.gt-theme-light .signal-note {
            color: #294b50 !important;
          }

          /* Summary boxes */
          .gt-shell.gt-theme-light .summary-box {
            border-color: rgba(79,191,195,.22) !important;
            background: #eef6f6 !important;
          }

          .gt-shell.gt-theme-light .summary-box span {
            color: #526d72 !important;
          }

          .gt-shell.gt-theme-light .summary-box strong {
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light .zone-notes {
            color: #294b50 !important;
            background: #f5f8f8 !important;
            border-color: rgba(79,191,195,.18) !important;
          }

          .gt-shell.gt-theme-light .zone-image-wrap {
            border-color: rgba(79,191,195,.22) !important;
            background: #eef3f4 !important;
          }

          .gt-shell.gt-theme-light .zone-no-image {
            color: #64777c !important;
          }

          .gt-shell.gt-theme-light .zone-meta {
            color: #61767a !important;
          }

          .gt-shell.gt-theme-light .empty-zones {
            border-color: rgba(79,191,195,.30) !important;
            color: #5a7176 !important;
            background: #f5f9f9 !important;
          }

          .gt-shell.gt-theme-light .empty-zones strong {
            color: #2f7f86 !important;
          }

          @media (max-width: 1200px) {
            .zones-grid {
              grid-template-columns:
                repeat(2, minmax(0,1fr));
            }
          }

          @media (max-width: 800px) {
            .zones-kpis {
              grid-template-columns:
                repeat(2, minmax(0,1fr));
            }

            .zones-grid {
              grid-template-columns: 1fr;
            }
          }

          @media (max-width: 520px) {
            .trainee-zones-page {
              padding: 13px;
            }

            .zones-hero {
              padding: 20px 17px;
            }

            .zones-kpis {
              grid-template-columns: 1fr;
            }

            .zone-summary {
              grid-template-columns: 1fr;
            }
          }
        `}</style>

        <div className="zones-hero">
          <h1>
            📍 مناطق الدعم والمقاومة
          </h1>

          <p>
            المناطق الفنية الظاهرة والنشطة
            للمتابعة، مع حالة الدخول والفريم
            والأهمية وصورة الشارت.
          </p>
        </div>

        <div className="zones-kpis">
          <div className="zone-kpi total">
            <span>إجمالي المناطق</span>
            <strong>{zones.length}</strong>
          </div>

          <div className="zone-kpi support">
            <span>مناطق الدعم</span>
            <strong>{supportCount}</strong>
          </div>

          <div className="zone-kpi resistance">
            <span>مناطق المقاومة</span>
            <strong>{resistanceCount}</strong>
          </div>

          <div className="zone-kpi ready">
            <span>صالحة للدخول</span>
            <strong>{readyCount}</strong>
          </div>
        </div>

        <div className="zones-grid">
          {zones.length === 0 ? (
            <div className="empty-zones">
              <strong>
                لا توجد مناطق ظاهرة حاليًا
              </strong>
              عند إضافة أو تفعيل منطقة من لوحة
              المدربة ستظهر هنا مباشرة.
            </div>
          ) : (
            zones.map((zone) => {
              const imageUrl =
                zone.chart_image_path
                  ? signedUrlMap.get(
                      zone.chart_image_path
                    )
                  : undefined;

              const biasClass =
                zone.option_bias === "call"
                  ? "call"
                  : zone.option_bias === "put"
                    ? "put"
                    : "unset";

              return (
                <article
                  key={zone.id}
                  className={`zone-card ${zone.zone_type}`}
                >
                  <div className="zone-head">
                    <div>
                      <div className="zone-symbol">
                        {zone.symbol}
                      </div>

                      {zone.company_name ? (
                        <div className="zone-company">
                          {zone.company_name}
                        </div>
                      ) : null}
                    </div>

                    <div className="zone-head-actions">
                      <form
                        action={toggleZoneFavorite}
                        className="zone-favorite-form"
                      >
                        <input
                          type="hidden"
                          name="zone_id"
                          value={zone.id}
                        />
                        <input
                          type="hidden"
                          name="favorite_action"
                          value={
                            favoriteZoneIds.has(
                              String(zone.id)
                            )
                              ? "remove"
                              : "add"
                          }
                        />
                        <button
                          type="submit"
                          className={`zone-favorite-button ${
                            favoriteZoneIds.has(
                              String(zone.id)
                            )
                              ? "active"
                              : ""
                          }`}
                          title={
                            favoriteZoneIds.has(
                              String(zone.id)
                            )
                              ? "إزالة من المفضلة"
                              : "إضافة إلى المفضلة"
                          }
                          aria-label={
                            favoriteZoneIds.has(
                              String(zone.id)
                            )
                              ? "إزالة من المفضلة"
                              : "إضافة إلى المفضلة"
                          }
                        >
                          {favoriteZoneIds.has(
                            String(zone.id)
                          )
                            ? "★"
                            : "☆"}
                        </button>
                      </form>

                      <span
                        className={`zone-type ${zone.zone_type}`}
                      >
                        {zone.zone_type === "support"
                          ? "🟢 دعم"
                          : "🔴 مقاومة"}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`zone-banner ${zone.zone_type}`}
                  >
                    <strong>
                      {zone.zone_type === "support"
                        ? "🟢 منطقة دعم"
                        : "🔴 منطقة مقاومة"}
                    </strong>

                    <span
                      className={`bias ${biasClass}`}
                    >
                      {optionBiasLabel(
                        zone.option_bias
                      )}
                    </span>
                  </div>

                  <div className="signal-panel">
                    <div
                      className={`signal-status ${zone.entry_signal_status || "waiting"}`}
                    >
                      {entrySignalLabel(
                        zone.entry_signal_status
                      )}
                    </div>

                    {zone.entry_signal_note ? (
                      <p className="signal-note">
                        📝 {zone.entry_signal_note}
                      </p>
                    ) : null}
                  </div>

                  <div className="zone-body">
                    <div className="zone-summary">
                      <div className="summary-box">
                        <span>
                          المنطقة السعرية
                        </span>
                        <strong>
                          {priceText(
                            zone.price_from,
                            zone.price_to
                          )}
                        </strong>
                      </div>

                      <div className="summary-box">
                        <span>الفريم</span>
                        <strong>
                          {timeframeLabel(
                            zone.timeframe
                          )}
                        </strong>
                      </div>

                      <div className="summary-box">
                        <span>الأهمية</span>
                        <strong>
                          {importanceLabel(
                            zone.importance
                          )}
                        </strong>
                      </div>

                      <div className="summary-box">
                        <span>
                          مناسب للعقد
                        </span>
                        <strong>
                          {optionBiasLabel(
                            zone.option_bias
                          )}
                        </strong>
                      </div>
                    </div>

                    {zone.notes ? (
                      <div className="zone-notes">
                        {zone.notes}
                      </div>
                    ) : null}

                    <div className="zone-image-wrap">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={`شارت ${zone.symbol}`}
                          className="zone-image"
                          loading="lazy"
                        />
                      ) : (
                        <div className="zone-no-image">
                          لا توجد صورة شارت
                          لهذه المنطقة.
                        </div>
                      )}
                    </div>

                    <div className="zone-meta">
                      طُرحت:{" "}
                      {formatDateTime(
                        zone.created_at
                      )}

                      {zone.entry_signal_updated_at
                        ? ` • آخر تحديث للحالة: ${formatDateTime(
                            zone.entry_signal_updated_at
                          )}`
                        : ""}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>
    </AppShell>
  );
}
