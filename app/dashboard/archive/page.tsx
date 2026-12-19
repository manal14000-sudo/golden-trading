import { redirect } from "next/navigation";
import { filterByAssetAccess, loadAssetAccess } from "@/lib/membership/access";
import { formatExpectedProfit } from "@/lib/format/percent";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

type ArchivedTrade = {
  id: string;
  symbol: string;
  company_name: string | null;
  asset_type: string | null;
  trading_style: string | null;
  option_type: string | null;
  strike_price: number | null;
  expiration_date: string | null;
  entry_price: number | null;
  entry_zone: string | null;
  chart_target_1: number | null;
  chart_target_2: number | null;
  chart_target_3: number | null;
  chart_target_4: number | null;
  chart_target_5: number | null;
  chart_target_6: number | null;
  contract_target_1: number | null;
  contract_target_2: number | null;
  contract_target_3: number | null;
  contract_target_4: number | null;
  contract_target_5: number | null;
  contract_target_6: number | null;
  stop_loss: number | null;
  status: string | null;
  notes: string | null;
  chart_image_path: string | null;
  contract_image_path: string | null;
  expected_success_rate: number | null;
  expected_profit: string | null;
  option_entry_price: number | null;
  actual_exit_price: number | null;
  realized_return_percent: number | null;
  realized_profit_loss: number | null;
  quantity: number | null;
  close_reason: string | null;
  closed_at: string | null;
  send_to_site: boolean | null;
  send_to_telegram: boolean | null;
  created_at: string | null;
};

function statusLabel(status: string | null) {
  if (status === "stopped") return "وقف خسارة";
  if (status === "closed") return "مغلقة";
  return status || "—";
}

function tradingStyleLabel(style: string | null) {
  switch (style) {
    case "weekly":
      return "مضاربة أسبوعية";
    case "swing":
      return "مضاربة شهرية";
    case "investment":
      return "استثمار";
    default:
      return "مضاربة لحظية";
  }
}

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatExpiry(value: string | null) {
  if (!value) return "—";
  const parts = value.split("-");
  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day}-${month}-${year}`;
  }
  return value;
}

function closeReasonLabel(value: string | null) {
  switch (value) {
    case "target":
      return "تحقق هدف";
    case "stop_loss":
      return "وقف خسارة";
    case "plan_end":
      return "انتهاء الخطة";
    case "manual_exit":
      return "خروج يدوي";
    default:
      return "—";
  }
}

export default async function TraineeArchivePage() {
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
      "خطأ قراءة ملف الإدارة: " +
        profileError.message
    );
  }

  if (!profile) {
    throw new Error(
      "لم يتم العثور على ملف الإدارة."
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
    data: tradesData,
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
      stop_loss,
      status,
      notes,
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
      created_at
    `)
    .in("status", ["closed", "stopped"])
    .eq("send_to_site", true)
    .order("created_at", {
      ascending: false,
    })
    .limit(100);

  if (tradesError) {
    throw new Error(
      "تعذر قراءة أرشيف الصفقات: " +
        tradesError.message
    );
  }

  // صلاحيات العضويات: الفضية ترى أرشيف الأسهم فقط، والذهبية أرشيف الأوبشن فقط
  const trades = filterByAssetAccess(
    (tradesData || []) as ArchivedTrade[],
    await loadAssetAccess(supabase, user.id),
    (trade) => trade.asset_type
  );

  const paths = Array.from(
    new Set(
      trades
        .flatMap((trade) => [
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

  if (paths.length > 0) {
    const {
      data: signedData,
      error: signedError,
    } = await supabase.storage
      .from("trade-charts")
      .createSignedUrls(paths, 60 * 60);

    if (!signedError && signedData) {
      signedData.forEach((item, index) => {
        const path = paths[index];

        if (path && item?.signedUrl) {
          signedUrlMap.set(
            path,
            item.signedUrl
          );
        }
      });
    }
  }

  const closedCount =
    trades.filter(
      (trade) => trade.status === "closed"
    ).length;

  const stoppedCount =
    trades.filter(
      (trade) => trade.status === "stopped"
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
      <section className="archive-page">
        <style>{`
          .archive-page {
            width: 100%;
            box-sizing: border-box;
            padding: 24px;
          }

          .archive-hero {
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            gap: 16px;
            flex-wrap: wrap;
            margin-bottom: 18px;
            padding: 24px;
            border-radius: 18px;
            border: 1px solid rgba(216,170,25,.28);
            background:
              radial-gradient(
                circle at 85% 0%,
                rgba(216,170,25,.12),
                transparent 34%
              ),
              linear-gradient(
                180deg,
                #17191f,
                #0e1014
              );
          }

          .archive-hero h1 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(28px,4vw,40px);
            font-weight: 1000;
          }

          .archive-hero p {
            margin: 8px 0 0;
            color: #b9bdc5;
            line-height: 1.8;
          }

          .archive-kpis {
            display: grid;
            grid-template-columns:
              repeat(3,minmax(0,1fr));
            gap: 11px;
            margin-bottom: 18px;
          }

          .archive-kpi {
            padding: 15px 17px;
            border-radius: 14px;
            border: 1px solid rgba(255,255,255,.07);
            background:
              linear-gradient(
                180deg,
                #16181d,
                #0e1014
              );
          }

          .archive-kpi span {
            display: block;
            color: #a4a9b2;
            font-size: 12px;
            font-weight: 800;
            margin-bottom: 6px;
          }

          .archive-kpi strong {
            font-size: 26px;
            font-weight: 1000;
          }

          .archive-kpi.total strong {
            color: #f4d35e;
          }

          .archive-kpi.closed strong {
            color: #d9dde4;
          }

          .archive-kpi.stopped strong {
            color: #ff7d88;
          }

          .archive-list {
            display: grid;
            gap: 14px;
          }

          .archive-card {
            overflow: hidden;
            border-radius: 17px;
            border: 1px solid rgba(216,170,25,.20);
            background:
              linear-gradient(
                180deg,
                rgba(20,22,26,.99),
                rgba(10,12,16,.99)
              );
          }

          .archive-head {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 12px;
            padding: 15px 16px;
            border-bottom: 1px solid rgba(255,255,255,.055);
          }

          .archive-symbol {
            color: #fff;
            font-size: 24px;
            font-weight: 1000;
            direction: ltr;
          }

          .archive-company {
            margin-top: 3px;
            color: #b9bdc5;
            font-size: 12px;
            font-weight: 800;
          }

          .archive-status {
            min-width: 100px;
            padding: 6px 10px;
            border-radius: 999px;
            text-align: center;
            font-size: 11px;
            font-weight: 1000;
          }

          .archive-status.closed {
            color: #d9dde4;
            background: rgba(160,160,160,.08);
            border: 1px solid rgba(190,190,190,.17);
          }

          .archive-status.stopped {
            color: #ff9aa3;
            background: rgba(190,50,60,.10);
            border: 1px solid rgba(255,105,115,.25);
          }

          .archive-body {
            padding: 15px 16px 16px;
          }

          .archive-type-row {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
            margin-bottom: 11px;
          }

          .archive-badge {
            padding: 5px 9px;
            border-radius: 999px;
            border: 1px solid rgba(255,255,255,.09);
            background: rgba(255,255,255,.035);
            color: #d9dce2;
            font-size: 11px;
            font-weight: 900;
          }

          .archive-badge.call {
            color: #87efaa;
            border-color: rgba(105,229,140,.28);
            background: rgba(50,180,90,.08);
          }

          .archive-badge.put {
            color: #ff929d;
            border-color: rgba(255,122,134,.28);
            background: rgba(190,50,60,.08);
          }

          .archive-grid {
            display: grid;
            grid-template-columns:
              repeat(4,minmax(0,1fr));
            gap: 8px;
          }

          .archive-field {
            padding: 9px 10px;
            border-radius: 10px;
            border: 1px solid rgba(216,170,25,.12);
            background: rgba(216,170,25,.025);
          }

          .archive-field span {
            display: block;
            color: #9da3ad;
            font-size: 10px;
            font-weight: 800;
            margin-bottom: 4px;
          }

          .archive-field strong {
            color: #fff;
            font-size: 14px;
            font-weight: 1000;
          }

          .archive-field.target strong {
            color: #69e58c;
          }

          .archive-field.stop strong {
            color: #ff858f;
          }

          .archive-result {
            margin-top: 12px;
            padding: 14px;
            border-radius: 13px;
            border: 1px solid rgba(216,170,25,.22);
            background:
              linear-gradient(
                180deg,
                rgba(216,170,25,.055),
                rgba(255,255,255,.018)
              );
          }

          .archive-result-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            flex-wrap: wrap;
            margin-bottom: 10px;
          }

          .archive-result-head strong {
            color: #f4d35e;
            font-size: 14px;
            font-weight: 1000;
          }

          .archive-return {
            min-width: 92px;
            padding: 7px 11px;
            border-radius: 999px;
            text-align: center;
            font-size: 16px;
            font-weight: 1000;
            direction: ltr;
          }

          .archive-return.positive {
            color: #8affaa;
            background: rgba(45,175,85,.12);
            border: 1px solid rgba(105,229,140,.34);
          }

          .archive-return.negative {
            color: #ff9b9b;
            background: rgba(190,50,55,.12);
            border: 1px solid rgba(255,100,100,.34);
          }

          .archive-return.neutral {
            color: #d5d7dc;
            background: rgba(150,150,150,.08);
            border: 1px solid rgba(190,190,190,.20);
          }

          .archive-result-grid {
            display: grid;
            grid-template-columns:
              repeat(3,minmax(0,1fr));
            gap: 8px;
          }

          .archive-result-field {
            padding: 9px 10px;
            border-radius: 10px;
            border: 1px solid rgba(255,255,255,.055);
            background: rgba(0,0,0,.16);
          }

          .archive-result-field span {
            display: block;
            color: #9da3ad;
            font-size: 10px;
            font-weight: 800;
            margin-bottom: 4px;
          }

          .archive-result-field strong {
            color: #fff;
            font-size: 14px;
            font-weight: 1000;
          }

          .archive-result-field.profit strong {
            color: #69e58c;
          }

          .archive-result-field.loss strong {
            color: #ff858f;
          }

          .archive-note {
            margin-top: 10px;
            padding: 10px 11px;
            border-radius: 10px;
            border: 1px solid rgba(255,255,255,.05);
            background: rgba(255,255,255,.025);
            color: #eceef2;
            line-height: 1.75;
            white-space: pre-wrap;
          }

          .archive-media {
            display: grid;
            grid-template-columns:
              repeat(2,minmax(0,1fr));
            gap: 9px;
            margin-top: 11px;
          }

          .archive-media-box {
            min-height: 120px;
            overflow: hidden;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 10px;
            border: 1px solid rgba(216,170,25,.16);
            background: #080a0e;
          }

          .archive-media-box img {
            width: 100%;
            max-height: 220px;
            object-fit: contain;
            display: block;
          }

          .archive-empty-media {
            color: #747a84;
            font-size: 11px;
            padding: 20px 12px;
          }

          .archive-meta {
            margin-top: 10px;
            color: #858b95;
            font-size: 10px;
          }

          .empty-archive {
            padding: 54px 20px;
            text-align: center;
            border-radius: 17px;
            border: 1px dashed rgba(216,170,25,.24);
            background: rgba(255,255,255,.015);
            color: #9ca1aa;
          }


          /* =========================================
             LIGHT THEME — ARCHIVE
             Colors only. Existing font sizes, card sizes,
             spacing and responsive behavior stay unchanged.
             ========================================= */

          .gt-shell.gt-theme-light .archive-page {
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light .archive-hero {
            border-color: rgba(79,191,195,.30) !important;
            background:
              radial-gradient(
                circle at 85% 0%,
                rgba(79,191,195,.16),
                transparent 34%
              ),
              linear-gradient(
                135deg,
                #eef8f8,
                #f7fbfb 55%,
                #f3edd0
              ) !important;
          }

          .gt-shell.gt-theme-light .archive-hero h1 {
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .archive-hero p {
            color: #385b60 !important;
          }

          /* KPI boxes */
          .gt-shell.gt-theme-light .archive-kpi {
            text-align: center !important;
            border-color: rgba(79,191,195,.20) !important;
            box-shadow: 0 8px 20px rgba(47,127,134,.06) !important;
          }

          .gt-shell.gt-theme-light .archive-kpi span,
          .gt-shell.gt-theme-light .archive-kpi strong {
            text-align: center !important;
          }

          .gt-shell.gt-theme-light .archive-kpi span {
            color: #526d72 !important;
          }

          .gt-shell.gt-theme-light .archive-kpi.total {
            background: linear-gradient(180deg,#d8eff1,#bfe1e4) !important;
            border-color: rgba(47,127,134,.30) !important;
          }

          .gt-shell.gt-theme-light .archive-kpi.total strong {
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .archive-kpi.closed {
            background: linear-gradient(180deg,#e7def3,#cec0e4) !important;
            border-color: rgba(138,115,184,.30) !important;
          }

          .gt-shell.gt-theme-light .archive-kpi.closed strong {
            color: #725b9c !important;
          }

          .gt-shell.gt-theme-light .archive-kpi.stopped {
            background: linear-gradient(180deg,#f2e1e5,#e4c3ca) !important;
            border-color: rgba(190,78,91,.28) !important;
          }

          .gt-shell.gt-theme-light .archive-kpi.stopped strong {
            color: #913743 !important;
          }

          /* Main archive cards */
          .gt-shell.gt-theme-light .archive-card {
            border-color: rgba(79,191,195,.22) !important;
            background: linear-gradient(180deg,#ffffff,#f8fbfb) !important;
            box-shadow: 0 10px 24px rgba(47,127,134,.07) !important;
          }

          .gt-shell.gt-theme-light .archive-head {
            border-bottom-color: rgba(79,191,195,.16) !important;
            background: linear-gradient(135deg,#eef8f8,#f5f9f9) !important;
          }

          .gt-shell.gt-theme-light .archive-symbol {
            color: #17343a !important;
            background: transparent !important;
          }

          .gt-shell.gt-theme-light .archive-company {
            color: #526d72 !important;
            background: transparent !important;
          }

          .gt-shell.gt-theme-light .archive-status.closed {
            color: #5d676b !important;
            background: #e6ebed !important;
            border-color: #bcc5c8 !important;
          }

          .gt-shell.gt-theme-light .archive-status.stopped {
            color: #913743 !important;
            background: #f4dfe3 !important;
            border-color: #d8949e !important;
          }

          /* Badges */
          .gt-shell.gt-theme-light .archive-badge {
            color: #385b60 !important;
            border-color: rgba(79,191,195,.22) !important;
            background: #eef6f6 !important;
          }

          .gt-shell.gt-theme-light .archive-badge.call {
            color: #1f633f !important;
            border-color: #82bd98 !important;
            background: #dcefe4 !important;
          }

          .gt-shell.gt-theme-light .archive-badge.put {
            color: #913743 !important;
            border-color: #d8949e !important;
            background: #f4dfe3 !important;
          }

          /* Trade details */
          .gt-shell.gt-theme-light .archive-field {
            border-color: rgba(79,191,195,.20) !important;
            background: #eef6f6 !important;
          }

          .gt-shell.gt-theme-light .archive-field span {
            color: #526d72 !important;
          }

          .gt-shell.gt-theme-light .archive-field strong {
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light .archive-field.target strong {
            color: #26724a !important;
          }

          .gt-shell.gt-theme-light .archive-field.stop strong {
            color: #913743 !important;
          }

          /* Realized result */
          .gt-shell.gt-theme-light .archive-result {
            border-color: rgba(184,134,11,.26) !important;
            background: linear-gradient(135deg,#f5efcf,#eee4b6) !important;
          }

          .gt-shell.gt-theme-light .archive-result-head strong {
            color: #7a5d08 !important;
          }

          .gt-shell.gt-theme-light .archive-return.positive {
            color: #1f633f !important;
            background: #dcefe4 !important;
            border-color: #82bd98 !important;
          }

          .gt-shell.gt-theme-light .archive-return.negative {
            color: #913743 !important;
            background: #f4dfe3 !important;
            border-color: #d8949e !important;
          }

          .gt-shell.gt-theme-light .archive-return.neutral {
            color: #5d676b !important;
            background: #e6ebed !important;
            border-color: #bcc5c8 !important;
          }

          .gt-shell.gt-theme-light .archive-result-field {
            border-color: rgba(79,191,195,.18) !important;
            background: rgba(255,255,255,.68) !important;
          }

          .gt-shell.gt-theme-light .archive-result-field span {
            color: #526d72 !important;
          }

          .gt-shell.gt-theme-light .archive-result-field strong {
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light .archive-result-field.profit strong {
            color: #26724a !important;
          }

          .gt-shell.gt-theme-light .archive-result-field.loss strong {
            color: #913743 !important;
          }

          .gt-shell.gt-theme-light .archive-note {
            border-color: rgba(79,191,195,.16) !important;
            background: #f5f8f8 !important;
            color: #294b50 !important;
          }

          .gt-shell.gt-theme-light .archive-media-box {
            border-color: rgba(79,191,195,.20) !important;
            background: #eef3f4 !important;
          }

          .gt-shell.gt-theme-light .archive-empty-media {
            color: #64777c !important;
          }

          .gt-shell.gt-theme-light .archive-meta {
            color: #61767a !important;
          }

          .gt-shell.gt-theme-light .empty-archive {
            border-color: rgba(79,191,195,.28) !important;
            background: #f5f9f9 !important;
            color: #5a7176 !important;
          }

          @media (max-width: 1000px) {
            .archive-grid {
              grid-template-columns:
                repeat(2,minmax(0,1fr));
            }
          }

          @media (max-width: 650px) {
            .archive-page {
              padding: 13px;
            }

            .archive-kpis,
            .archive-grid,
            .archive-media,
            .archive-result-grid {
              grid-template-columns: 1fr;
            }

            .archive-head {
              flex-direction: column;
            }
          }
        `}</style>

        <div className="archive-hero">
          <div>
            <h1>🗂️ أرشيف الصفقات</h1>
            <p>
              الصفقات المنشورة لك التي انتهت بالإغلاق
              أو بوقف الخسارة، مع الاحتفاظ
              بتفاصيل الصفقة.
            </p>
          </div>
        </div>

        <div className="archive-kpis">
          <div className="archive-kpi total">
            <span>إجمالي الأرشيف</span>
            <strong>{trades.length}</strong>
          </div>

          <div className="archive-kpi closed">
            <span>مغلقة</span>
            <strong>{closedCount}</strong>
          </div>

          <div className="archive-kpi stopped">
            <span>وقف خسارة</span>
            <strong>{stoppedCount}</strong>
          </div>
        </div>

        <div className="archive-list">
          {trades.length === 0 ? (
            <div className="empty-archive">
              لا توجد صفقات مؤرشفة حتى الآن.
            </div>
          ) : (
            trades.map((trade) => {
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

              return (
                <article
                  key={trade.id}
                  className="archive-card"
                >
                  <div className="archive-head">
                    <div>
                      <div className="archive-symbol">
                        {trade.symbol}
                      </div>

                      {trade.company_name ? (
                        <div className="archive-company">
                          {trade.company_name}
                        </div>
                      ) : null}
                    </div>

                    <span
                      className={`archive-status ${trade.status || "closed"}`}
                    >
                      {statusLabel(trade.status)}
                    </span>
                  </div>

                  <div className="archive-body">
                    <div className="archive-type-row">
                      <span className="archive-badge">
                        {trade.asset_type ===
                        "option"
                          ? "🎟️ أوبشن"
                          : "📊 سهم"}
                      </span>

                      {trade.asset_type ===
                      "option" ? (
                        <span
                          className={`archive-badge ${
                            trade.option_type ===
                            "put"
                              ? "put"
                              : "call"
                          }`}
                        >
                          {trade.option_type ===
                          "put"
                            ? "PUT"
                            : "CALL"}
                        </span>
                      ) : null}

                      <span className="archive-badge">
                        {tradingStyleLabel(
                          trade.trading_style
                        )}
                      </span>

                      <span className="archive-badge">
                        {trade.send_to_site
                          ? "🌐 المنصة"
                          : "غير منشورة للمنصة"}
                      </span>

                      <span className="archive-badge">
                        {trade.send_to_telegram
                          ? "✈️ Telegram"
                          : "بدون Telegram"}
                      </span>
                    </div>

                    <div className="archive-grid">
                      <div className="archive-field">
                        <span>الدخول</span>
                        <strong>
                          {trade.entry_price ?? "—"}
                        </strong>
                      </div>

                      <div className="archive-field">
                        <span>منطقة الدخول</span>
                        <strong>
                          {trade.entry_zone || "—"}
                        </strong>
                      </div>

                      {trade.asset_type ===
                      "option" ? (
                        <>
                          <div className="archive-field">
                            <span>Strike</span>
                            <strong>
                              {trade.strike_price ??
                                "—"}
                            </strong>
                          </div>

                          <div className="archive-field">
                            <span>انتهاء العقد</span>
                            <strong>
                              {formatExpiry(
                                trade.expiration_date
                              )}
                            </strong>
                          </div>
                        </>
                      ) : null}

                      <div className="archive-field target">
                        <span>🎯 أهداف الشارت</span>
                        <strong>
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
                            .join(" | ") || "—"}
                        </strong>
                      </div>

                      <div className="archive-field target">
                        <span>💰 أهداف العقد</span>
                        <strong>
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
                            .join(" | ") || "—"}
                        </strong>
                      </div>

                      <div className="archive-field stop">
                        <span>وقف الخسارة</span>
                        <strong>
                          {trade.stop_loss ?? "—"}
                        </strong>
                      </div>

                      <div className="archive-field">
                        <span>نسبة النجاح المتوقعة</span>
                        <strong>
                          {trade.expected_success_rate !==
                            null &&
                          trade.expected_success_rate !==
                            undefined
                            ? `${trade.expected_success_rate}%`
                            : "—"}
                        </strong>
                      </div>

                      <div className="archive-field">
                        <span>متوسط الربح المتوقع</span>
                        <strong>
                          <bdi dir="ltr">
                            {formatExpectedProfit(trade.expected_profit)}
                          </bdi>
                        </strong>
                      </div>
                    </div>

                    {trade.realized_return_percent !== null &&
                    trade.realized_return_percent !== undefined ? (
                      <div className="archive-result">
                        <div className="archive-result-head">
                          <strong>
                            📊 النتيجة الفعلية للصفقة
                          </strong>

                          <span
                            className={`archive-return ${
                              trade.realized_return_percent > 0
                                ? "positive"
                                : trade.realized_return_percent < 0
                                  ? "negative"
                                  : "neutral"
                            }`}
                          >
                            {trade.realized_return_percent > 0
                              ? "+"
                              : ""}
                            {trade.realized_return_percent}%
                          </span>
                        </div>

                        <div className="archive-result-grid">
                          {trade.asset_type === "option" ? (
                            <div className="archive-result-field">
                              <span>سعر شراء العقد الفعلي</span>
                              <strong>
                                {trade.option_entry_price ?? "—"}
                              </strong>
                            </div>
                          ) : (
                            <div className="archive-result-field">
                              <span>سعر دخول السهم</span>
                              <strong>
                                {trade.entry_price ?? "—"}
                              </strong>
                            </div>
                          )}

                          <div className="archive-result-field">
                            <span>
                              {trade.asset_type === "option"
                                ? "سعر بيع العقد الفعلي"
                                : "سعر الخروج الفعلي"}
                            </span>
                            <strong>
                              {trade.actual_exit_price ?? "—"}
                            </strong>
                          </div>

                          <div className="archive-result-field">
                            <span>سبب الإغلاق</span>
                            <strong>
                              {closeReasonLabel(
                                trade.close_reason
                              )}
                            </strong>
                          </div>

                          {trade.quantity !== null &&
                          trade.quantity !== undefined ? (
                            <div className="archive-result-field">
                              <span>
                                {trade.asset_type === "option"
                                  ? "عدد العقود"
                                  : "عدد الأسهم"}
                              </span>
                              <strong>
                                {trade.quantity}
                              </strong>
                            </div>
                          ) : null}

                          {trade.realized_profit_loss !== null &&
                          trade.realized_profit_loss !== undefined ? (
                            <div
                              className={`archive-result-field ${
                                trade.realized_profit_loss > 0
                                  ? "profit"
                                  : trade.realized_profit_loss < 0
                                    ? "loss"
                                    : ""
                              }`}
                            >
                              <span>
                                الربح / الخسارة الفعلية
                              </span>
                              <strong dir="ltr">
                                {trade.realized_profit_loss > 0
                                  ? "+"
                                  : ""}
                                ${trade.realized_profit_loss}
                              </strong>
                            </div>
                          ) : null}

                          {trade.closed_at ? (
                            <div className="archive-result-field">
                              <span>وقت إغلاق الصفقة</span>
                              <strong>
                                {formatDate(
                                  trade.closed_at
                                )}
                              </strong>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ) : null}

                    {trade.notes ? (
                      <div className="archive-note">
                        📝 {trade.notes}
                      </div>
                    ) : null}

                    <div className="archive-media">
                      <div className="archive-media-box">
                        {chartUrl ? (
                          <a
                            href={chartUrl}
                            target="_blank"
                            rel="noreferrer"
                            title="فتح صورة الشارت"
                          >
                            <img
                              src={chartUrl}
                              alt={`شارت ${trade.symbol}`}
                            />
                          </a>
                        ) : (
                          <div className="archive-empty-media">
                            لا توجد صورة شارت.
                          </div>
                        )}
                      </div>

                      <div className="archive-media-box">
                        {contractUrl ? (
                          <a
                            href={contractUrl}
                            target="_blank"
                            rel="noreferrer"
                            title="فتح صورة العقد"
                          >
                            <img
                              src={contractUrl}
                              alt={`عقد ${trade.symbol}`}
                            />
                          </a>
                        ) : (
                          <div className="archive-empty-media">
                            لا توجد صورة عقد.
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="archive-meta">
                      تاريخ إنشاء الصفقة:{" "}
                      {formatDate(trade.created_at)}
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
