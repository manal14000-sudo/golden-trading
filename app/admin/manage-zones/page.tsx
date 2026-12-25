import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { AdminActionButton } from "@/components/admin-action-button";
import { TradeChartUpload } from "@/components/trade-chart-upload";
import { getArabicCompanyNameBySymbol } from "@/lib/company-names";
import {
  createZone,
  updateZone,
  updateZoneStatus,
  updateZoneEntrySignal,
  deleteZone,
} from "./actions";

type Zone = {
  id: string;
  symbol: string;
  company_name: string | null;
  zone_type: "support" | "resistance";
  option_bias: "call" | "put" | "both" | null;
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

function zoneTypeLabel(
  type: string | null
) {
  return type === "resistance"
    ? "مقاومة"
    : "دعم";
}

function optionBiasLabel(
  value: string | null
) {
  switch (value) {
    case "call":
      return "CALL";
    case "put":
      return "PUT";
    default:
      return "غير محدد";
  }
}

function optionBiasClass(
  value: string | null
) {
  switch (value) {
    case "call":
      return "call";
    case "put":
      return "put";
    default:
      return "unset";
  }
}

function timeframeLabel(
  timeframe: string | null
) {
  switch (timeframe) {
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

function importanceLabel(
  value: string | null
) {
  switch (value) {
    case "high":
      return "عالية";
    case "low":
      return "منخفضة";
    default:
      return "متوسطة";
  }
}

function entrySignalLabel(
  value: string | null
) {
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

function entrySignalClass(
  value: string | null
) {
  switch (value) {
    case "ready":
      return "ready";
    case "entered":
      return "entered";
    case "blocked":
      return "blocked";
    case "archived":
      return "archived";
    default:
      return "waiting";
  }
}

function formatDateTime(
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
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }
  ).format(date);
}

function relativeTime(
  value: string | null
) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const diffMs =
    Date.now() - date.getTime();

  const minutes =
    Math.max(
      0,
      Math.floor(
        diffMs / 60000
      )
    );

  if (minutes < 1) {
    return "الآن";
  }

  if (minutes < 60) {
    return `منذ ${minutes} دقيقة`;
  }

  const hours =
    Math.floor(
      minutes / 60
    );

  if (hours < 24) {
    return `منذ ${hours} ساعة`;
  }

  const days =
    Math.floor(
      hours / 24
    );

  if (days < 30) {
    return `منذ ${days} يوم`;
  }

  return `منذ ${Math.floor(
    days / 30
  )} شهر`;
}

function priceText(
  from: number | null,
  to: number | null
) {
  if (
    from === null ||
    from === undefined
  ) {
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

export default async function ManageZonesPage() {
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

  const [
    {
      data: zonesData,
      error: zonesError,
    },
    {
      data: favoriteRows,
      error: favoritesError,
    },
  ] = await Promise.all([
    supabase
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
      .order("created_at", {
        ascending: false,
      }),

    supabase
      .from("favorites")
      .select("item_id")
      .eq("user_id", user.id)
      .eq("item_type", "zone"),
  ]);

  if (zonesError) {
    throw new Error(
      "تعذر قراءة مناطق الدعم والمقاومة: " +
        zonesError.message
    );
  }

  if (favoritesError) {
    throw new Error(
      "تعذر قراءة المفضلة: " +
        favoritesError.message
    );
  }

  const zones =
    (zonesData || []) as Zone[];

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

    redirect("/admin/manage-zones");
  }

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

    if (
      !signedError &&
      signedData
    ) {
      signedData.forEach(
        (item, index) => {
          const originalPath =
            chartPaths[index];

          if (
            originalPath &&
            item?.signedUrl
          ) {
            signedUrlMap.set(
              originalPath,
              item.signedUrl
            );
          }
        }
      );
    }
  }

  const totalZones = zones.length;

  const supportZones =
    zones.filter(
      (zone) =>
        zone.zone_type === "support"
    ).length;

  const resistanceZones =
    zones.filter(
      (zone) =>
        zone.zone_type ===
        "resistance"
    ).length;

  const activeZones =
    zones.filter(
      (zone) =>
        zone.status === "active"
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
      <section className="zones-page">
        <style>{`
          .zones-page {
            width: 100%;
            box-sizing: border-box;
            padding: 26px;
          }

          .zones-hero {
            display: flex;
            align-items: flex-end;
            justify-content: space-between;
            gap: 16px;
            margin-bottom: 18px;
          }

          .zones-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(27px, 3vw, 38px);
          }

          .zones-hero p {
            margin: 8px 0 0;
            color: #aeb1b8;
            line-height: 1.8;
          }

          .zones-kpis {
            display: grid;
            grid-template-columns:
              repeat(4, minmax(0, 1fr));
            gap: 12px;
            margin-bottom: 18px;
          }

          .zone-kpi {
            padding: 16px;
            border-radius: 14px;
            border:
              1px solid rgba(216,170,25,.19);
            background:
              rgba(255,255,255,.02);
          }

          .zone-kpi span {
            display: block;
            color: #9ea2aa;
            font-size: 12px;
            margin-bottom: 7px;
          }

          .zone-kpi strong {
            font-size: 27px;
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

          .zone-kpi.active strong {
            color: #78b7ff;
          }

          .zone-card {
            border:
              1px solid rgba(216,170,25,.22);
            background:
              rgba(255,255,255,.018);
            border-radius: 16px;
            padding: 18px;
            margin-bottom: 18px;
          }

          .zone-card-title {
            margin: 0 0 14px;
            color: #f4d35e;
            font-size: 21px;
          }

          .zone-form-grid {
            display: grid;
            grid-template-columns:
              repeat(4, minmax(0, 1fr));
            gap: 12px;
          }

          .zone-form-grid label,
          .edit-zone-grid label {
            color: #d8d9dd;
            font-size: 13px;
            font-weight: 800;
          }

          .zone-form-grid label span,
          .edit-zone-grid label span {
            display: block;
            margin-bottom: 6px;
          }

          .zone-auto-name {
            display: flex;
            align-items: center;
            min-height: 40px;
            box-sizing: border-box;
            padding: 9px 12px;
            border-radius: 10px;
            border: 1px solid rgba(216,170,25,.24);
            background: rgba(216,170,25,.055);
            color: #f4d35e;
            font-size: 12px;
            font-weight: 900;
            line-height: 1.5;
          }

          .zone-form-wide {
            grid-column: span 2;
          }

          .zone-form-full {
            grid-column: 1 / -1;
          }

          .zone-textarea {
            min-height: 92px;
            resize: vertical;
          }

          .zone-submit-row {
            display: flex;
            justify-content: flex-start;
            align-items: center;
            gap: 10px;
            margin-top: 14px;
            flex-wrap: wrap;
          }

          .zone-primary-button {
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
            box-shadow:
              0 6px 18px
              rgba(216,170,25,.15);
            transition:
              transform .13s ease,
              filter .18s ease,
              box-shadow .18s ease;
          }

          .zone-primary-button:hover {
            filter: brightness(1.08);
            transform: translateY(-1px);
            box-shadow:
              0 9px 22px
              rgba(216,170,25,.20);
          }

          .zone-primary-button:active {
            transform: scale(.97);
          }

          .zone-list {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 12px;
          }

          .zone-item {
            min-width: 0;
            border:
              1px solid rgba(216,170,25,.22);
            background:
              linear-gradient(
                180deg,
                rgba(20,22,26,.98),
                rgba(10,12,16,.98)
              );
            border-radius: 14px;
            overflow: hidden;
            box-shadow: 0 10px 24px rgba(0,0,0,.16);
          }

          .zone-item.zone-support {
            border-color: rgba(105,229,140,.34);
            box-shadow:
              0 10px 24px rgba(0,0,0,.16),
              0 0 0 1px rgba(105,229,140,.045);
          }

          .zone-item.zone-resistance {
            border-color: rgba(255,138,138,.36);
            box-shadow:
              0 10px 24px rgba(0,0,0,.16),
              0 0 0 1px rgba(255,138,138,.05);
          }

          .zone-item-header {
            display: grid;
            grid-template-columns: minmax(0,1fr) auto;
            grid-template-areas:
              "identity favorite"
              "badges favorite";
            align-items: start;
            gap: 8px 12px;
            min-height: 92px;
            padding: 11px 12px;
            border-bottom:
              1px solid rgba(255,255,255,.06);
            background:
              rgba(255,255,255,.018);
          }

          .zone-symbol-block {
            display: contents;
          }

          .zone-identity {
            grid-area: identity;
            display: flex;
            align-items: center;
            gap: 8px;
            min-width: 0;
            min-height: 30px;
          }

          .zone-badges-row {
            grid-area: badges;
            display: grid;
            grid-template-columns: repeat(3, minmax(0,1fr));
            gap: 6px;
            min-width: 0;
          }

          .zone-badges-row .zone-badge,
          .zone-badges-row .zone-visibility-badge {
            width: 100%;
            min-width: 0;
            box-sizing: border-box;
            white-space: nowrap;
          }

          .zone-favorite-form {
            grid-area: favorite;
            align-self: start;
            justify-self: end;
            flex: 0 0 auto;
            margin: 0;
          }

          .zone-favorite-button {
            width: 38px;
            height: 38px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 0;
            border-radius: 10px;
            border: 1px solid rgba(244,211,94,.34);
            background: rgba(244,211,94,.055);
            color: #8d9199;
            font-size: 24px;
            line-height: 1;
            cursor: pointer;
            transition:
              transform .14s ease,
              background .18s ease,
              color .18s ease,
              box-shadow .18s ease;
          }

          .zone-favorite-button:hover {
            transform: translateY(-1px);
            background: rgba(244,211,94,.11);
          }

          .zone-favorite-button.active {
            color: #f4d35e;
            background: rgba(244,211,94,.10);
            box-shadow:
              0 0 16px rgba(244,211,94,.12);
          }

          .zone-visibility-badge {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 5px 8px;
            border-radius: 999px;
            font-size: 10px;
            font-weight: 1000;
            border: 1px solid transparent;
          }

          .zone-visibility-badge.visible {
            color: #a8ffd0;
            background: rgba(42,175,100,.11);
            border-color: rgba(86,229,151,.34);
          }

          .zone-visibility-badge.hidden {
            color: #c8ccd3;
            background: rgba(170,174,181,.08);
            border-color: rgba(170,174,181,.22);
          }

          .zone-type-banner {
            margin: 0 12px 10px;
            padding: 13px 14px;
            border-radius: 12px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 9px;
            min-height: 86px;
            text-align: center;
            font-size: 18px;
            font-weight: 1000;
            letter-spacing: .2px;
            border: 1px solid transparent;
            box-shadow: inset 0 0 24px rgba(0,0,0,.12);
          }

          .zone-type-banner.support {
            color: #b7ffd0;
            background:
              linear-gradient(
                135deg,
                rgba(24,116,60,.78),
                rgba(34,92,54,.46)
              );
            border-color: rgba(105,229,140,.48);
          }

          .zone-type-banner.resistance {
            color: #ffd0d0;
            background:
              linear-gradient(
                135deg,
                rgba(132,36,43,.82),
                rgba(86,28,33,.52)
              );
            border-color: rgba(255,138,138,.52);
          }

          .zone-type-banner strong {
            display: block;
            width: 100%;
            font-size: 20px;
            font-weight: 1000;
            line-height: 1.2;
            white-space: nowrap;
            text-align: center;
          }

          .option-bias-badge {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 104px;
            min-height: 34px;
            padding: 7px 12px;
            border-radius: 999px;
            text-align: center;
            font-size: 12px;
            font-weight: 1000;
            border: 1px solid transparent;
          }

          .option-bias-badge.call {
            color: #a8ffd0;
            background: rgba(42,175,100,.13);
            border-color: rgba(86,229,151,.42);
          }

          .option-bias-badge.put {
            color: #ffc0c5;
            background: rgba(205,67,80,.13);
            border-color: rgba(255,112,126,.42);
          }

          .option-bias-badge.unset {
            color: #c8ccd3;
            background: rgba(170,174,181,.08);
            border-color: rgba(170,174,181,.22);
          }

          .zone-symbol {
            color: #fff;
            font-size: 23px;
            font-weight: 900;
          }

          .zone-company {
            color: #f0f1f4;
            font-size: 14px;
            font-weight: 800;
          }

          .zone-badge {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 4px 7px;
            border-radius: 999px;
            font-size: 10px;
            font-weight: 900;
          }

          .zone-badge.support {
            color: #69e58c;
            border:
              1px solid rgba(105,229,140,.30);
            background:
              rgba(105,229,140,.08);
          }

          .zone-badge.resistance {
            color: #ff8a8a;
            border:
              1px solid rgba(255,138,138,.30);
            background:
              rgba(255,138,138,.08);
          }

          .zone-badge.active {
            color: #78b7ff;
            border:
              1px solid rgba(120,183,255,.30);
            background:
              rgba(120,183,255,.08);
          }

          .zone-badge.inactive {
            color: #aaaeb5;
            border:
              1px solid rgba(170,174,181,.25);
            background:
              rgba(170,174,181,.06);
          }

          .entry-signal-panel {
            display: grid;
            gap: 8px;
            padding: 10px 12px;
            border-bottom:
              1px solid rgba(255,255,255,.06);
            background:
              rgba(255,255,255,.012);
          }

          .entry-signal-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            flex-wrap: wrap;
          }

          .entry-signal-status {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            font-weight: 900;
            font-size: 14px;
          }

          .entry-signal-dot {
            width: 9px;
            height: 9px;
            border-radius: 50%;
            flex: 0 0 9px;
            box-shadow:
              0 0 10px
              currentColor;
          }

          .entry-signal-status.waiting {
            color: #f4d35e;
          }

          .entry-signal-status.ready {
            color: #69e58c;
          }

          .entry-signal-status.entered {
            color: #78b7ff;
          }

          .entry-signal-status.blocked {
            color: #ff6f6f;
          }

          .entry-signal-status.archived {
            color: #aeb1b8;
          }

          .entry-signal-meta {
            display: flex;
            gap: 6px;
            flex-wrap: wrap;
            color: #aeb2ba;
            font-size: 9px;
            line-height: 1.4;
            font-weight: 700;
          }

          .entry-signal-note {
            margin: 0;
            color: #ffffff;
            font-size: 16px;
            line-height: 1.5;
            font-weight: 900;
          }

          .entry-signal-controls {
            display: grid;
            grid-template-columns: 1fr;
            gap: 7px;
            align-items: end;
          }

          .entry-signal-controls label {
            color: #f0f1f4;
            font-size: 14px;
            font-weight: 900;
          }

          .entry-signal-save {
            min-height: 42px;
          }

          .zone-item-body {
            display: grid;
            grid-template-columns: 1fr;
            gap: 10px;
            padding: 11px 12px 12px;
          }

          .zone-summary-grid {
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
            gap: 7px;
            margin-bottom: 9px;
          }

          .zone-summary-box {
            padding: 8px;
            border-radius: 9px;
            border:
              1px solid rgba(216,170,25,.14);
            background:
              rgba(216,170,25,.025);
          }

          .zone-summary-box span {
            display: block;
            color: #c3c6cc;
            font-size: 13px;
            margin-bottom: 3px;
            font-weight: 800;
          }

          .zone-summary-box strong {
            color: #ffffff;
            font-size: 17px;
            font-weight: 900;
          }

          .zone-note {
            margin: 0 0 9px;
            padding: 8px 9px;
            border-radius: 10px;
            color: #ffffff;
            background:
              rgba(255,255,255,.025);
            border:
              1px solid rgba(255,255,255,.055);
            line-height: 1.5;
            min-height: 18px;
            font-size: 16px;
            font-weight: 900;
          }

          .zone-image-wrap {
            min-height: 120px;
            max-height: 170px;
            border-radius: 12px;
            overflow: hidden;
            border:
              1px solid rgba(216,170,25,.18);
            background: #080a0e;
            display: flex;
            align-items: center;
            justify-content: center;
          }

          .zone-chart-image {
            width: 100%;
            height: 100%;
            max-height: 170px;
            object-fit: contain;
            display: block;
          }

          .zone-no-image {
            color: #777c85;
            font-size: 12px;
            padding: 20px;
            text-align: center;
          }

          .edit-zone-grid {
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
            gap: 7px;
          }

          .zone-actions {
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
            gap: 6px;
            margin-top: 8px;
          }

          .zone-actions form,
          .zone-actions button,
          .entry-signal-save button {
            width: 100%;
          }

          .zone-actions button,
          .entry-signal-save button {
            min-height: 34px !important;
            padding: 5px 8px !important;
            font-size: 14px !important;
            line-height: 1.15 !important;
            border-radius: 8px !important;
          }

          .zone-edit-details {
            margin-top: 9px;
            border-top: 1px solid rgba(255,255,255,.06);
            padding-top: 9px;
          }

          .zone-edit-details summary {
            cursor: pointer;
            list-style: none;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 36px;
            border-radius: 8px;
            border: 1px solid rgba(120,183,255,.28);
            background: rgba(120,183,255,.06);
            color: #c5e0ff;
            font-size: 15px;
            font-weight: 900;
          }

          .zone-edit-details summary::-webkit-details-marker {
            display: none;
          }

          .zone-edit-panel {
            margin-top: 9px;
          }

          .empty-zones {
            padding: 34px;
            text-align: center;
            color: #aeb1b8;
          }

          @media (max-width: 1400px) {
            .zone-list {
              grid-template-columns:
                repeat(3, minmax(0, 1fr));
            }
          }

          @media (max-width: 1150px) {
            .zones-kpis {
              grid-template-columns:
                repeat(2, minmax(0, 1fr));
            }

            .zone-list {
              grid-template-columns:
                repeat(2, minmax(0, 1fr));
            }

            .zone-form-grid,
            .edit-zone-grid {
              grid-template-columns:
                repeat(2, minmax(0, 1fr));
            }

            .zone-item-body {
              grid-template-columns: 1fr;
            }

            .zone-summary-grid {
              grid-template-columns:
                repeat(2, minmax(0, 1fr));
            }
          }

          @media (max-width: 760px) {
            .entry-signal-controls {
              grid-template-columns: 1fr;
            }

            .zones-page {
              padding: 14px;
            }

            .zones-hero {
              align-items: stretch;
              flex-direction: column;
            }

            .zone-form-grid,
            .edit-zone-grid,
            .zone-list {
              grid-template-columns: 1fr;
            }

            .zone-form-wide,
            .zone-form-full {
              grid-column: auto;
            }

            .zone-item-header {
              grid-template-columns: minmax(0,1fr) auto;
              grid-template-areas:
                "identity favorite"
                "badges badges";
              min-height: 0;
            }

            .zone-type-banner {
              gap: 8px;
              min-height: 80px;
              padding: 11px 10px;
            }

            .zone-type-banner strong {
              font-size: 16px;
            }

            .option-bias-badge {
              min-width: 92px;
              font-size: 11px;
            }

            .zone-summary-grid {
              grid-template-columns: 1fr 1fr;
            }

            .zone-actions {
              align-items: stretch;
              flex-direction: column;
            }

            .zone-actions form {
              width: 100%;
            }

            .zone-actions button {
              width: 100%;
            }
          }

          @media (max-width: 460px) {
            .zones-kpis,
            .zone-summary-grid {
              grid-template-columns: 1fr;
            }

            .zone-badges-row {
              grid-template-columns: 1fr;
            }
          }
        `}</style>

        <div className="zones-hero">
          <div>
            <h2>
              📍 إدارة مناطق الدعم والمقاومة
            </h2>

            <p>
              إضافة ومتابعة مناطق الدعم
              والمقاومة للشركات مع الفريم
              ودرجة الأهمية وصورة الشارت.
            </p>
          </div>
        </div>

        <div className="zones-kpis">
          <div className="zone-kpi total">
            <span>
              إجمالي المناطق
            </span>
            <strong>
              {totalZones}
            </strong>
          </div>

          <div className="zone-kpi support">
            <span>
              مناطق الدعم
            </span>
            <strong>
              {supportZones}
            </strong>
          </div>

          <div className="zone-kpi resistance">
            <span>
              مناطق المقاومة
            </span>
            <strong>
              {resistanceZones}
            </strong>
          </div>

          <div className="zone-kpi active">
            <span>
              المناطق النشطة
            </span>
            <strong>
              {activeZones}
            </strong>
          </div>
        </div>

        <div className="zone-card">
          <h3 className="zone-card-title">
            ➕ إضافة منطقة جديدة
          </h3>

          <form action={createZone}>
            <div className="zone-form-grid">
              <label>
                <span>
                  رمز الشركة *
                </span>
                <input
                  name="symbol"
                  placeholder="NVDA"
                  required
                  style={inputStyle}
                />
              </label>

              <label>
                <span>
                  اسم الشركة بالعربي
                </span>
                <div className="zone-auto-name">
                  يُحدد تلقائيًا من رمز الشركة بعد الحفظ
                </div>
              </label>

              <label>
                <span>
                  نوع المنطقة *
                </span>
                <select
                  name="zone_type"
                  defaultValue="support"
                  style={inputStyle}
                >
                  <option value="support">
                    🟢 دعم
                  </option>
                  <option value="resistance">
                    🔴 مقاومة
                  </option>
                </select>
              </label>

              <label>
                <span>
                  مناسب للعقد
                </span>
                <select
                  name="option_bias"
                  defaultValue=""
                  style={inputStyle}
                >
                  <option value="call">
                    🟢 CALL
                  </option>
                  <option value="put">
                    🔴 PUT
                  </option>
                  <option value="">
                    ⚪ غير محدد
                  </option>
                </select>
              </label>

              <label>
                <span>
                  الفريم
                </span>
                <select
                  name="timeframe"
                  defaultValue="daily"
                  style={inputStyle}
                >
                  <option value="1m">
                    1 دقيقة
                  </option>
                  <option value="5m">
                    5 دقائق
                  </option>
                  <option value="15m">
                    15 دقيقة
                  </option>
                  <option value="30m">
                    30 دقيقة
                  </option>
                  <option value="1h">
                    ساعة
                  </option>
                  <option value="4h">
                    4 ساعات
                  </option>
                  <option value="daily">
                    يومي
                  </option>
                  <option value="weekly">
                    أسبوعي
                  </option>
                  <option value="monthly">
                    شهري
                  </option>
                </select>
              </label>

              <label>
                <span>
                  بداية المنطقة *
                </span>
                <input
                  name="price_from"
                  type="number"
                  step="0.0001"
                  placeholder="165"
                  required
                  style={inputStyle}
                />
              </label>

              <label>
                <span>
                  نهاية المنطقة
                </span>
                <input
                  name="price_to"
                  type="number"
                  step="0.0001"
                  placeholder="163"
                  style={inputStyle}
                />
              </label>

              <label>
                <span>
                  درجة الأهمية
                </span>
                <select
                  name="importance"
                  defaultValue="medium"
                  style={inputStyle}
                >
                  <option value="low">
                    منخفضة
                  </option>
                  <option value="medium">
                    متوسطة
                  </option>
                  <option value="high">
                    عالية
                  </option>
                </select>
              </label>

              <label>
                <span>
                  الحالة
                </span>
                <select
                  name="status"
                  defaultValue="active"
                  style={inputStyle}
                >
                  <option value="active">
                    نشطة
                  </option>
                  <option value="inactive">
                    موقوفة
                  </option>
                </select>
              </label>

              <label>
                <span>
                  الظهور للمتدربين
                </span>
                <select
                  name="is_visible"
                  defaultValue="true"
                  style={inputStyle}
                >
                  <option value="true">
                    👁 ظاهرة
                  </option>
                  <option value="false">
                    🙈 مخفية
                  </option>
                </select>
              </label>

              <label className="zone-form-full">
                <span>
                  الملاحظات
                </span>
                <textarea
                  name="notes"
                  placeholder="مثال: دعم يومي قوي، ننتبه عند إعادة الاختبار..."
                  className="zone-textarea"
                  style={inputStyle}
                />
              </label>

              <div className="zone-form-full">
                <TradeChartUpload
                  userId={user.id}
                  label="📊 صورة الشارت"
                />
              </div>
            </div>

            <div className="zone-submit-row">
              <button
                type="submit"
                className="zone-primary-button"
              >
                ➕ إضافة المنطقة
              </button>
            </div>
          </form>
        </div>

        <div className="zone-card">
          <h3 className="zone-card-title">
            📋 المناطق المحفوظة
          </h3>

          {zones.length === 0 ? (
            <div className="empty-zones">
              لا توجد مناطق دعم أو مقاومة محفوظة حتى الآن.
            </div>
          ) : (
            <div className="zone-list">
              {zones.map((zone) => {
                const signedUrl =
                  zone.chart_image_path
                    ? signedUrlMap.get(
                        zone.chart_image_path
                      )
                    : undefined;

                const isFavorite =
                  favoriteZoneIds.has(zone.id);

                return (
                  <article
                    key={zone.id}
                    className={`zone-item zone-${zone.zone_type}`}
                  >
                    <div className="zone-item-header">
                      <div className="zone-symbol-block">
                        <div className="zone-identity">
                          <span className="zone-symbol">
                            {zone.symbol}
                          </span>

                          <span className="zone-company">
                            {getArabicCompanyNameBySymbol(
                              zone.symbol,
                              zone.company_name
                            )}
                          </span>
                        </div>

                        <div className="zone-badges-row">
                          <span
                            className={`zone-badge ${zone.zone_type}`}
                          >
                            {zone.zone_type ===
                            "resistance"
                              ? "🔴 مقاومة"
                              : "🟢 دعم"}
                          </span>

                          <span
                            className={`zone-badge ${zone.status}`}
                          >
                            {zone.status ===
                            "active"
                              ? "نشطة"
                              : "موقوفة"}
                          </span>

                          <span
                            className={`zone-visibility-badge ${
                              zone.is_visible
                                ? "visible"
                                : "hidden"
                            }`}
                          >
                            {zone.is_visible
                              ? "👁 ظاهرة"
                              : "🙈 مخفية"}
                          </span>
                        </div>
                      </div>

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
                            isFavorite
                              ? "remove"
                              : "add"
                          }
                        />
                        <button
                          type="submit"
                          className={`zone-favorite-button ${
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
                    </div>

                    <div
                      className={`zone-type-banner ${zone.zone_type}`}
                    >
                      <strong>
                        {zone.zone_type === "resistance"
                          ? "🔴 منطقة مقاومة"
                          : "🟢 منطقة دعم"}
                      </strong>

                      <span
                        className={`option-bias-badge ${optionBiasClass(
                          zone.option_bias
                        )}`}
                      >
                        مناسب {optionBiasLabel(zone.option_bias)}
                      </span>
                    </div>

                    <div className="entry-signal-panel">
                      <div className="entry-signal-row">
                        <div
                          className={`entry-signal-status ${entrySignalClass(
                            zone.entry_signal_status
                          )}`}
                        >
                          <span className="entry-signal-dot" />
                          <span>
                            {entrySignalLabel(
                              zone.entry_signal_status
                            )}
                          </span>
                        </div>

                        <div className="entry-signal-meta">
                          <span>
                            📅 طُرحت:
                            {" "}
                            {formatDateTime(
                              zone.created_at
                            )}
                          </span>

                          <span>
                            🕒
                            {" "}
                            {relativeTime(
                              zone.created_at
                            )}
                          </span>

                          {zone.entry_signal_updated_at ? (
                            <span>
                              آخر تحديث:
                              {" "}
                              {formatDateTime(
                                zone.entry_signal_updated_at
                              )}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {zone.entry_signal_note ? (
                        <p className="entry-signal-note">
                          📝 {zone.entry_signal_note}
                        </p>
                      ) : null}

                      <form
                        action={
                          updateZoneEntrySignal
                        }
                        className="entry-signal-controls"
                      >
                        <input
                          type="hidden"
                          name="zone_id"
                          value={zone.id}
                        />

                        <label>
                          <span>
                            قرار الدخول
                          </span>
                          <select
                            name="entry_signal_status"
                            defaultValue={
                              zone.entry_signal_status ||
                              "waiting"
                            }
                            style={inputStyle}
                          >
                            <option value="waiting">
                              🟡 انتظار / مراقبة
                            </option>
                            <option value="ready">
                              🟢 صالحة للدخول
                            </option>
                            <option value="entered">
                              🔵 تم الدخول
                            </option>
                            <option value="blocked">
                              🔴 ممنوع الدخول
                            </option>
                            <option value="archived">
                              ⚪ منتهية / مؤرشفة
                            </option>
                          </select>
                        </label>

                        <label>
                          <span>
                            سبب / ملاحظة الحالة
                          </span>
                          <input
                            name="entry_signal_note"
                            defaultValue={
                              zone.entry_signal_note ||
                              ""
                            }
                            placeholder="مثال: ننتظر تأكيد الارتداد أو كسر الدعم..."
                            style={inputStyle}
                          />
                        </label>

                        <div className="entry-signal-save">
                          <AdminActionButton
                            variant="success"
                            pendingText="جاري تحديث الحالة..."
                          >
                            💾 تحديث الحالة
                          </AdminActionButton>
                        </div>
                      </form>
                    </div>

                    <div className="zone-item-body">
                      <div>
                        <div className="zone-summary-grid">
                          <div className="zone-summary-box">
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

                          <div className="zone-summary-box">
                            <span>
                              الفريم
                            </span>
                            <strong>
                              {timeframeLabel(
                                zone.timeframe
                              )}
                            </strong>
                          </div>

                          <div className="zone-summary-box">
                            <span>
                              الأهمية
                            </span>
                            <strong>
                              {importanceLabel(
                                zone.importance
                              )}
                            </strong>
                          </div>

                          <div className="zone-summary-box">
                            <span>
                              النوع
                            </span>
                            <strong>
                              {zoneTypeLabel(
                                zone.zone_type
                              )}
                            </strong>
                          </div>

                          <div className="zone-summary-box">
                            <span>
                              مناسب للعقد
                            </span>
                            <strong>
                              {optionBiasLabel(
                                zone.option_bias
                              )}
                            </strong>
                          </div>

                          <div className="zone-summary-box">
                            <span>
                              الظهور للمتدربين
                            </span>
                            <strong>
                              {zone.is_visible
                                ? "👁 ظاهرة"
                                : "🙈 مخفية"}
                            </strong>
                          </div>
                        </div>

                        <p className="zone-note">
                          {zone.notes ||
                            "لا توجد ملاحظات."}
                        </p>

                        <details className="zone-edit-details">
                          <summary>✏️ تعديل المنطقة</summary>
                          <div className="zone-edit-panel">
                            <form action={updateZone}>
                          <input
                            type="hidden"
                            name="zone_id"
                            value={zone.id}
                          />

                          <input
                            type="hidden"
                            name="chart_image_path"
                            value={
                              zone.chart_image_path ||
                              ""
                            }
                          />

                          <div className="edit-zone-grid">
                            <label>
                              <span>
                                اسم الشركة بالعربي
                              </span>
                              <div className="zone-auto-name">
                                {getArabicCompanyNameBySymbol(
                                  zone.symbol,
                                  zone.company_name
                                )}
                              </div>
                            </label>

                            <label>
                              <span>
                                النوع
                              </span>
                              <select
                                name="zone_type"
                                defaultValue={
                                  zone.zone_type
                                }
                                style={inputStyle}
                              >
                                <option value="support">
                                  دعم
                                </option>
                                <option value="resistance">
                                  مقاومة
                                </option>
                              </select>
                            </label>

                            <label>
                              <span>
                                مناسب للعقد
                              </span>
                              <select
                                name="option_bias"
                                defaultValue={
                                  zone.option_bias ||
                                  ""
                                }
                                style={inputStyle}
                              >
                                <option value="call">
                                  🟢 CALL
                                </option>
                                <option value="put">
                                  🔴 PUT
                                </option>
                                <option value="">
                                  ⚪ غير محدد
                                </option>
                              </select>
                            </label>

                            <label>
                              <span>
                                بداية المنطقة
                              </span>
                              <input
                                name="price_from"
                                type="number"
                                step="0.0001"
                                required
                                defaultValue={
                                  zone.price_from ??
                                  ""
                                }
                                style={inputStyle}
                              />
                            </label>

                            <label>
                              <span>
                                نهاية المنطقة
                              </span>
                              <input
                                name="price_to"
                                type="number"
                                step="0.0001"
                                defaultValue={
                                  zone.price_to ??
                                  ""
                                }
                                style={inputStyle}
                              />
                            </label>

                            <label>
                              <span>
                                الفريم
                              </span>
                              <select
                                name="timeframe"
                                defaultValue={
                                  zone.timeframe ||
                                  "daily"
                                }
                                style={inputStyle}
                              >
                                <option value="1m">
                                  1 دقيقة
                                </option>
                                <option value="5m">
                                  5 دقائق
                                </option>
                                <option value="15m">
                                  15 دقيقة
                                </option>
                                <option value="30m">
                                  30 دقيقة
                                </option>
                                <option value="1h">
                                  ساعة
                                </option>
                                <option value="4h">
                                  4 ساعات
                                </option>
                                <option value="daily">
                                  يومي
                                </option>
                                <option value="weekly">
                                  أسبوعي
                                </option>
                                <option value="monthly">
                                  شهري
                                </option>
                              </select>
                            </label>

                            <label>
                              <span>
                                الأهمية
                              </span>
                              <select
                                name="importance"
                                defaultValue={
                                  zone.importance
                                }
                                style={inputStyle}
                              >
                                <option value="low">
                                  منخفضة
                                </option>
                                <option value="medium">
                                  متوسطة
                                </option>
                                <option value="high">
                                  عالية
                                </option>
                              </select>
                            </label>

                            <label>
                              <span>
                                الظهور للمتدربين
                              </span>
                              <select
                                name="is_visible"
                                defaultValue={
                                  zone.is_visible
                                    ? "true"
                                    : "false"
                                }
                                style={inputStyle}
                              >
                                <option value="true">
                                  👁 ظاهرة
                                </option>
                                <option value="false">
                                  🙈 مخفية
                                </option>
                              </select>
                            </label>

                            <label className="zone-form-wide">
                              <span>
                                الملاحظات
                              </span>
                              <input
                                name="notes"
                                defaultValue={
                                  zone.notes ||
                                  ""
                                }
                                style={inputStyle}
                              />
                            </label>
                          </div>

                          <div className="zone-actions">
                            <AdminActionButton
                              variant="success"
                              pendingText="جاري حفظ التعديلات..."
                            >
                              💾 حفظ التعديل
                            </AdminActionButton>
                          </div>
                            </form>

                            <div className="zone-actions">
                          <form action={updateZoneStatus}>
                            <input
                              type="hidden"
                              name="zone_id"
                              value={zone.id}
                            />
                            <input
                              type="hidden"
                              name="status"
                              value={
                                zone.status ===
                                "active"
                                  ? "inactive"
                                  : "active"
                              }
                            />

                            <AdminActionButton
                              variant={
                                zone.status ===
                                "active"
                                  ? "warning"
                                  : "success"
                              }
                              pendingText={
                                zone.status ===
                                "active"
                                  ? "جاري الإيقاف..."
                                  : "جاري التفعيل..."
                              }
                            >
                              {zone.status ===
                              "active"
                                ? "⏸ إيقاف المنطقة"
                                : "▶️ تفعيل المنطقة"}
                            </AdminActionButton>
                          </form>

                          <form action={deleteZone}>
                            <input
                              type="hidden"
                              name="zone_id"
                              value={zone.id}
                            />

                            <AdminActionButton
                              variant="danger"
                              pendingText="جاري الحذف..."
                            >
                              🗑️ حذف المنطقة
                            </AdminActionButton>
                          </form>
                            </div>
                          </div>
                        </details>
                      </div>

                      <div className="zone-image-wrap">
                        {signedUrl ? (
                          <img
                            src={signedUrl}
                            alt={`شارت ${zone.symbol}`}
                            className="zone-chart-image"
                          />
                        ) : (
                          <div className="zone-no-image">
                            لا توجد صورة شارت لهذه المنطقة.
                          </div>
                        )}
                      </div>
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
