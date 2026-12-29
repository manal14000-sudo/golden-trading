import { redirect } from "next/navigation";
import { US_CLOSED } from "@/lib/market-calendar";
import { formatExpectedProfit } from "@/lib/format/percent";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { SubmitTradeButton } from "@/components/submit-trade-button";
import { AdminActionButton } from "@/components/admin-action-button";
import { TradeChartUpload } from "@/components/trade-chart-upload";
import { DetailsCloseButton } from "@/components/details-close-button";
import { QuickExit } from "@/components/quick-exit";
import { SupportResistanceCard } from "@/components/support-resistance-card";
import { QuickScalpForm } from "@/components/quick-scalp-form";
import { ScalpRiskDefault } from "@/components/scalp-risk-default";
import { AssetTypeFields } from "@/components/asset-type-fields";
import { ContractCardMaker } from "@/components/contract-card-maker";
import { ContractTargetsAutofill } from "@/components/contract-targets-autofill";
import { toggleTradeFavorite } from "./favorite-actions";
import {
  createTrade,
  updateTrade,
  updateTradeStatus,
  updateTradeTargetAchievement,
  closeTradeWithResult,
  sendClosedTradeProfitCard,
  toggleTradeVisibility,
  publishTradeToTelegram,
  deleteTrade,
  addTradeUpdate,
  addSupportResistance,
  getQuickScalpCompany,
  createQuickScalp,
} from "./actions";

export default async function ManageTradesPage({
  searchParams,
}: {
  searchParams?: Promise<{
    note_saved?: string;
    note_error?: string;
    control_trade_id?: string;
  }>;
}) {
  const resolvedSearchParams =
    (await searchParams) || {};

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
      risk_level,
      entry_price,
      entry_zone,
      chart_entry_price,
      chart_entry_zone,
      chart_target_1,
      chart_target_2,
      chart_target_3,
      chart_target_4,
      chart_target_5,
      chart_target_6,
      contract_target_1,
      contract_target_2,
      contract_target_3,
      contract_target_4,
      contract_target_5,
      contract_target_6,
      chart_target_1_hit_at,
      chart_target_2_hit_at,
      chart_target_3_hit_at,
      chart_target_4_hit_at,
      chart_target_5_hit_at,
      chart_target_6_hit_at,
      contract_target_1_hit_at,
      contract_target_2_hit_at,
      contract_target_3_hit_at,
      contract_target_4_hit_at,
      contract_target_5_hit_at,
      contract_target_6_hit_at,
      stop_loss,
      status,
      notes,
      company_logo_path,
      chart_image_path,
      contract_image_path,
      expected_success_rate,
      expected_profit,
      option_entry_price,
      actual_exit_price,
      realized_return_percent,
      realized_profit_loss,
      quantity,
      close_reason,
      closed_at,
      send_to_site,
      send_to_telegram,
      created_at,
      updated_at
    `)
    .is("deleted_at", null)
    .order("updated_at", {
      ascending: false,
      nullsFirst: false,
    })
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

  const tradeIds =
    (trades || []).map((trade) =>
      String(trade.id)
    );

  const {
    data: tradeNotes,
    error: tradeNotesError,
  } =
    tradeIds.length > 0
      ? await supabase
          .from("trade_notes")
          .select(
            "id, trade_id, note, created_at"
          )
          .in("trade_id", tradeIds)
          .order("created_at", {
            ascending: false,
          })
      : {
          data: [],
          error: null,
        };

  if (tradeNotesError) {
    console.error(
      "TRADE NOTES READ ERROR:",
      tradeNotesError
    );
  }

  const safeTradeNotes =
    tradeNotesError
      ? []
      : tradeNotes || [];

  const notesByTradeId =
    new Map<
      string,
      {
        id: number | string;
        trade_id: number | string;
        note: string;
        created_at: string;
      }[]
    >();

  for (const note of safeTradeNotes) {
    const key = String(note.trade_id);
    const current =
      notesByTradeId.get(key) || [];

    current.push(
      note as {
        id: number | string;
        trade_id: number | string;
        note: string;
        created_at: string;
      }
    );

    notesByTradeId.set(
      key,
      current
    );
  }


  const {
    data: favoriteRows,
    error: favoritesError,
  } = await supabase
    .from("favorites")
    .select("item_id")
    .eq("user_id", user.id)
    .eq("item_type", "trade");

  if (favoritesError) {
    throw new Error(
      "تعذر قراءة المفضلة: " +
        favoritesError.message
    );
  }

  const favoriteTradeIds = new Set(
    (favoriteRows || []).map(
      (row) => String(row.item_id)
    )
  );

  const chartPaths = Array.from(
    new Set(
      (trades || [])
        .flatMap((trade) => [
          trade.company_logo_path,
          trade.chart_image_path,
          trade.contract_image_path,
        ])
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
      for (
        let index = 0;
        index <
        signedData.length;
        index++
      ) {
        const item =
          signedData[index];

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
    }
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

      case "average_adjustment":
        return "تعديل المتوسط";

      case "target1":
        return "تحقق الهدف الأول ($)";

      case "target2":
        return "تحقق الهدف الثاني ($)";

      case "target3":
        return "تحقق الهدف الثالث ($)";

      case "stopped":
        return "وقف خسارة";

      case "closed":
        return "مغلقة";

      default:
        return status || "-";
    }
  }


  function riskLabel(
    risk: string | null | undefined
  ) {
    switch (risk) {
      case "low":
        return "🟢 مخاطرة منخفضة";
      case "high":
        return "🔴 مخاطرة عالية";
      case "medium":
      default:
        return "🟡 مخاطرة متوسطة";
    }
  }

  function riskClass(
    risk: string | null | undefined
  ) {
    switch (risk) {
      case "low":
        return "risk-low";
      case "high":
        return "risk-high";
      case "medium":
      default:
        return "risk-medium";
    }
  }

  function riyadhDateKey() {
    const parts =
      new Intl.DateTimeFormat(
        "en-CA",
        {
          timeZone: "Asia/Riyadh",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }
      ).formatToParts(new Date());

    const map =
      new Map(
        parts.map((part) => [
          part.type,
          part.value,
        ])
      );

    return `${map.get("year")}-${map.get("month")}-${map.get("day")}`;
  }

  function parseDateOnly(
    value: string
  ) {
    const [
      year,
      month,
      day,
    ] = value
      .slice(0, 10)
      .split("-")
      .map(Number);

    if (
      !year ||
      !month ||
      !day
    ) {
      return null;
    }

    return new Date(
      Date.UTC(
        year,
        month - 1,
        day
      )
    );
  }

  function tradingDaysRemaining(
    expirationDate:
      | string
      | null
      | undefined
  ) {
    if (!expirationDate) {
      return null;
    }

    const todayKey =
      riyadhDateKey();

    const today =
      parseDateOnly(todayKey);

    const expiry =
      parseDateOnly(
        expirationDate
      );

    if (!today || !expiry) {
      return null;
    }

    if (
      expiry.getTime() <
      today.getTime()
    ) {
      return -1;
    }

    if (
      expiry.getTime() ===
      today.getTime()
    ) {
      return 0;
    }

    let count = 0;

    const cursor =
      new Date(today);

    cursor.setUTCDate(
      cursor.getUTCDate() + 1
    );

    while (
      cursor.getTime() <=
      expiry.getTime()
    ) {
      const day =
        cursor.getUTCDay();

      if (
        day !== 0 &&
        day !== 6 &&
      // أيام إغلاق السوق الأمريكي (الإجازات الرسمية) لا تُحتسب من أيام التداول
      !US_CLOSED[cursor.toISOString().slice(0, 10)]
      ) {
        count += 1;
      }

      cursor.setUTCDate(
        cursor.getUTCDate() + 1
      );
    }

    return count;
  }

  function expiryTradingLabel(
    expirationDate:
      | string
      | null
      | undefined
  ) {
    const days =
      tradingDaysRemaining(
        expirationDate
      );

    if (days === null) {
      return "لا يوجد تاريخ انتهاء";
    }

    if (days < 0) {
      return "انتهى العقد";
    }

    if (days === 0) {
      return "⚠️ ينتهي اليوم";
    }

    if (days === 1) {
      return "⏳ متبقي يوم تداول واحد";
    }

    if (days === 2) {
      return "⏳ متبقي يومان تداول";
    }

    return `⏳ متبقي ${days} أيام تداول`;
  }

  function expiryTradingClass(
    expirationDate:
      | string
      | null
      | undefined
  ) {
    const days =
      tradingDaysRemaining(
        expirationDate
      );

    if (
      days === null ||
      days < 0
    ) {
      return "expiry-muted";
    }

    if (days <= 1) {
      return "expiry-danger";
    }

    if (days <= 3) {
      return "expiry-warning";
    }

    if (days <= 5) {
      return "expiry-caution";
    }

    return "expiry-safe";
  }

  function formatTradeNoteDate(
    value: string | null | undefined
  ) {
    if (!value) {
      return "—";
    }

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

  function statusClass(
    status: string | null
  ) {
    switch (status) {
      case "entered":
      case "open":
        return "status-green";

      case "average_adjustment":
      case "target1":
      case "target2":
      case "target3":
        return "status-gold";

      case "stopped":
        return "status-red";

      case "closed":
        return "status-muted";

      default:
        return "status-waiting";
    }
  }

  const inputStyle = {
    width: "100%",
    background: "#0d0f13",
    color: "#ffffff",
    border:
      "1px solid #4a3b20",
    borderRadius: "9px",
    padding: "11px",
    marginTop: "6px",
    boxSizing:
      "border-box" as const,
  };

  const smallInputStyle = {
    width: "100%",
    minWidth: 115,
    background: "#0d0f13",
    color: "#ffffff",
    border:
      "1px solid #4a3b20",
    borderRadius: "7px",
    padding: "7px",
    marginTop: "5px",
    boxSizing:
      "border-box" as const,
  };

  const centeredCellStyle = {
    textAlign:
      "center" as const,
    verticalAlign:
      "middle" as const,
  };

  const tableHeaderStyle = {
    ...centeredCellStyle,
    color: "#f4d35e",
    fontWeight: 800,
    fontSize: "14px",
    padding: "12px 8px",
    borderBottom:
      "1px solid #7a6425",
    background:
      "rgba(216, 170, 25, 0.08)",
    whiteSpace:
      "nowrap" as const,
  };

  const selectedControlTradeId =
    String(
      resolvedSearchParams.control_trade_id || ""
    ).trim();

  const selectedControlTrade =
    selectedControlTradeId
      ? (trades || []).find(
          (trade) =>
            String(trade.id) ===
            selectedControlTradeId
        ) || null
      : null;

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "الإدارة"
      }
      role="admin"
    >
      <section className="manage-trades-page">
        <style>{`
          .manage-trades-page {
            padding: 26px;
            width: 100%;
            box-sizing: border-box;
          }

          .trades-hero {
            display: flex;
            align-items: flex-end;
            justify-content: space-between;
            gap: 20px;
            margin-bottom: 18px;
          }

          .trades-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(
              26px,
              3vw,
              38px
            );
          }

          .trades-hero p {
            margin: 8px 0 0;
            color: #b7bac2;
            line-height: 1.8;
          }

          .trades-count {
            min-width: 140px;
            padding: 14px 18px;
            border-radius: 14px;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .28
              );
            background:
              rgba(
                216,
                170,
                25,
                .055
              );
            text-align: center;
          }

          .trades-count span {
            display: block;
            color: #a9acb4;
            font-size: 12px;
            margin-bottom: 5px;
          }

          .trades-count strong {
            color: #f4d35e;
            font-size: 28px;
          }

          .trade-card {
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .22
              );
            background:
              linear-gradient(
                180deg,
                rgba(
                  255,
                  255,
                  255,
                  .025
                ),
                rgba(
                  255,
                  255,
                  255,
                  .012
                )
              );
            border-radius: 16px;
            padding: 20px;
            box-shadow:
              0 12px 30px
              rgba(
                0,
                0,
                0,
                .16
              );
          }

          .trade-card +
          .trade-card {
            margin-top: 18px;
          }

          .trade-card h3 {
            margin: 0 0 14px;
            color: #f4d35e;
            font-size: 21px;
          }

          .trade-form-grid {
            display: grid;
            grid-template-columns:
              repeat(
                auto-fit,
                minmax(
                  210px,
                  1fr
                )
              );
            gap: 12px;
          }

          .trade-form-grid > label {
            min-width: 0;
          }

          .trade-form-grid label,
          .trade-notes-label {
            color: #f0f0f0;
            font-size: 14px;
            font-weight: 700;
          }

          .trade-auto-company-name {
            display: flex;
            align-items: center;
            width: 100%;
            min-height: 41px;
            margin-top: 6px;
            padding: 10px 11px;
            box-sizing: border-box;
            border-radius: 9px;
            border: 1px solid rgba(216,170,25,.24);
            background: rgba(216,170,25,.055);
            color: #f4d35e;
            font-size: 12px;
            font-weight: 900;
            line-height: 1.5;
          }

          .trade-notes-label {
            display: block;
            margin-top: 14px;
          }

          .new-targets-wrap {
            grid-column: 1 / -1;
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 14px;
            margin-top: 4px;
          }

          .new-targets-box {
            padding: 14px;
            border-radius: 12px;
            border: 1px solid rgba(216, 170, 25, .18);
            background: rgba(216, 170, 25, .035);
          }

          .new-targets-box h4 {
            margin: 0 0 6px;
            color: #f4d35e;
            font-size: 15px;
          }

          .new-targets-box p {
            margin: 0 0 10px;
            color: #aeb2bb;
            font-size: 11px;
            line-height: 1.7;
          }

          .new-targets-grid {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 9px;
          }

          .new-targets-grid label {
            color: #f0f0f0;
            font-size: 12px;
            font-weight: 800;
          }

          .trade-media-grid {
            display: grid;
            grid-template-columns:
              repeat(
                3,
                minmax(
                  220px,
                  1fr
                )
              );
            gap: 14px;
            align-items: stretch;
            margin-top: 14px;
          }

          .publish-box {
            padding: 14px;
            border-radius: 12px;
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
                216,
                170,
                25,
                .035
              );
          }

          .publish-box strong {
            display: block;
            margin-bottom: 10px;
            color: #f4d35e;
          }

          .publish-choice {
            display: flex;
            align-items: center;
            gap: 9px;
            min-height: 40px;
            padding: 7px 9px;
            border-radius: 9px;
            cursor: pointer;
            transition:
              color .18s ease,
              background .18s ease,
              transform .12s ease;
          }

          .publish-choice:hover {
            color: #f4d35e;
            background:
              rgba(
                216,
                170,
                25,
                .08
              );
          }

          .publish-choice:active {
            transform:
              scale(.985);
          }

          .publish-choice input {
            width: 18px;
            height: 18px;
            accent-color:
              #d8aa19;
            cursor: pointer;
          }

          .telegram-note {
            margin:
              8px 0 0;
            color: #8e929b;
            font-size: 11px;
            line-height: 1.6;
          }

          .close-result-panel {
            position: relative;
            margin: 0;
          }

          .close-result-panel > summary {
            list-style: none;
          }

          .close-result-panel > summary::-webkit-details-marker {
            display: none;
          }

          .close-result-panel[open]::before {
            content: "";
            position: fixed;
            inset: 0;
            z-index: 998;
            background: rgba(0,0,0,.66);
            backdrop-filter: blur(3px);
          }

          .close-result-form {
            position: fixed;
            z-index: 999;
            left: 50%;
            top: 50%;
            transform: translate(-50%, -50%);
            width: min(520px, calc(100vw - 32px));
            max-height: 82vh;
            overflow-y: auto;
            box-sizing: border-box;
            padding: 20px;
            border-radius: 16px;
            border: 1px solid rgba(216,170,25,.46);
            background:
              linear-gradient(
                180deg,
                rgba(22,24,29,.995),
                rgba(13,15,19,.995)
              );
            box-shadow:
              0 24px 70px rgba(0,0,0,.72),
              0 0 0 1px rgba(244,211,94,.06);
          }

          .close-result-x {
            position: fixed;
            z-index: 1000;
            width: 34px;
            height: 34px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border-radius: 999px;
            border: 1px solid rgba(255,255,255,.16);
            background: rgba(255,255,255,.07);
            color: #ffffff;
            font-size: 21px;
            font-weight: 1000;
            line-height: 1;
            cursor: pointer;
            transition:
              background .18s ease,
              border-color .18s ease,
              transform .12s ease;
          }

          .close-result-x:hover {
            background: rgba(255,90,90,.16);
            border-color: rgba(255,110,110,.38);
          }

          .close-result-x:active {
            transform: scale(.94);
          }

          .close-result-form h4 {
            margin: 0 0 10px;
            padding-left: 42px;
            color: #f4d35e;
            font-size: 18px;
            font-weight: 1000;
          }

          .close-result-form p {
            margin: 0 0 14px;
            color: #b8bdc6;
            font-size: 12px;
            line-height: 1.8;
          }

          .close-result-form label {
            display: block;
            margin-top: 11px;
            color: #f1f2f4;
            font-size: 13px;
            font-weight: 900;
          }

          .close-result-form input,
          .close-result-form select {
            width: 100% !important;
            min-height: 43px;
            box-sizing: border-box;
          }

          .close-result-form .admin-action-button {
            width: 100%;
            margin-top: 14px;
            min-height: 44px;
          }

          @media (max-width: 600px) {
            .close-result-form {
              width: calc(100vw - 24px);
              max-height: 86vh;
              padding: 16px;
              border-radius: 14px;
            }

            .close-result-form h4 {
              font-size: 16px;
            }
          }

          .result-positive {
            color: #69e58c;
            font-weight: 1000;
          }

          .result-negative {
            color: #ff8a8a;
            font-weight: 1000;
          }

          .result-neutral {
            color: #c8cbd1;
            font-weight: 900;
          }

          .quick-actions {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            align-items: center;
            justify-content:
              flex-start;
          }

          .quick-actions form {
            margin: 0;
          }

          .target-quick-groups {
            flex: 1 1 100%;
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0,1fr));
            gap: 9px;
            margin-top: 4px;
          }

          .target-quick-group {
            min-width: 0;
            padding: 9px;
            border-radius: 11px;
          }

          .target-quick-group.chart {
            border:
              1px solid
              rgba(244,211,94,.27);
            background:
              rgba(216,170,25,.055);
          }

          .target-quick-group.contract {
            border:
              1px solid
              rgba(94,234,179,.25);
            background:
              rgba(54,211,153,.045);
          }

          .target-quick-label {
            display: block;
            margin-bottom: 7px;
            font-size: 11px;
            font-weight: 1000;
          }

          .target-quick-group.chart
          .target-quick-label {
            color: #f4d35e;
          }

          .target-quick-group.contract
          .target-quick-label {
            color: #6ee7b7;
          }

          .target-quick-buttons {
            display: grid;
            grid-template-columns:
              repeat(3, minmax(0,1fr));
            gap: 6px;
          }

          .target-quick-buttons form,
          .target-quick-buttons button {
            width: 100%;
          }

          .target-quick-buttons
          .admin-action-button {
            min-width: 0 !important;
            padding-inline: 7px !important;
            font-size: 10px !important;
            white-space: nowrap;
          }

          @media (
            max-width: 720px
          ) {
            .target-quick-groups {
              grid-template-columns: 1fr;
            }
          }

          .status-pill {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 105px;
            padding: 6px 10px;
            border-radius: 999px;
            font-weight: 800;
            font-size: 12px;
            border:
              1px solid
              transparent;
          }

          .status-green {
            color: #76ee97;
            background:
              rgba(
                60,
                180,
                90,
                .09
              );
            border-color:
              rgba(
                80,
                210,
                115,
                .28
              );
          }

          .status-gold {
            color: #f4d35e;
            background:
              rgba(
                216,
                170,
                25,
                .10
              );
            border-color:
              rgba(
                244,
                211,
                94,
                .30
              );
          }

          .status-red {
            color: #ff8f8f;
            background:
              rgba(
                180,
                40,
                40,
                .11
              );
            border-color:
              rgba(
                255,
                100,
                100,
                .28
              );
          }

          .status-muted {
            color: #c0c3ca;
            background:
              rgba(
                140,
                140,
                140,
                .08
              );
            border-color:
              rgba(
                180,
                180,
                180,
                .18
              );
          }

          .status-waiting {
            color: #ffd84d;
            background:
              rgba(
                216,
                170,
                25,
                .07
              );
            border-color:
              rgba(
                216,
                170,
                25,
                .23
              );
          }


          .risk-pill,
          .expiry-pill {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 118px;
            padding: 6px 10px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 1000;
            line-height: 1.5;
            white-space: nowrap;
          }

          .risk-low {
            color: #86efac;
            background:
              rgba(34,197,94,.10);
            border:
              1px solid
              rgba(74,222,128,.28);
          }

          .risk-medium {
            color: #f4d35e;
            background:
              rgba(216,170,25,.10);
            border:
              1px solid
              rgba(244,211,94,.30);
          }

          .risk-high {
            color: #ff9ca3;
            background:
              rgba(185,45,55,.12);
            border:
              1px solid
              rgba(255,110,120,.32);
          }

          .expiry-safe {
            color: #86efac;
            background:
              rgba(34,197,94,.09);
            border:
              1px solid
              rgba(74,222,128,.24);
          }

          .expiry-caution {
            color: #f4d35e;
            background:
              rgba(216,170,25,.09);
            border:
              1px solid
              rgba(244,211,94,.28);
          }

          .expiry-warning {
            color: #ffbf69;
            background:
              rgba(245,158,11,.10);
            border:
              1px solid
              rgba(251,191,36,.28);
          }

          .expiry-danger {
            color: #ff9ca3;
            background:
              rgba(185,45,55,.12);
            border:
              1px solid
              rgba(255,110,120,.32);
          }

          .expiry-muted {
            color: #b8bcc4;
            background:
              rgba(140,140,140,.08);
            border:
              1px solid
              rgba(180,180,180,.18);
          }

          .trade-favorite-button {
            width: 34px;
            height: 34px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 0;
            border-radius: 9px;
            border:
              1px solid
              rgba(
                244,
                211,
                94,
                .30
              );
            background:
              rgba(
                244,
                211,
                94,
                .055
              );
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

          .trade-favorite-button:hover {
            transform: translateY(-1px);
            background:
              rgba(
                244,
                211,
                94,
                .11
              );
          }

          .trade-favorite-button.active {
            color: #f4d35e;
            background:
              rgba(
                244,
                211,
                94,
                .10
              );
            box-shadow:
              0 0 14px
              rgba(
                244,
                211,
                94,
                .12
              );
          }

          .trade-update-box {
            min-width: 260px;
            max-width: 360px;
            margin: 0 auto;
            text-align: right;
          }

          .trade-update-latest {
            height: 220px;
            padding: 10px 11px;
            display: flex;
            flex-direction: column;
            box-sizing: border-box;
            border-radius: 11px;
            border: 1px solid rgba(244,211,94,.24);
            background: rgba(216,170,25,.055);
          }

          .trade-update-latest-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            margin-bottom: 7px;
          }

          .trade-update-latest-head strong {
            color: #f4d35e;
            font-size: 12px;
          }

          .trade-update-date {
            color: #aeb3bc;
            font-size: 10px;
            font-weight: 800;
            white-space: nowrap;
          }

          .trade-update-text {
            flex: 1 1 auto;
            min-height: 0;
            overflow-y: auto;
            overflow-x: hidden;
            padding-inline-end: 6px;
            color: #f1f2f4;
            font-size: 12px;
            line-height: 1.75;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
            scrollbar-width: thin;
            scrollbar-color:
              rgba(185,154,85,.72)
              rgba(255,255,255,.045);
          }

          .trade-update-text::-webkit-scrollbar {
            width: 7px;
          }

          .trade-update-text::-webkit-scrollbar-track {
            background: rgba(255,255,255,.035);
            border-radius: 999px;
          }

          .trade-update-text::-webkit-scrollbar-thumb {
            background: rgba(185,154,85,.72);
            border-radius: 999px;
          }

          .trade-update-text::-webkit-scrollbar-thumb:hover {
            background: rgba(215,188,114,.90);
          }

          .trade-update-actions {
            display: flex;
            gap: 6px;
            flex-wrap: wrap;
            margin-top: 8px;
          }

          .trade-update-panel {
            margin-top: 8px;
            border-radius: 10px;
            border: 1px solid rgba(255,255,255,.08);
            background: #101217;
            padding: 9px;
          }

          .trade-update-panel > summary {
            list-style: none;
            cursor: pointer;
            color: #f4d35e;
            font-size: 11px;
            font-weight: 900;
          }

          .trade-update-panel > summary::-webkit-details-marker {
            display: none;
          }

          .trade-update-history {
            display: grid;
            gap: 7px;
            margin-top: 9px;
          }

          .trade-update-history-item {
            padding: 8px 9px;
            border-radius: 9px;
            border: 1px solid rgba(255,255,255,.065);
            background: rgba(255,255,255,.025);
          }

          .trade-update-history-item time {
            display: block;
            margin-bottom: 5px;
            color: #9fa4ad;
            font-size: 10px;
            font-weight: 800;
          }

          .trade-update-history-item p {
            margin: 0;
            color: #e8eaed;
            font-size: 11px;
            line-height: 1.7;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
          }

          .trade-update-add textarea {
            width: 100%;
            box-sizing: border-box;
            min-height: 88px;
            margin-top: 9px;
            padding: 9px;
            resize: vertical;
            border-radius: 9px;
            border: 1px solid #4a3b20;
            background: #0d0f13;
            color: #fff;
            font: inherit;
            line-height: 1.7;
          }

          .trade-update-add textarea:focus {
            outline: none;
            border-color: #d8aa19;
            box-shadow: 0 0 0 3px rgba(216,170,25,.08);
          }

          .trade-update-legacy {
            margin-top: 8px;
            padding: 8px 9px;
            border-radius: 9px;
            border: 1px dashed rgba(180,180,180,.18);
            background: rgba(140,140,140,.045);
          }

          .trade-update-legacy strong {
            display: block;
            margin-bottom: 4px;
            color: #b8bcc4;
            font-size: 10px;
          }

          .trade-update-legacy p {
            margin: 0;
            color: #d5d8dd;
            font-size: 11px;
            line-height: 1.7;
            white-space: pre-wrap;
          }

          .trade-table-wrap {
            overflow-x: auto;
            border-radius: 12px;
          }

          .trade-table {
            width: 100%;
            border-collapse:
              collapse;
            min-width: 2300px;
            text-align: center;
          }

          .trade-table td {
            padding: 12px 8px;
            border-bottom:
              1px solid
              rgba(
                255,
                255,
                255,
                .06
              );
          }

          .trade-table tbody tr {
            transition:
              background .18s ease,
              transform .12s ease;
          }

          .trade-table tbody
          tr:hover {
            background:
              rgba(
                216,
                170,
                25,
                .035
              );
          }

          .chart-thumb {
            display: block;
            width: 86px;
            height: 58px;
            margin: 0 auto;
            object-fit: cover;
            border-radius: 8px;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .35
              );
            transition:
              transform .16s ease,
              box-shadow .16s ease,
              border-color .16s ease;
          }

          .chart-thumb:hover {
            transform:
              scale(1.08);
            border-color:
              #f4d35e;
            box-shadow:
              0 6px 18px
              rgba(
                216,
                170,
                25,
                .15
              );
          }

          .channel-badges {
            display: flex;
            flex-wrap: wrap;
            justify-content: center;
            gap: 5px;
          }

          .channel-badge {
            padding: 4px 7px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 800;
            white-space: nowrap;
          }

          .channel-site {
            color: #8ff0aa;
            background:
              rgba(
                60,
                180,
                90,
                .10
              );
            border:
              1px solid
              rgba(
                80,
                210,
                115,
                .22
              );
          }

          .channel-telegram {
            color: #8fd8ff;
            background:
              rgba(
                50,
                140,
                210,
                .10
              );
            border:
              1px solid
              rgba(
                80,
                170,
                230,
                .22
              );
          }

          .channel-off {
            color: #999da5;
            background:
              rgba(
                130,
                130,
                130,
                .06
              );
            border:
              1px solid
              rgba(
                160,
                160,
                160,
                .14
              );
          }

          .admin-action-button,
          .admin-action-summary {
            transition:
              transform .12s ease,
              filter .18s ease,
              box-shadow .18s ease,
              opacity .18s ease;
          }

          .admin-action-button:hover:not(:disabled),
          .admin-action-summary:hover {
            filter:
              brightness(1.14);
            transform:
              translateY(-1px);
            box-shadow:
              0 6px 18px
              rgba(
                216,
                170,
                25,
                .18
              );
          }

          .admin-action-button:active:not(:disabled),
          .admin-action-summary:active {
            transform:
              translateY(1px)
              scale(.96);
            filter:
              brightness(.88);
          }

          .admin-action-button:disabled {
            opacity: .62;
            cursor:
              not-allowed
              !important;
            transform: none;
            box-shadow: none;
          }

          .admin-action-button.is-pending {
            animation:
              adminButtonPulse
              .9s ease-in-out
              infinite alternate;
          }

          @keyframes adminButtonPulse {
            from {
              opacity: .62;
            }

            to {
              opacity: .9;
            }
          }

          .expiry-field {
            min-width: 0 !important;
          }

          .date-input-wrap {
            position: relative;
            width: 100%;
            min-width: 0;
          }

          .contract-expiry-input {
            width: 100% !important;
            max-width: 100% !important;
            min-width: 0 !important;
            min-inline-size: 0 !important;
            height: 41px !important;
            min-height: 41px !important;
            margin-top: 6px !important;
            padding: 11px !important;
            padding-inline-end: 42px !important;
            box-sizing: border-box !important;
            background: #0d0f13 !important;
            color: #ffffff !important;
            border: 1px solid #4a3b20 !important;
            border-radius: 9px !important;
            font: inherit !important;
            line-height: normal !important;
            appearance: none;
            -webkit-appearance: none;
            color-scheme: dark;
          }

          .contract-expiry-input::-webkit-calendar-picker-indicator {
            position: absolute;
            inset-inline-end: 10px;
            width: 22px;
            height: 22px;
            margin: 0;
            padding: 0;
            opacity: 0;
            cursor: pointer;
          }

          .date-calendar-icon {
            position: absolute;
            inset-inline-end: 12px;
            top: calc(50% + 3px);
            transform: translateY(-50%);
            width: 19px;
            height: 19px;
            color: #e5e7eb;
            pointer-events: none;
            opacity: .95;
          }

          .date-calendar-icon svg {
            display: block;
            width: 100%;
            height: 100%;
            stroke: currentColor;
          }

          .visibility-help {
            margin: 8px 0 0;
            color: #c3c7cf;
            font-size: 11px;
            line-height: 1.7;
          }

          .visibility-state {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            min-width: 118px;
            padding: 5px 8px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 900;
            white-space: nowrap;
          }

          .visibility-state.visible {
            color: #8ff0aa;
            background: rgba(60,180,90,.10);
            border: 1px solid rgba(80,210,115,.22);
          }

          .visibility-state.hidden {
            color: #c9ccd2;
            background: rgba(130,130,130,.07);
            border: 1px solid rgba(180,180,180,.16);
          }

          .visibility-action {
            margin-top: 7px;
          }

          @media (
            max-width: 900px
          ) {
            .manage-trades-page {
              padding: 18px;
            }

            .trades-hero {
              align-items: stretch;
              flex-direction: column;
            }

            .trades-count {
              width: 100%;
              box-sizing:
                border-box;
            }

            .trade-media-grid {
              grid-template-columns:
                1fr;
            }

            .new-targets-wrap {
              grid-template-columns: 1fr;
            }
          }

          @media (
            max-width: 600px
          ) {
            .manage-trades-page {
              padding: 14px;
            }

            .trade-card {
              padding: 15px;
              border-radius: 13px;
            }

            .trade-form-grid {
              grid-template-columns:
                1fr;
            }

            .new-targets-grid {
              grid-template-columns:
                repeat(2, minmax(0, 1fr));
            }

            .quick-actions {
              display: grid;
              grid-template-columns:
                repeat(
                  2,
                  minmax(
                    0,
                    1fr
                  )
                );
            }

            .quick-actions form,
            .quick-actions button {
              width: 100%;
            }
          }
        `}</style>

        <div className="trades-hero">
          <div>
            <h2>
              🚀 إدارة الصفقات
            </h2>

            <p>
              إطلاق الصفقات
              وتحديث أهدافها
              وحالتها وإدارة
              نشرها وصورة
              الشارت من مكان
              واحد.
            </p>
          </div>

          <div
            style={{
              display: "flex",
              gap: 10,
              alignItems: "stretch",
              flexWrap: "wrap",
            }}
          >
            <a
              href="/admin/manage-trades/trash"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                minWidth: 140,
                padding: "12px 16px",
                borderRadius: 14,
                border:
                  "1px solid rgba(255,100,100,.28)",
                background:
                  "rgba(180,40,40,.08)",
                color: "#ff9b9b",
                fontWeight: 900,
                textDecoration: "none",
              }}
            >
              🗑 المحذوفات
            </a>

            <div className="trades-count">
              <span>
                إجمالي الصفقات
                المعروضة
              </span>

              <strong>
                {trades?.length ||
                  0}
              </strong>
            </div>
          </div>
        </div>

        {resolvedSearchParams.note_saved ===
        "1" ? (
          <div
            style={{
              marginBottom: 14,
              padding: "11px 13px",
              borderRadius: 11,
              border:
                "1px solid rgba(80,210,115,.30)",
              background:
                "rgba(60,180,90,.09)",
              color: "#8ff0aa",
              fontWeight: 900,
            }}
          >
            ✅ تم حفظ تحديث الصفقة بنجاح.
          </div>
        ) : null}

        {resolvedSearchParams.note_error ? (
          <div
            style={{
              marginBottom: 14,
              padding: "11px 13px",
              borderRadius: 11,
              border:
                "1px solid rgba(255,100,100,.30)",
              background:
                "rgba(180,40,40,.09)",
              color: "#ff9b9b",
              fontWeight: 900,
            }}
          >
            ❌ تعذر حفظ تحديث الصفقة. لم تتعطل الصفحة؛ يُرجى مراجعة سجل Vercel إذا استمرت المشكلة.
          </div>
        ) : null}

        <div style={{ marginBottom: 18 }}>
          <QuickScalpForm
            lookupAction={getQuickScalpCompany}
            publishAction={createQuickScalp}
            supportResistanceAction={addSupportResistance}
          />
        </div>

        <div className="trade-card">
          <h3>
            📝 إعداد صفقة جديدة
          </h3>

          <form action={createTrade}>
            <ScalpRiskDefault />
            <AssetTypeFields />
            <div className="trade-form-grid">
              <label>
                رمز الشركة *
                <input
                  name="symbol"
                  placeholder="NVDA"
                  required
                  style={
                    inputStyle
                  }
                />
              </label>

              <label>
                اسم الشركة بالعربي
                <div className="trade-auto-company-name">
                  يُحدد تلقائيًا من رمز الشركة بعد حفظ الصفقة
                </div>
              </label>

              <label>
                نوع الأداة *
                <select
                  name="asset_type"
                  defaultValue="option"
                  style={
                    inputStyle
                  }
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
                  style={
                    inputStyle
                  }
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
                  style={
                    inputStyle
                  }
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
                الاسترايك Strike
                <input
                  name="strike_price"
                  type="number"
                  step="0.01"
                  placeholder="220"
                  style={
                    inputStyle
                  }
                />
              </label>

              <label className="expiry-field">
                تاريخ الانتهاء

                <div className="date-input-wrap">
                  <input
                    name="expiration_date"
                    type="date"
                    className="contract-expiry-input"
                    style={
                      inputStyle
                    }
                  />

                  <span
                    className="date-calendar-icon"
                    aria-hidden="true"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <path
                        d="M7 3v3M17 3v3M4.5 9.5h15M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </div>
              </label>

              <label>
                مستوى المخاطرة
                <select
                  name="risk_level"
                  defaultValue="high"
                  style={
                    inputStyle
                  }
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
                سعر الدخول ($)
                <input
                  name="entry_price"
                  type="number"
                  step="0.01"
                  placeholder="2.20"
                  style={
                    inputStyle
                  }
                />
              </label>

              <label>
                سعر شراء عقد الأوبشن الفعلي
                <input
                  name="option_entry_price"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="مثال: 2.00"
                  style={
                    inputStyle
                  }
                />
              </label>

              <label>
                الكمية
                <input
                  name="quantity"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="عدد الأسهم أو العقود"
                  style={
                    inputStyle
                  }
                />
              </label>

              <label>
                منطقة الدخول ($)
                <input
                  name="entry_zone"
                  placeholder="2.10 - 2.20"
                  style={
                    inputStyle
                  }
                />
              </label>

              <label>
                سعر دخول الشارت
                <input
                  name="chart_entry_price"
                  type="number"
                  step="0.01"
                  placeholder="مثال: 220"
                  style={
                    inputStyle
                  }
                />
              </label>

              <label>
                منطقة دخول الشارت
                <input
                  name="chart_entry_zone"
                  placeholder="مثال: 218 - 220"
                  style={
                    inputStyle
                  }
                />
              </label>

              <label>
                🟢 الدعم
                <input
                  name="support_levels"
                  placeholder="مثال: 690 / 680"
                  style={
                    inputStyle
                  }
                />
              </label>

              <label>
                🔴 المقاومة
                <input
                  name="resistance_levels"
                  placeholder="مثال: 710 / 720"
                  style={
                    inputStyle
                  }
                />
              </label>

<div className="new-targets-wrap">
                <div className="new-targets-box">
                  <h4>🎯 أهداف الشارت الجديدة</h4>
                  <p>
                    أسعار أهداف السهم أو الأصل على الشارت — من 1 إلى 6.
                  </p>

                  <div className="new-targets-grid">
                  <label>
                    هدف الشارت الأول
                    <input
                      name="chart_target_1"
                      type="number"
                      step="0.01"
                      placeholder="اختياري"
                      style={smallInputStyle}
                    />
                  </label>
                  <label>
                    هدف الشارت الثاني
                    <input
                      name="chart_target_2"
                      type="number"
                      step="0.01"
                      placeholder="اختياري"
                      style={smallInputStyle}
                    />
                  </label>
                  <label>
                    هدف الشارت الثالث
                    <input
                      name="chart_target_3"
                      type="number"
                      step="0.01"
                      placeholder="اختياري"
                      style={smallInputStyle}
                    />
                  </label>
                  <label>
                    هدف الشارت الرابع
                    <input
                      name="chart_target_4"
                      type="number"
                      step="0.01"
                      placeholder="اختياري"
                      style={smallInputStyle}
                    />
                  </label>
                  <label>
                    هدف الشارت الخامس
                    <input
                      name="chart_target_5"
                      type="number"
                      step="0.01"
                      placeholder="اختياري"
                      style={smallInputStyle}
                    />
                  </label>
                  <label>
                    هدف الشارت السادس
                    <input
                      name="chart_target_6"
                      type="number"
                      step="0.01"
                      placeholder="اختياري"
                      style={smallInputStyle}
                    />
                  </label>
                  </div>
                </div>

                <div className="new-targets-box">
                  <h4>💰 أهداف العقد الجديدة</h4>
                  <p>
                    أسعار أهداف عقد الأوبشن — من 1 إلى 6. تُترك فارغة لصفقات الأسهم.
                  </p>
                  <ContractTargetsAutofill />

                  <div className="new-targets-grid">
                  <label>
                    هدف العقد الأول
                    <input
                      name="contract_target_1"
                      type="number"
                      step="0.01"
                      placeholder="اختياري"
                      style={smallInputStyle}
                    />
                  </label>
                  <label>
                    هدف العقد الثاني
                    <input
                      name="contract_target_2"
                      type="number"
                      step="0.01"
                      placeholder="اختياري"
                      style={smallInputStyle}
                    />
                  </label>
                  <label>
                    هدف العقد الثالث
                    <input
                      name="contract_target_3"
                      type="number"
                      step="0.01"
                      placeholder="اختياري"
                      style={smallInputStyle}
                    />
                  </label>
                  <label>
                    هدف العقد الرابع
                    <input
                      name="contract_target_4"
                      type="number"
                      step="0.01"
                      placeholder="اختياري"
                      style={smallInputStyle}
                    />
                  </label>
                  <label>
                    هدف العقد الخامس
                    <input
                      name="contract_target_5"
                      type="number"
                      step="0.01"
                      placeholder="اختياري"
                      style={smallInputStyle}
                    />
                  </label>
                  <label>
                    هدف العقد السادس
                    <input
                      name="contract_target_6"
                      type="number"
                      step="0.01"
                      placeholder="اختياري"
                      style={smallInputStyle}
                    />
                  </label>
                  </div>
                </div>
              </div>

              <label>
                وقف الخسارة ($)
                <input
                  name="stop_loss"
                  type="number"
                  step="0.01"
                  placeholder="1.80"
                  style={
                    inputStyle
                  }
                />
              </label>

              <label>
                🎯 نسبة النجاح المتوقعة
                <input
                  name="expected_success_rate"
                  type="number"
                  min="20"
                  max="100"
                  step="1"
                  list="success-rate-options"
                  placeholder="مثال: 70"
                  style={
                    inputStyle
                  }
                />
                <datalist id="success-rate-options">
                  <option value="20" />
                  <option value="30" />
                  <option value="40" />
                  <option value="50" />
                  <option value="60" />
                  <option value="70" />
                  <option value="80" />
                  <option value="90" />
                  <option value="100" />
                </datalist>
              </label>

              <label>
                📈 متوسط الربح المتوقع
                <input
                  name="expected_profit"
                  list="expected-profit-options"
                  placeholder="مثال: 10% أو 100%+"
                  style={
                    inputStyle
                  }
                />
                <datalist id="expected-profit-options">
                  <option value="5%" />
                  <option value="10%" />
                  <option value="15%" />
                  <option value="20%" />
                  <option value="25%" />
                  <option value="50%" />
                  <option value="75%" />
                  <option value="100%" />
                  <option value="100%+" />
                  <option value="200%" />
                  <option value="300%" />
                </datalist>
              </label>

              <label>
                صلاحية الدخول
                <select
                  name="entry_valid_minutes"
                  defaultValue="60"
                  style={
                    inputStyle
                  }
                >
                  <option value="30">نصف ساعة</option>
                  <option value="60">ساعة</option>
                  <option value="90">ساعة ونصف</option>
                  <option value="120">ساعتين</option>
                  <option value="manual">يدوي (بدون انتهاء تلقائي)</option>
                </select>
                <small style={{ opacity: 0.75 }}>
                  تصبح «غير صالحة للدخول» بعد المدة أو عند تحقق الهدف الأول، أيهما أسبق.
                </small>
              </label>

              <label>
                حالة الصفقة
                <select
                  name="status"
                  defaultValue="waiting"
                  style={
                    inputStyle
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

                  <option value="average_adjustment">
                    تعديل المتوسط
                  </option>

                  <option value="target1">
                    تحقق الهدف الأول ($)
                  </option>

                  <option value="target2">
                    تحقق الهدف الثاني ($)
                  </option>

                  <option value="target3">
                    تحقق الهدف الثالث ($)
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

            <div className="trade-media-grid">
              <TradeChartUpload
                userId={user.id}
                label="🏢 شعار الشركة — يُضاف تلقائياً إذا سبق رفعه"
                fieldName="company_logo_path"
                folder="company-logos"
                itemName="شعار الشركة"
              />

              <TradeChartUpload
                userId={user.id}
                label="📊 صورة الشارت"
                fieldName="chart_image_path"
                folder="charts"
                itemName="صورة الشارت"
              />

              <TradeChartUpload
                userId={user.id}
                label="🧾 صورة عقد الأوبشن"
                fieldName="contract_image_path"
                folder="contracts"
                itemName="صورة العقد"
              />

              <ContractCardMaker />

              <div className="publish-box">
                <strong>
                  خيارات إضافية
                </strong>

                <label className="publish-choice">
                  <input
                    type="checkbox"
                    name="send_to_telegram"
                    defaultChecked
                  />

                  <span>
                    ✈️ إرسال إلى Telegram
                  </span>
                </label>

                <p className="visibility-help">
                  💾 يُستخدم زر «حفظ كمسودة»
                  إذا كانت الصفقة ما زالت تحت
                  التجهيز (المسودة لا تُرسل إلى
                  Telegram)، أو زر «نشر الصفقة»
                  لإظهارها للمتدربين مباشرة.
                </p>

                <p className="telegram-note">
                  ✈️ Telegram مستقل عن ظهور
                  الصفقة داخل المنصة.
                </p>
              </div>
            </div>

            <label className="trade-notes-label">
              الملاحظات

              <textarea
                name="notes"
                placeholder="مثال: انتباه، الشركة عند مقاومة..."
                rows={4}
                style={{
                  ...inputStyle,
                  resize:
                    "vertical",
                }}
              />
            </label>

            <SubmitTradeButton />
          </form>
        </div>

        {trades &&
        trades.length > 0 ? (
          <div className="trade-card">
            <h3>
              🎛️ التحكم بالصفقة باستخدام ID
            </h3>

            <p
              style={{
                color: "#aeb1b8",
                marginTop: -4,
                marginBottom: 14,
                lineHeight: 1.8,
              }}
            >
              يُرجى إدخال ID الصفقة أولًا. جميع أزرار المتابعة والأهداف والخروج أدناه ستعمل على هذه الصفقة فقط.
            </p>

            <form
              method="get"
              action="/admin/manage-trades"
              style={{
                display: "grid",
                gridTemplateColumns:
                  "minmax(180px, 320px) auto",
                gap: 10,
                alignItems: "end",
                maxWidth: 560,
                marginBottom: 16,
              }}
            >
              <label
                style={{
                  color: "#f0f0f0",
                  fontSize: 14,
                  fontWeight: 800,
                }}
              >
                ID الصفقة
                <input
                  name="control_trade_id"
                  type="number"
                  min="1"
                  required
                  defaultValue={
                    selectedControlTradeId
                  }
                  placeholder="مثال: 40"
                  style={inputStyle}
                />
              </label>

              <button
                type="submit"
                style={{
                  minHeight: 42,
                  padding: "10px 20px",
                  borderRadius: 9,
                  border:
                    "1px solid #8a6d20",
                  background:
                    "linear-gradient(180deg,#d8aa19,#a77d0c)",
                  color: "#111",
                  fontWeight: 1000,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                🔎 عرض الصفقة
              </button>
            </form>

            {selectedControlTradeId &&
            !selectedControlTrade ? (
              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: 11,
                  border:
                    "1px solid rgba(255,100,100,.28)",
                  background:
                    "rgba(180,40,40,.08)",
                  color: "#ff9b9b",
                  fontWeight: 900,
                }}
              >
                لم يتم العثور على صفقة ظاهرة بهذا الـ ID ضمن آخر 50 صفقة.
              </div>
            ) : null}

            {selectedControlTrade ? (
              <div
                style={{
                  border:
                    "1px solid rgba(216,170,25,.24)",
                  borderRadius: 14,
                  background:
                    "rgba(255,255,255,.018)",
                  overflow: "visible",
                }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(125px, 1fr))",
                    gap: 1,
                    background:
                      "rgba(255,255,255,.055)",
                    borderRadius: 13,
                    overflow: "hidden",
                  }}
                >
                  {[
                    {
                      label: "الرمز",
                      value:
                        selectedControlTrade.symbol,
                    },
                    {
                      label: "ID",
                      value: `#${selectedControlTrade.id}`,
                    },
                    {
                      label: "النوع",
                      value:
                        selectedControlTrade.asset_type ===
                        "option"
                          ? selectedControlTrade.option_type ===
                            "put"
                            ? "PUT"
                            : "CALL"
                          : "سهم",
                    },
                    {
                      label: "الاسترايك",
                      value:
                        selectedControlTrade.strike_price ??
                        "—",
                    },
                    {
                      label: "الانتهاء",
                      value:
                        selectedControlTrade.expiration_date ||
                        "—",
                    },
                    {
                      label: "الحالة",
                      value: statusLabel(
                        selectedControlTrade.status
                      ),
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      style={{
                        padding: "12px 10px",
                        background: "#111318",
                        textAlign: "center",
                      }}
                    >
                      <div
                        style={{
                          color: "#979ca5",
                          fontSize: 10,
                          fontWeight: 800,
                          marginBottom: 5,
                        }}
                      >
                        {item.label}
                      </div>
                      <strong
                        style={{
                          color:
                            item.label === "ID"
                              ? "#f4d35e"
                              : "#fff",
                          fontSize: 14,
                        }}
                      >
                        {String(item.value)}
                      </strong>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                    alignItems: "center",
                    padding: "14px 14px 4px",
                  }}
                >
                  <form action={toggleTradeVisibility}>
                    <input
                      type="hidden"
                      name="trade_id"
                      value={selectedControlTrade.id}
                    />
                    <AdminActionButton
                      variant={
                        selectedControlTrade.send_to_site
                          ? "warning"
                          : "success"
                      }
                      pendingText={
                        selectedControlTrade.send_to_site
                          ? "جاري الإخفاء..."
                          : "جاري الإظهار..."
                      }
                    >
                      {selectedControlTrade.send_to_site
                        ? "🙈 إخفاء عن الأعضاء"
                        : "👁️ إظهار للأعضاء"}
                    </AdminActionButton>
                  </form>

                  <form action={updateTradeStatus}>
                    <input
                      type="hidden"
                      name="trade_id"
                      value={selectedControlTrade.id}
                    />
                    <input
                      type="hidden"
                      name="status"
                      value="waiting"
                    />
                    <AdminActionButton
                      variant="warning"
                      pendingText="جاري التحديث..."
                    >
                      👀 مراقبة
                    </AdminActionButton>
                  </form>

                  <form action={updateTradeStatus}>
                    <input
                      type="hidden"
                      name="trade_id"
                      value={selectedControlTrade.id}
                    />
                    <input
                      type="hidden"
                      name="status"
                      value="average_adjustment"
                    />
                    <AdminActionButton
                      variant="gold"
                      pendingText="جاري التحديث..."
                    >
                      ⚖️ تعديل المتوسط
                    </AdminActionButton>
                  </form>

                  <form action={updateTradeStatus}>
                    <input
                      type="hidden"
                      name="trade_id"
                      value={selectedControlTrade.id}
                    />
                    <input
                      type="hidden"
                      name="status"
                      value="entered"
                    />
                    <AdminActionButton
                      variant="success"
                      pendingText="جاري التحديث..."
                    >
                      🟢 دخول
                    </AdminActionButton>
                  </form>

                  {selectedControlTrade.asset_type === "option" &&
                  selectedControlTrade.status === "closed" ? (
                    <form action={sendClosedTradeProfitCard}>
                      <input
                        type="hidden"
                        name="trade_id"
                        value={selectedControlTrade.id}
                      />
                      <AdminActionButton
                        variant="success"
                        pendingText="جاري إرسال البطاقة..."
                      >
                        💰 إرسال بطاقة الربح للتليجرام
                      </AdminActionButton>
                    </form>
                  ) : null}

                  <QuickExit
                    tradeId={selectedControlTrade.id}
                    symbol={selectedControlTrade.symbol}
                    entryPrice={
                      Number(
                        selectedControlTrade.option_entry_price ??
                          selectedControlTrade.entry_price
                      ) || null
                    }
                    isOption={
                      selectedControlTrade.asset_type === "option"
                    }
                    action={closeTradeWithResult}
                    isQuickContract={
                      selectedControlTrade.asset_type === "option" &&
                      selectedControlTrade.trading_style === "scalp"
                    }
                    optionType={selectedControlTrade.option_type}
                    strikePrice={selectedControlTrade.strike_price}
                    expirationDate={selectedControlTrade.expiration_date}
                    quantity={selectedControlTrade.quantity}
                    lookupAction={getQuickScalpCompany}
                  />

                  <SupportResistanceCard
                    tradeId={selectedControlTrade.id}
                    symbol={selectedControlTrade.symbol}
                    optionType={
                      selectedControlTrade.asset_type === "option"
                        ? selectedControlTrade.option_type
                        : null
                    }
                    strikePrice={
                      selectedControlTrade.asset_type === "option"
                        ? selectedControlTrade.strike_price
                        : null
                    }
                    expirationDate={
                      selectedControlTrade.asset_type === "option"
                        ? selectedControlTrade.expiration_date
                        : null
                    }
                    logoUrl={
                      selectedControlTrade.company_logo_path
                        ? signedUrlMap.get(
                            selectedControlTrade.company_logo_path
                          ) || null
                        : null
                    }
                    action={addSupportResistance}
                  />

                  <details className="close-result-panel">
                    <summary
                      className="admin-action-summary"
                      style={{
                        cursor: "pointer",
                        background: "#3b3012",
                        color: "#ffd84d",
                        border: "1px solid #75601f",
                        borderRadius: 8,
                        padding: "8px 15px",
                        whiteSpace: "nowrap",
                        fontWeight: 900,
                      }}
                    >
                      🚪 خروج
                    </summary>

                    <form
                      action={closeTradeWithResult}
                      className="close-result-form"
                    >
                      <DetailsCloseButton className="close-result-x" />
                      <h4>
                        🚪 تسجيل نتيجة الخروج — {selectedControlTrade.symbol} #{selectedControlTrade.id}
                      </h4>
                      <p>
                        سيتم إغلاق هذه الصفقة فقط حسب الـ ID الظاهر.
                      </p>

                      <input
                        type="hidden"
                        name="trade_id"
                        value={selectedControlTrade.id}
                      />
                      <input
                        type="hidden"
                        name="status"
                        value="closed"
                      />

                      {selectedControlTrade.asset_type ===
                      "option" ? (
                        <label>
                          سعر شراء العقد الفعلي
                          <input
                            name="option_entry_price"
                            type="number"
                            min="0.01"
                            step="0.01"
                            required
                            defaultValue={
                              selectedControlTrade.option_entry_price ??
                              ""
                            }
                            style={smallInputStyle}
                          />
                        </label>
                      ) : null}

                      <label>
                        سعر الخروج الفعلي *
                        <input
                          name="actual_exit_price"
                          type="number"
                          min="0.01"
                          step="0.01"
                          required
                          style={smallInputStyle}
                        />
                      </label>

                      <label>
                        الكمية
                        <input
                          name="quantity"
                          type="number"
                          min="0.01"
                          step="0.01"
                          defaultValue={
                            selectedControlTrade.quantity ??
                            ""
                          }
                          style={smallInputStyle}
                        />
                      </label>

                      <label>
                        سبب الإغلاق
                        <select
                          name="close_reason"
                          defaultValue="manual"
                          style={smallInputStyle}
                        >
                          <option value="manual">
                            خروج يدوي
                          </option>
                          <option value="target">
                            تحقق هدف
                          </option>
                          <option value="plan_end">
                            انتهاء الخطة
                          </option>
                        </select>
                      </label>

                      <AdminActionButton
                        variant="warning"
                        pendingText="جاري حساب النتيجة..."
                        fullWidth
                        style={{ marginTop: 12 }}
                      >
                        🚪 تأكيد خروج #{selectedControlTrade.id}
                      </AdminActionButton>
                    </form>
                  </details>

                  <details className="close-result-panel">
                    <summary
                      className="admin-action-summary"
                      style={{
                        cursor: "pointer",
                        background: "#3a1216",
                        color: "#ff9a9a",
                        border: "1px solid #74323a",
                        borderRadius: 8,
                        padding: "8px 15px",
                        whiteSpace: "nowrap",
                        fontWeight: 900,
                      }}
                    >
                      🛑 وقف خسارة
                    </summary>

                    <form
                      action={closeTradeWithResult}
                      className="close-result-form"
                    >
                      <DetailsCloseButton className="close-result-x" />
                      <h4>
                        🛑 وقف خسارة — {selectedControlTrade.symbol} #{selectedControlTrade.id}
                      </h4>
                      <p>
                        سيتم تطبيق وقف الخسارة على هذه الصفقة فقط.
                      </p>

                      <input
                        type="hidden"
                        name="trade_id"
                        value={selectedControlTrade.id}
                      />
                      <input
                        type="hidden"
                        name="status"
                        value="stopped"
                      />
                      <input
                        type="hidden"
                        name="close_reason"
                        value="stop_loss"
                      />

                      {selectedControlTrade.asset_type ===
                      "option" ? (
                        <label>
                          سعر شراء العقد الفعلي
                          <input
                            name="option_entry_price"
                            type="number"
                            min="0.01"
                            step="0.01"
                            required
                            defaultValue={
                              selectedControlTrade.option_entry_price ??
                              ""
                            }
                            style={smallInputStyle}
                          />
                        </label>
                      ) : null}

                      <label>
                        سعر الخروج الفعلي *
                        <input
                          name="actual_exit_price"
                          type="number"
                          min="0.01"
                          step="0.01"
                          required
                          style={smallInputStyle}
                        />
                      </label>

                      <label>
                        الكمية
                        <input
                          name="quantity"
                          type="number"
                          min="0.01"
                          step="0.01"
                          defaultValue={
                            selectedControlTrade.quantity ??
                            ""
                          }
                          style={smallInputStyle}
                        />
                      </label>

                      <AdminActionButton
                        variant="danger"
                        pendingText="جاري حساب النتيجة..."
                        fullWidth
                        style={{ marginTop: 12 }}
                      >
                        🛑 تأكيد وقف #{selectedControlTrade.id}
                      </AdminActionButton>
                    </form>
                  </details>
                </div>

                <div
                  className="target-quick-groups"
                  style={{
                    padding: "10px 14px 14px",
                  }}
                >
                  <div className="target-quick-group chart">
                    <span className="target-quick-label">
                      🎯 أهداف الشارت
                    </span>

                    <div className="target-quick-buttons">
                      {[
                        ["chart_target1","🎯 شارت 1",selectedControlTrade.chart_target_1_hit_at],
                        ["chart_target2","🎯 شارت 2",selectedControlTrade.chart_target_2_hit_at],
                        ["chart_target3","🎯🏆 شارت 3",selectedControlTrade.chart_target_3_hit_at],
                        ["chart_target4","🎯🚀 شارت 4",selectedControlTrade.chart_target_4_hit_at],
                        ["chart_target5","🎯✈️ شارت 5",selectedControlTrade.chart_target_5_hit_at],
                        ["chart_target6","🎯🔥 شارت 6",selectedControlTrade.chart_target_6_hit_at],
                      ].map(([type, label, hit]) => (
                        <form
                          key={String(type)}
                          action={updateTradeTargetAchievement}
                        >
                          <input
                            type="hidden"
                            name="trade_id"
                            value={selectedControlTrade.id}
                          />
                          <input
                            type="hidden"
                            name="target_alert_type"
                            value={String(type)}
                          />
                          <AdminActionButton
                            variant={hit ? "success" : "gold"}
                            pendingText="جاري التسجيل..."
                          >
                            {hit ? `✅ ${String(label)}` : String(label)}
                          </AdminActionButton>
                        </form>
                      ))}
                    </div>
                  </div>

                  {selectedControlTrade.asset_type ===
                  "option" ? (
                    <div className="target-quick-group contract">
                      <span className="target-quick-label">
                        💰 أهداف العقد
                      </span>

                      <div className="target-quick-buttons">
                        {[
                          ["contract_target1","💰 عقد 1",selectedControlTrade.contract_target_1_hit_at],
                          ["contract_target2","💰 عقد 2",selectedControlTrade.contract_target_2_hit_at],
                          ["contract_target3","💰🏆 عقد 3",selectedControlTrade.contract_target_3_hit_at],
                          ["contract_target4","💰🚀 عقد 4",selectedControlTrade.contract_target_4_hit_at],
                          ["contract_target5","💰✈️ عقد 5",selectedControlTrade.contract_target_5_hit_at],
                          ["contract_target6","💰🔥 عقد 6",selectedControlTrade.contract_target_6_hit_at],
                        ].map(([type, label, hit]) => (
                          <form
                            key={String(type)}
                            action={updateTradeTargetAchievement}
                          >
                            <input
                              type="hidden"
                              name="trade_id"
                              value={selectedControlTrade.id}
                            />
                            <input
                              type="hidden"
                              name="target_alert_type"
                              value={String(type)}
                            />
                            <AdminActionButton
                              variant={hit ? "success" : "gold"}
                              pendingText="جاري التسجيل..."
                            >
                              {hit ? `✅ ${String(label)}` : String(label)}
                            </AdminActionButton>
                          </form>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              <div
                style={{
                  padding: "13px 14px",
                  borderRadius: 11,
                  border:
                    "1px dashed rgba(216,170,25,.25)",
                  background:
                    "rgba(216,170,25,.035)",
                  color: "#c7cbd2",
                  lineHeight: 1.8,
                }}
              >
                يُرجى كتابة ID الصفقة ثم الضغط على «عرض الصفقة».
              </div>
            )}
          </div>
        ) : null}

        <div className="trade-card">
          <h3>
            📋 آخر الصفقات
          </h3>

          {!trades ||
          trades.length === 0 ? (
            <p
              style={{
                color: "#aeb1b8",
                lineHeight: 1.8,
              }}
            >
              لا توجد صفقات حتى
              الآن. يمكن إضافة
              أول صفقة من النموذج
              أعلاه.
            </p>
          ) : (
            <div className="trade-table-wrap">
              <table className="trade-table">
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
                      🆔 ID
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
                      المخاطرة
                    </th>

                    <th
                      style={
                        tableHeaderStyle
                      }
                    >
                      المتبقي للعقد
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
                      دخول العقد
                    </th>

                    <th
                      style={
                        tableHeaderStyle
                      }
                    >
                      العائد المحقق
                    </th>

                    <th
                      style={
                        tableHeaderStyle
                      }
                    >
                      ربح / خسارة $
                    </th>

                    <th
                      style={
                        tableHeaderStyle
                      }
                    >
                      أهداف الشارت
                    </th>

                    <th
                      style={
                        tableHeaderStyle
                      }
                    >
                      أهداف العقد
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
                      الشارت
                    </th>

                    <th
                      style={
                        tableHeaderStyle
                      }
                    >
                      العقد
                    </th>

                    <th
                      style={
                        tableHeaderStyle
                      }
                    >
                      النجاح
                    </th>

                    <th
                      style={
                        tableHeaderStyle
                      }
                    >
                      متوسط الربح المتوقع
                    </th>

                    <th
                      style={
                        tableHeaderStyle
                      }
                    >
                      النشر
                    </th>

                    <th
                      style={
                        tableHeaderStyle
                      }
                    >
                      ملاحظات
                    </th>

                    <th
                      style={
                        tableHeaderStyle
                      }
                    >
                      المفضلة
                    </th>

                    <th
                      style={
                        tableHeaderStyle
                      }
                    >
                      إجراء
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {trades.map(
                    (trade) => {
                      const chartUrl =
                        trade.chart_image_path
                          ? signedUrlMap.get(
                              trade.chart_image_path
                            )
                          : undefined;

                      const contractUrl =
                        trade.contract_image_path
                          ? signedUrlMap.get(
                              trade.contract_image_path
                            )
                          : undefined;

                      const isFavorite =
                        favoriteTradeIds.has(
                          String(trade.id)
                        );

                      return (
                        <tr
                          key={
                            trade.id
                          }
                        >
                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            <strong>
                              {
                                trade.symbol
                              }
                            </strong>
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            <strong
                              style={{
                                color: "#f4d35e",
                                direction: "ltr",
                                display: "inline-block",
                              }}
                            >
                              #{String(trade.id)}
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
                                style={{
                                  color:
                                    trade.option_type ===
                                    "call"
                                      ? "#69e58c"
                                      : "#ff8a8a",
                                }}
                              >
                                {trade.option_type ===
                                "call"
                                  ? "CALL"
                                  : "PUT"}
                              </strong>
                            ) : (
                              <span
                                style={{
                                  color:
                                    "#f4d35e",
                                }}
                              >
                                سهم
                              </span>
                            )}
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            <span
                              className={`risk-pill ${riskClass(
                                trade.risk_level
                              )}`}
                            >
                              {riskLabel(
                                trade.risk_level
                              )}
                            </span>
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            {trade.asset_type ===
                            "option" ? (
                              <span
                                className={`expiry-pill ${expiryTradingClass(
                                  trade.expiration_date
                                )}`}
                              >
                                {expiryTradingLabel(
                                  trade.expiration_date
                                )}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            {trade.entry_price !== null &&
                            trade.entry_price !== undefined
                              ? `$${trade.entry_price}`
                              : "-"}
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            {trade.asset_type ===
                            "option"
                              ? trade.option_entry_price ??
                                "—"
                              : "—"}
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            {trade.realized_return_percent !==
                              null &&
                            trade.realized_return_percent !==
                              undefined ? (
                              <span
                                className={
                                  trade.realized_return_percent >
                                  0
                                    ? "result-positive"
                                    : trade.realized_return_percent <
                                        0
                                      ? "result-negative"
                                      : "result-neutral"
                                }
                              >
                                {trade.realized_return_percent >
                                0
                                  ? "+"
                                  : ""}
                                {trade.realized_return_percent}%
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            {trade.realized_profit_loss !==
                              null &&
                            trade.realized_profit_loss !==
                              undefined ? (
                              <span
                                className={
                                  trade.realized_profit_loss >
                                  0
                                    ? "result-positive"
                                    : trade.realized_profit_loss <
                                        0
                                      ? "result-negative"
                                      : "result-neutral"
                                }
                              >
                                {trade.realized_profit_loss >
                                0
                                  ? "+"
                                  : ""}
                                ${trade.realized_profit_loss}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            {[
                              trade.chart_target_1,
                              trade.chart_target_2,
                              trade.chart_target_3,
                              trade.chart_target_4,
                              trade.chart_target_5,
                              trade.chart_target_6,
                            ]
                              .filter(
                                (value) =>
                                  value !== null &&
                                  value !== undefined
                              )
                              .join(" | ") || "-"}
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            {[
                              trade.contract_target_1,
                              trade.contract_target_2,
                              trade.contract_target_3,
                              trade.contract_target_4,
                              trade.contract_target_5,
                              trade.contract_target_6,
                            ]
                              .filter(
                                (value) =>
                                  value !== null &&
                                  value !== undefined
                              )
                              .map((value) => `$${value}`)
                              .join(" | ") || "-"}
                          </td>

                          <td
                            style={{
                              ...centeredCellStyle,
                              color:
                                "#ff8a8a",
                            }}
                          >
                            {trade.stop_loss !== null &&
                            trade.stop_loss !== undefined
                              ? `$${trade.stop_loss}`
                              : "-"}
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            <span
                              className={`status-pill ${statusClass(
                                trade.status
                              )}`}
                            >
                              {statusLabel(
                                trade.status
                              )}
                            </span>
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            {chartUrl ? (
                              <a
                                href={
                                  chartUrl
                                }
                                target="_blank"
                                rel="noreferrer"
                                title="فتح صورة الشارت"
                              >
                                <img
                                  src={
                                    chartUrl
                                  }
                                  alt={`شارت ${trade.symbol}`}
                                  className="chart-thumb"
                                />
                              </a>
                            ) : (
                              <span
                                style={{
                                  color:
                                    "#8e929b",
                                }}
                              >
                                —
                              </span>
                            )}
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            {contractUrl ? (
                              <a
                                href={
                                  contractUrl
                                }
                                target="_blank"
                                rel="noreferrer"
                                title="فتح صورة العقد"
                              >
                                <img
                                  src={
                                    contractUrl
                                  }
                                  alt={`عقد ${trade.symbol}`}
                                  className="chart-thumb"
                                />
                              </a>
                            ) : (
                              <span
                                style={{
                                  color:
                                    "#8e929b",
                                }}
                              >
                                —
                              </span>
                            )}
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            {trade.expected_success_rate !==
                              null &&
                            trade.expected_success_rate !==
                              undefined
                              ? `${trade.expected_success_rate}%`
                              : "—"}
                          </td>

                          <td
                            style={{
                              ...centeredCellStyle,
                              color:
                                "#69e58c",
                              fontWeight:
                                800,
                            }}
                          >
                            <bdi dir="ltr">
                              {formatExpectedProfit(trade.expected_profit)}
                            </bdi>
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            <div className="channel-badges">
                              <span
                                className={`visibility-state ${
                                  trade.send_to_site
                                    ? "visible"
                                    : "hidden"
                                }`}
                              >
                                {trade.send_to_site
                                  ? "👁️ ظاهرة"
                                  : "🙈 مسودة / مخفية"}
                              </span>

                              {trade.send_to_telegram ? (
                                <span className="channel-badge channel-telegram">
                                  ✈️ Telegram
                                </span>
                              ) : null}
                            </div>

                            <form
                              className="visibility-action"
                              action={
                                toggleTradeVisibility
                              }
                            >
                              <input
                                type="hidden"
                                name="trade_id"
                                value={
                                  trade.id
                                }
                              />

                              <AdminActionButton
                                variant={
                                  trade.send_to_site
                                    ? "warning"
                                    : "success"
                                }
                                pendingText={
                                  trade.send_to_site
                                    ? "جاري الإخفاء..."
                                    : "جاري النشر..."
                                }
                              >
                                {trade.send_to_site
                                  ? "🙈 إخفاء"
                                  : "👁️ إظهار"}
                              </AdminActionButton>
                            </form>

                            <form
                              className="visibility-action"
                              action={
                                publishTradeToTelegram
                              }
                            >
                              <input
                                type="hidden"
                                name="trade_id"
                                value={
                                  trade.id
                                }
                              />

                              <AdminActionButton
                                variant={
                                  trade.send_to_telegram
                                    ? "gold"
                                    : "success"
                                }
                                pendingText="جاري النشر في Telegram..."
                              >
                                {trade.send_to_telegram
                                  ? "✈️ إعادة نشر Telegram"
                                  : "✈️ نشر Telegram"}
                              </AdminActionButton>
                            </form>
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            {(() => {
                              const updates =
                                notesByTradeId.get(
                                  String(
                                    trade.id
                                  )
                                ) || [];

                              const latest =
                                updates[0] ||
                                null;

                              const older =
                                updates.slice(
                                  1
                                );

                              return (
                                <div className="trade-update-box">
                                  {latest ? (
                                    <div className="trade-update-latest">
                                      <div className="trade-update-latest-head">
                                        <strong>
                                          🆕 آخر تحديث
                                        </strong>

                                        <span className="trade-update-date">
                                          {formatTradeNoteDate(
                                            latest.created_at
                                          )}
                                        </span>
                                      </div>

                                      <div className="trade-update-text">
                                        {
                                          latest.note
                                        }
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="trade-update-latest">
                                      <div className="trade-update-latest-head">
                                        <strong>
                                          📝 لا يوجد تحديث جديد
                                        </strong>
                                      </div>

                                      <div className="trade-update-text">
                                        يمكن إضافة أول تحديث لهذه الصفقة.
                                      </div>
                                    </div>
                                  )}

                                  {trade.notes ? (
                                    <div className="trade-update-legacy">
                                      <strong>
                                        الملاحظة السابقة
                                      </strong>
                                      <p>
                                        {
                                          trade.notes
                                        }
                                      </p>
                                    </div>
                                  ) : null}

                                  <details className="trade-update-panel">
                                    <summary>
                                      ▾ عرض التحديثات السابقة (
                                      {
                                        older.length
                                      }
                                      )
                                    </summary>

                                    <div className="trade-update-history">
                                      {older.length >
                                      0 ? (
                                        older.map(
                                          (
                                            note
                                          ) => (
                                            <div
                                              key={
                                                note.id
                                              }
                                              className="trade-update-history-item"
                                            >
                                              <time>
                                                {formatTradeNoteDate(
                                                  note.created_at
                                                )}
                                              </time>

                                              <p>
                                                {
                                                  note.note
                                                }
                                              </p>
                                            </div>
                                          )
                                        )
                                      ) : (
                                        <div className="trade-update-history-item">
                                          <p>
                                            لا توجد تحديثات أقدم حتى الآن.
                                          </p>
                                        </div>
                                      )}
                                    </div>
                                  </details>

                                  <details className="trade-update-panel trade-update-add">
                                    <summary>
                                      ➕ إضافة تحديث جديد
                                    </summary>

                                    <form
                                      action={
                                        addTradeUpdate
                                      }
                                    >
                                      <input
                                        type="hidden"
                                        name="trade_id"
                                        value={
                                          trade.id
                                        }
                                      />

                                      <textarea
                                        name="trade_note"
                                        required
                                        placeholder="مثال: الشركة حاليًا عند مقاومة، يفضل تأمين جزء من الربح..."
                                      />

                                      <AdminActionButton
                                        variant="gold"
                                        pendingText="جاري حفظ التحديث..."
                                        fullWidth
                                        style={{
                                          marginTop:
                                            8,
                                        }}
                                      >
                                        💾 حفظ التحديث
                                      </AdminActionButton>
                                    </form>
                                  </details>
                                </div>
                              );
                            })()}
                          </td>

                          <td
                            style={
                              centeredCellStyle
                            }
                          >
                            <form
                              action={
                                toggleTradeFavorite
                              }
                            >
                              <input
                                type="hidden"
                                name="trade_id"
                                value={
                                  trade.id
                                }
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
                                className={`trade-favorite-button ${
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
                                {isFavorite
                                  ? "★"
                                  : "☆"}
                              </button>
                            </form>
                          </td>

                          <td
                            style={{
                              ...centeredCellStyle,
                              position:
                                "relative",
                            }}
                          >
                            <div
                              style={{
                                display:
                                  "flex",
                                gap: 7,
                                alignItems:
                                  "center",
                                justifyContent:
                                  "center",
                              }}
                            >
                              <details>
                                <summary
                                  className="admin-action-summary"
                                  style={{
                                    cursor:
                                      "pointer",
                                    background:
                                      "#3b3012",
                                    color:
                                      "#ffd84d",
                                    border:
                                      "1px solid #75601f",
                                    borderRadius:
                                      8,
                                    padding:
                                      "7px 10px",
                                    whiteSpace:
                                      "nowrap",
                                  }}
                                >
                                  ✏️ تعديل
                                </summary>

                                <div
                                  style={{
                                    position:
                                      "absolute",
                                    zIndex:
                                      20,
                                    background:
                                      "#111318",
                                    border:
                                      "1px solid #6a5620",
                                    borderRadius:
                                      12,
                                    padding:
                                      14,
                                    width:
                                      330,
                                    maxWidth:
                                      "min(330px, 82vw)",
                                    marginTop:
                                      7,
                                    boxShadow:
                                      "0 10px 30px rgba(0,0,0,.5)",
                                    textAlign:
                                      "right",
                                  }}
                                >
                                  <form
                                    action={
                                      updateTrade
                                    }
                                  >
                                    <AssetTypeFields assetType={trade.asset_type} />
                                    <input
                                      type="hidden"
                                      name="trade_id"
                                      value={
                                        trade.id
                                      }
                                    />

                                    <label
                                      style={{
                                        display:
                                          "block",
                                        marginTop:
                                          10,
                                        color:
                                          "#f1f2f4",
                                        fontSize:
                                          12,
                                        fontWeight:
                                          800,
                                      }}
                                    >
                                      أسلوب التداول

                                      <select
                                        name="trading_style"
                                        defaultValue={
                                          trade.trading_style ||
                                          "scalp"
                                        }
                                        style={
                                          smallInputStyle
                                        }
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

                                                                        <label
                                      style={{
                                        display:
                                          "block",
                                        marginTop:
                                          10,
                                        color:
                                          "#f1f2f4",
                                        fontSize:
                                          12,
                                        fontWeight:
                                          800,
                                      }}
                                    >
                                      مستوى المخاطرة

                                      <select
                                        name="risk_level"
                                        defaultValue={
                                          trade.risk_level ||
                                          "medium"
                                        }
                                        style={
                                          smallInputStyle
                                        }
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
                                      سعر الدخول ($)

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

                                    {trade.asset_type ===
                                    "option" ? (
                                      <label>
                                        سعر شراء العقد الفعلي

                                        <input
                                          type="number"
                                          min="0.01"
                                          step="0.01"
                                          name="option_entry_price"
                                          defaultValue={
                                            trade.option_entry_price ??
                                            ""
                                          }
                                          style={
                                            smallInputStyle
                                          }
                                        />
                                      </label>
                                    ) : null}

                                    <label>
                                      الكمية

                                      <input
                                        type="number"
                                        min="0.01"
                                        step="0.01"
                                        name="quantity"
                                        defaultValue={
                                          trade.quantity ??
                                          ""
                                        }
                                        style={
                                          smallInputStyle
                                        }
                                      />
                                    </label>
<div className="new-targets-wrap">
                              <div className="new-targets-box">
                                <h4>🎯 أهداف الشارت الجديدة</h4>
                                <p>
                                  أهداف الشارت من 1 إلى 6.
                                </p>

                                <div className="new-targets-grid">
                              <label>
                                هدف الشارت الأول
                                <input
                                  name="chart_target_1"
                                  type="number"
                                  step="0.01"
                                  defaultValue={
                                    trade.chart_target_1 ??
                                    ""
                                  }
                                  style={smallInputStyle}
                                />
                              </label>
                              <label>
                                هدف الشارت الثاني
                                <input
                                  name="chart_target_2"
                                  type="number"
                                  step="0.01"
                                  defaultValue={
                                    trade.chart_target_2 ??
                                    ""
                                  }
                                  style={smallInputStyle}
                                />
                              </label>
                              <label>
                                هدف الشارت الثالث
                                <input
                                  name="chart_target_3"
                                  type="number"
                                  step="0.01"
                                  defaultValue={
                                    trade.chart_target_3 ??
                                    ""
                                  }
                                  style={smallInputStyle}
                                />
                              </label>
                              <label>
                                هدف الشارت الرابع
                                <input
                                  name="chart_target_4"
                                  type="number"
                                  step="0.01"
                                  defaultValue={
                                    trade.chart_target_4 ??
                                    ""
                                  }
                                  style={smallInputStyle}
                                />
                              </label>
                              <label>
                                هدف الشارت الخامس
                                <input
                                  name="chart_target_5"
                                  type="number"
                                  step="0.01"
                                  defaultValue={
                                    trade.chart_target_5 ??
                                    ""
                                  }
                                  style={smallInputStyle}
                                />
                              </label>
                              <label>
                                هدف الشارت السادس
                                <input
                                  name="chart_target_6"
                                  type="number"
                                  step="0.01"
                                  defaultValue={
                                    trade.chart_target_6 ??
                                    ""
                                  }
                                  style={smallInputStyle}
                                />
                              </label>
                                </div>
                              </div>

                              <div className="new-targets-box">
                                <h4>💰 أهداف العقد الجديدة</h4>
                                <p>
                                  أهداف عقد الأوبشن من 1 إلى 6.
                                </p>

                                <div className="new-targets-grid">
                              <label>
                                هدف العقد الأول
                                <input
                                  name="contract_target_1"
                                  type="number"
                                  step="0.01"
                                  defaultValue={
                                    trade.contract_target_1 ??
                                    ""
                                  }
                                  style={smallInputStyle}
                                />
                              </label>
                              <label>
                                هدف العقد الثاني
                                <input
                                  name="contract_target_2"
                                  type="number"
                                  step="0.01"
                                  defaultValue={
                                    trade.contract_target_2 ??
                                    ""
                                  }
                                  style={smallInputStyle}
                                />
                              </label>
                              <label>
                                هدف العقد الثالث
                                <input
                                  name="contract_target_3"
                                  type="number"
                                  step="0.01"
                                  defaultValue={
                                    trade.contract_target_3 ??
                                    ""
                                  }
                                  style={smallInputStyle}
                                />
                              </label>
                              <label>
                                هدف العقد الرابع
                                <input
                                  name="contract_target_4"
                                  type="number"
                                  step="0.01"
                                  defaultValue={
                                    trade.contract_target_4 ??
                                    ""
                                  }
                                  style={smallInputStyle}
                                />
                              </label>
                              <label>
                                هدف العقد الخامس
                                <input
                                  name="contract_target_5"
                                  type="number"
                                  step="0.01"
                                  defaultValue={
                                    trade.contract_target_5 ??
                                    ""
                                  }
                                  style={smallInputStyle}
                                />
                              </label>
                              <label>
                                هدف العقد السادس
                                <input
                                  name="contract_target_6"
                                  type="number"
                                  step="0.01"
                                  defaultValue={
                                    trade.contract_target_6 ??
                                    ""
                                  }
                                  style={smallInputStyle}
                                />
                              </label>
                                </div>
                              </div>
                            </div>

                                    <label>
                                      وقف الخسارة ($)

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
                                      🎯 نسبة النجاح المتوقعة

                                      <input
                                        type="number"
                                        min="20"
                                        max="100"
                                        step="1"
                                        name="expected_success_rate"
                                        defaultValue={
                                          trade.expected_success_rate ??
                                          ""
                                        }
                                        style={
                                          smallInputStyle
                                        }
                                      />
                                    </label>

                                    <label>
                                      📈 متوسط الربح المتوقع

                                      <input
                                        name="expected_profit"
                                        list="expected-profit-options"
                                        defaultValue={
                                          trade.expected_profit ||
                                          ""
                                        }
                                        placeholder="مثال: 10% أو 100%+"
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

                                        <option value="average_adjustment">
                                          تعديل المتوسط
                                        </option>

                                        <option value="target1">
                                          تحقق الهدف الأول ($)
                                        </option>

                                        <option value="target2">
                                          تحقق الهدف الثاني ($)
                                        </option>

                                        <option value="target3">
                                          تحقق الهدف الثالث ($)
                                        </option>

                                        <option value="stopped">
                                          وقف خسارة
                                        </option>

                                        <option value="closed">
                                          مغلقة
                                        </option>
                                      </select>
                                    </label>

                                    <div
                                      style={{
                                        marginTop:
                                          10,
                                      }}
                                    >
                                      <TradeChartUpload
                                        userId={
                                          user.id
                                        }
                                        initialPath={
                                          trade.company_logo_path
                                        }
                                        label="🏢 شعار الشركة — اختياري"
                                        fieldName="company_logo_path"
                                        folder="company-logos"
                                        itemName="شعار الشركة"
                                      />

                                      <div
                                        style={{
                                          marginTop:
                                            10,
                                        }}
                                      >
                                        <TradeChartUpload
                                          userId={
                                            user.id
                                          }
                                          initialPath={
                                            trade.chart_image_path
                                          }
                                          label="📊 استبدال صورة الشارت"
                                          fieldName="chart_image_path"
                                          folder="charts"
                                          itemName="صورة الشارت"
                                        />
                                      </div>

                                      <div
                                        style={{
                                          marginTop:
                                            10,
                                        }}
                                      >
                                        <TradeChartUpload
                                          userId={
                                            user.id
                                          }
                                          initialPath={
                                            trade.contract_image_path
                                          }
                                          label="🧾 استبدال صورة العقد"
                                          fieldName="contract_image_path"
                                          folder="contracts"
                                          itemName="صورة العقد"
                                        />
                                      </div>
                                    </div>

                                    <div
                                      className="publish-box"
                                      style={{
                                        marginTop:
                                          10,
                                      }}
                                    >
                                      <strong>
                                        قنوات النشر
                                      </strong>

                                      <label className="publish-choice">
                                        <input
                                          type="checkbox"
                                          name="send_to_site"
                                          defaultChecked={
                                            trade.send_to_site
                                          }
                                        />

                                        <span>
                                          👁️ ظاهرة للأعضاء
                                        </span>
                                      </label>

                                      <label className="publish-choice">
                                        <input
                                          type="checkbox"
                                          name="send_to_telegram"
                                          defaultChecked={
                                            trade.send_to_telegram
                                          }
                                        />

                                        <span>
                                          ✈️ Telegram
                                        </span>
                                      </label>
                                    </div>

                                    <label>
                                      الملاحظات

                                      <textarea
                                        name="notes"
                                        rows={
                                          3
                                        }
                                        defaultValue={
                                          trade.notes ||
                                          ""
                                        }
                                        style={{
                                          ...smallInputStyle,
                                          resize:
                                            "vertical",
                                        }}
                                      />
                                    </label>

                                    <AdminActionButton
                                      variant="gold"
                                      pendingText="جاري حفظ التعديل..."
                                      fullWidth
                                      style={{
                                        marginTop:
                                          10,
                                      }}
                                    >
                                      💾 حفظ التعديل
                                    </AdminActionButton>
                                  </form>
                                </div>
                              </details>

                              <form
                                action={
                                  deleteTrade
                                }
                              >
                                <input
                                  type="hidden"
                                  name="trade_id"
                                  value={
                                    trade.id
                                  }
                                />

                                <AdminActionButton
                                  variant="danger"
                                  pendingText="جاري الحذف..."
                                >
                                  🗑 حذف
                                </AdminActionButton>
                              </form>
                            </div>
                          </td>
                        </tr>
                      );
                    }
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </AppShell>
  );
}
