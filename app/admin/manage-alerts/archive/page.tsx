import { redirect } from "next/navigation";
import { BackArrow } from "@/components/back-arrow";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

type AlertRow = {
  id: string;
  symbol: string | null;
  alert_type: string;
  title: string | null;
  message: string;
  price: number | null;
  source: string;
  status: string;
  publish_to_platform: boolean;
  publish_to_telegram: boolean;
  created_at: string;
  published_at: string | null;
};

type SearchParams = {
  q?: string;
  type?: string;
  status?: string;
  period?: string;
  page?: string;
};

const PAGE_SIZE = 20;

const alertTypeLabels: Record<string, string> = {
  entry: "دخول",
  target1: "الهدف الأول",
  target2: "الهدف الثاني",
  target3: "الهدف الثالث",
  chart_target1: "هدف الشارت الأول",
  chart_target2: "هدف الشارت الثاني",
  chart_target3: "هدف الشارت الثالث",
  chart_target4: "هدف الشارت الرابع",
  chart_target5: "هدف الشارت الخامس",
  chart_target6: "هدف الشارت السادس",
  contract_target1: "هدف العقد الأول",
  contract_target2: "هدف العقد الثاني",
  contract_target3: "هدف العقد الثالث",
  contract_target4: "هدف العقد الرابع",
  contract_target5: "هدف العقد الخامس",
  contract_target6: "هدف العقد السادس",
  exit: "خروج",
  stop_loss: "وقف خسارة",
  watch: "مراقبة",
  average_adjustment: "تعديل المتوسط",
  support_zone: "منطقة دعم",
  resistance_zone: "منطقة مقاومة",
  custom: "تنبيه مخصص",
};

const alertTypeIcons: Record<string, string> = {
  entry: "🟢",
  target1: "🎯",
  target2: "🎯",
  target3: "🏆",
  chart_target1: "🎯",
  chart_target2: "🎯",
  chart_target3: "🎯 🏆",
  chart_target4: "🎯 🚀",
  chart_target5: "🎯 ✈️",
  chart_target6: "🎯 🔥",
  contract_target1: "💰",
  contract_target2: "💰",
  contract_target3: "💰 🏆",
  contract_target4: "💰 🚀",
  contract_target5: "💰 ✈️",
  contract_target6: "💰 🔥",
  exit: "🟠",
  stop_loss: "🛑",
  watch: "👀",
  average_adjustment: "⚖️",
  support_zone: "🟢",
  resistance_zone: "🔴",
  custom: "🔔",
};

function formatDate(value: string | null) {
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

function statusLabel(status: string) {
  switch (status) {
    case "published":
      return "منشور";
    case "pending":
      return "بانتظار المراجعة";
    case "rejected":
      return "مرفوض";
    default:
      return status || "—";
  }
}

function statusClass(status: string) {
  switch (status) {
    case "published":
      return "published";
    case "pending":
      return "pending";
    case "rejected":
      return "rejected";
    default:
      return "";
  }
}

function sourceLabel(source: string) {
  if (source === "tradingview") {
    return "TradingView";
  }

  if (source === "manual") {
    return "يدوي";
  }

  return source || "—";
}

function periodStart(period: string) {
  const now = new Date();

  if (period === "today") {
    const formatter = new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone: "Asia/Riyadh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }
    );

    const parts = formatter
      .formatToParts(now)
      .reduce<Record<string, string>>(
        (acc, part) => {
          if (part.type !== "literal") {
            acc[part.type] = part.value;
          }
          return acc;
        },
        {}
      );

    return new Date(
      `${parts.year}-${parts.month}-${parts.day}T00:00:00+03:00`
    ).toISOString();
  }

  if (period === "week") {
    return new Date(
      now.getTime() -
        7 * 24 * 60 * 60 * 1000
    ).toISOString();
  }

  if (period === "month") {
    return new Date(
      now.getTime() -
        30 * 24 * 60 * 60 * 1000
    ).toISOString();
  }

  return null;
}

function buildArchiveUrl(
  current: {
    q: string;
    type: string;
    status: string;
    period: string;
  },
  page: number
) {
  const params =
    new URLSearchParams();

  if (current.q) {
    params.set("q", current.q);
  }

  if (current.type !== "all") {
    params.set("type", current.type);
  }

  if (current.status !== "all") {
    params.set(
      "status",
      current.status
    );
  }

  if (current.period !== "all") {
    params.set(
      "period",
      current.period
    );
  }

  if (page > 1) {
    params.set(
      "page",
      String(page)
    );
  }

  const query = params.toString();

  return query
    ? `/admin/manage-alerts/archive?${query}`
    : "/admin/manage-alerts/archive";
}

export default async function AlertsArchivePage({
  searchParams,
}: {
  searchParams:
    | Promise<SearchParams>
    | SearchParams;
}) {
  const params =
    await Promise.resolve(searchParams);

  const supabase =
    await createClient();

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

  if (
    profileError ||
    !profile ||
    profile.role !== "admin"
  ) {
    redirect("/dashboard");
  }

  const q =
    String(params.q || "")
      .trim()
      .toUpperCase()
      .slice(0, 30);

  const type =
    String(params.type || "all");

  const status =
    String(params.status || "all");

  const period =
    String(params.period || "all");

  const rawPage =
    Number(params.page || "1");

  const currentPage =
    Number.isFinite(rawPage) &&
    rawPage > 0
      ? Math.floor(rawPage)
      : 1;

  const from =
    (currentPage - 1) *
    PAGE_SIZE;

  const to =
    from + PAGE_SIZE - 1;

  let query = supabase
    .from("alerts")
    .select(
      "id, symbol, alert_type, title, message, price, source, status, publish_to_platform, publish_to_telegram, created_at, published_at",
      {
        count: "exact",
      }
    );

  if (q) {
    query = query.ilike(
      "symbol",
      `%${q}%`
    );
  }

  if (
    type !== "all" &&
    Object.prototype.hasOwnProperty.call(
      alertTypeLabels,
      type
    )
  ) {
    query = query.eq(
      "alert_type",
      type
    );
  }

  if (
    status === "published" ||
    status === "pending" ||
    status === "rejected"
  ) {
    query = query.eq(
      "status",
      status
    );
  }

  const startDate =
    periodStart(period);

  if (startDate) {
    query = query.gte(
      "created_at",
      startDate
    );
  }

  const {
    data: alertsData,
    error: alertsError,
    count,
  } = await query
    .order(
      "created_at",
      { ascending: false }
    )
    .range(from, to);

  if (alertsError) {
    throw new Error(
      "تعذر قراءة أرشيف التنبيهات: " +
        alertsError.message
    );
  }

  const alerts =
    (alertsData || []) as AlertRow[];

  const totalCount =
    count || 0;

  const totalPages =
    Math.max(
      1,
      Math.ceil(
        totalCount /
          PAGE_SIZE
      )
    );

  const safePage =
    Math.min(
      currentPage,
      totalPages
    );

  const currentFilters = {
    q,
    type,
    status,
    period,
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
      <section className="alerts-archive-page">
        <style>{`
          .alerts-archive-page{
            width:100%;
            box-sizing:border-box;
            padding:24px
          }

          .archive-head{
            display:flex;
            align-items:flex-end;
            justify-content:space-between;
            gap:16px;
            flex-wrap:wrap;
            margin-bottom:18px
          }

          .archive-head h1{
            margin:0;
            color:#f4d35e;
            font-size:clamp(27px,3vw,38px)
          }

          .archive-head p{
            margin:8px 0 0;
            color:#aeb3bc;
            line-height:1.8
          }

          .archive-back{
            display:inline-flex;
            align-items:center;
            justify-content:center;
            min-height:42px;
            padding:0 14px;
            border-radius:10px;
            border:1px solid rgba(244,211,94,.32);
            background:rgba(216,170,25,.06);
            color:#f4d35e;
            text-decoration:none;
            font-size:13px;
            font-weight:1000;
            transition:
              transform .12s ease,
              background .18s ease,
              border-color .18s ease
          }

          .archive-back:hover{
            transform:translateY(-1px);
            background:rgba(216,170,25,.13);
            border-color:rgba(244,211,94,.62)
          }

          .archive-filter-card,
          .archive-results{
            border:1px solid rgba(216,170,25,.21);
            border-radius:16px;
            background:linear-gradient(180deg,#15171c,#0e1014);
            padding:17px
          }

          .archive-filter-card{
            margin-bottom:16px
          }

          .archive-filters{
            display:grid;
            grid-template-columns:
              1.3fr repeat(3,minmax(150px,.7fr));
            gap:11px;
            align-items:end
          }

          .archive-field{
            display:grid;
            gap:7px;
            color:#e4e6ea;
            font-size:12px;
            font-weight:900
          }

          .archive-input,
          .archive-select{
            width:100%;
            min-height:43px;
            box-sizing:border-box;
            border:1px solid #44391f;
            border-radius:10px;
            background:#0c0e12;
            color:#fff;
            padding:9px 11px;
            outline:none
          }

          .archive-input:focus,
          .archive-select:focus{
            border-color:#d8aa19;
            box-shadow:0 0 0 2px rgba(216,170,25,.08)
          }

          .archive-filter-actions{
            display:flex;
            gap:8px;
            flex-wrap:wrap;
            margin-top:12px
          }

          .archive-submit,
          .archive-reset{
            display:inline-flex;
            align-items:center;
            justify-content:center;
            min-height:40px;
            padding:0 14px;
            border-radius:9px;
            font-size:12px;
            font-weight:1000;
            text-decoration:none;
            cursor:pointer
          }

          .archive-submit{
            border:1px solid #8a6e20;
            background:#4a3912;
            color:#ffe16a
          }

          .archive-reset{
            border:1px solid #3b4048;
            background:#171a20;
            color:#d9dde4
          }

          .archive-summary{
            display:flex;
            align-items:center;
            justify-content:space-between;
            gap:12px;
            flex-wrap:wrap;
            margin-bottom:13px
          }

          .archive-summary strong{
            color:#f4d35e
          }

          .archive-summary span{
            color:#949ba5;
            font-size:12px
          }

          .archive-list{
            display:grid;
            gap:10px
          }

          .archive-alert{
            border:1px solid #2d3138;
            border-radius:12px;
            background:#101217;
            padding:13px
          }

          .archive-alert-top{
            display:flex;
            align-items:flex-start;
            justify-content:space-between;
            gap:12px;
            flex-wrap:wrap
          }

          .archive-symbol{
            color:#f4d35e;
            font-weight:1000;
            font-size:15px
          }

          .archive-type{
            margin-top:4px;
            color:#aeb3bc;
            font-size:11px;
            font-weight:800
          }

          .archive-message{
            margin-top:9px;
            color:#e3e6eb;
            line-height:1.75;
            white-space:pre-wrap
          }

          .archive-meta{
            display:flex;
            gap:8px 14px;
            flex-wrap:wrap;
            margin-top:10px;
            color:#868d97;
            font-size:10px
          }

          .archive-status{
            display:inline-flex;
            align-items:center;
            justify-content:center;
            min-width:95px;
            padding:5px 8px;
            border-radius:999px;
            font-size:10px;
            font-weight:1000;
            border:1px solid transparent
          }

          .archive-status.published{
            color:#82efa7;
            background:rgba(64,180,96,.09);
            border-color:rgba(90,220,125,.24)
          }

          .archive-status.pending{
            color:#ffe16a;
            background:rgba(216,170,25,.08);
            border-color:rgba(244,211,94,.24)
          }

          .archive-status.rejected{
            color:#ff9199;
            background:rgba(180,48,58,.09);
            border-color:rgba(255,110,120,.24)
          }

          .archive-channels{
            display:flex;
            gap:5px;
            flex-wrap:wrap;
            margin-top:9px
          }

          .archive-channel{
            padding:4px 7px;
            border-radius:999px;
            border:1px solid rgba(255,255,255,.08);
            background:rgba(255,255,255,.025);
            color:#aeb3bc;
            font-size:9px;
            font-weight:900
          }

          .archive-empty{
            padding:38px 18px;
            text-align:center;
            color:#aeb3bc
          }

          .archive-pagination{
            display:flex;
            align-items:center;
            justify-content:center;
            gap:8px;
            flex-wrap:wrap;
            margin-top:16px
          }

          .archive-page-link,
          .archive-page-current{
            display:inline-flex;
            align-items:center;
            justify-content:center;
            min-width:40px;
            min-height:38px;
            padding:0 10px;
            border-radius:9px;
            text-decoration:none;
            font-size:11px;
            font-weight:1000
          }

          .archive-page-link{
            border:1px solid #363b43;
            background:#15181e;
            color:#d6dae0
          }

          .archive-page-current{
            border:1px solid #8a6e20;
            background:#4a3912;
            color:#ffe16a
          }

          @media(max-width:950px){
            .archive-filters{
              grid-template-columns:repeat(2,minmax(0,1fr))
            }
          }

          @media(max-width:620px){
            .alerts-archive-page{
              padding:14px
            }

            .archive-filters{
              grid-template-columns:1fr
            }

            .archive-filter-actions,
            .archive-filter-actions > *{
              width:100%
            }
          }
        `}</style>

        <div className="archive-head">
          <div>
            <h1>
              📚 أرشيف التنبيهات
            </h1>

            <p>
              السجل الكامل للتنبيهات مع البحث
              والفلترة، 20 تنبيهًا في كل صفحة.
            </p>
          </div>

          <a
            href="/admin/manage-alerts"
            className="archive-back gt-back-pill"
          >
            <BackArrow />
            العودة لمركز التنبيهات
          </a>
        </div>

        <div className="archive-filter-card">
          <form method="get">
            <div className="archive-filters">
              <label className="archive-field">
                البحث برمز الشركة

                <input
                  name="q"
                  defaultValue={q}
                  placeholder="مثال: NVDA أو SPX"
                  className="archive-input"
                />
              </label>

              <label className="archive-field">
                نوع التنبيه

                <select
                  name="type"
                  defaultValue={type}
                  className="archive-select"
                >
                  <option value="all">
                    كل الأنواع
                  </option>

                  {Object.entries(
                    alertTypeLabels
                  ).map(
                    ([value, label]) => (
                      <option
                        key={value}
                        value={value}
                      >
                        {alertTypeIcons[value]}{" "}
                        {label}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label className="archive-field">
                حالة التنبيه

                <select
                  name="status"
                  defaultValue={status}
                  className="archive-select"
                >
                  <option value="all">
                    كل الحالات
                  </option>
                  <option value="published">
                    ✅ منشور
                  </option>
                  <option value="pending">
                    🕒 بانتظار المراجعة
                  </option>
                  <option value="rejected">
                    ❌ مرفوض
                  </option>
                </select>
              </label>

              <label className="archive-field">
                الفترة

                <select
                  name="period"
                  defaultValue={period}
                  className="archive-select"
                >
                  <option value="all">
                    كل الفترات
                  </option>
                  <option value="today">
                    اليوم
                  </option>
                  <option value="week">
                    آخر 7 أيام
                  </option>
                  <option value="month">
                    آخر 30 يومًا
                  </option>
                </select>
              </label>
            </div>

            <div className="archive-filter-actions">
              <button
                type="submit"
                className="archive-submit"
              >
                🔎 تطبيق الفلاتر
              </button>

              <a
                href="/admin/manage-alerts/archive"
                className="archive-reset"
              >
                ↺ مسح الفلاتر
              </a>
            </div>
          </form>
        </div>

        <div className="archive-results">
          <div className="archive-summary">
            <strong>
              النتائج: {totalCount}
            </strong>

            <span>
              الصفحة {safePage} من{" "}
              {totalPages}
            </span>
          </div>

          {alerts.length === 0 ? (
            <div className="archive-empty">
              لا توجد تنبيهات مطابقة للفلاتر الحالية.
            </div>
          ) : (
            <div className="archive-list">
              {alerts.map((alert) => (
                <article
                  key={alert.id}
                  className="archive-alert"
                >
                  <div className="archive-alert-top">
                    <div>
                      <div className="archive-symbol">
                        {alertTypeIcons[
                          alert.alert_type
                        ] || "🔔"}{" "}
                        {alert.symbol ||
                          alert.title ||
                          "تنبيه"}
                      </div>

                      <div className="archive-type">
                        {alertTypeLabels[
                          alert.alert_type
                        ] ||
                          alert.alert_type}
                      </div>
                    </div>

                    <span
                      className={`archive-status ${statusClass(
                        alert.status
                      )}`}
                    >
                      {statusLabel(
                        alert.status
                      )}
                    </span>
                  </div>

                  {alert.title ? (
                    <div className="archive-type">
                      {alert.title}
                    </div>
                  ) : null}

                  <div className="archive-message">
                    {alert.message}
                  </div>

                  <div className="archive-channels">
                    {alert.publish_to_platform ? (
                      <span className="archive-channel">
                        🌐 المنصة
                      </span>
                    ) : null}

                    {alert.publish_to_telegram ? (
                      <span className="archive-channel">
                        ✈️ Telegram
                      </span>
                    ) : null}

                    {!alert.publish_to_platform &&
                    !alert.publish_to_telegram ? (
                      <span className="archive-channel">
                        بدون قناة نشر
                      </span>
                    ) : null}
                  </div>

                  <div className="archive-meta">
                    <span>
                      المصدر:{" "}
                      {sourceLabel(
                        alert.source
                      )}
                    </span>

                    {alert.price !== null ? (
                      <span>
                        السعر: {alert.price}
                      </span>
                    ) : null}

                    <span>
                      الإنشاء:{" "}
                      {formatDate(
                        alert.created_at
                      )}
                    </span>

                    {alert.published_at ? (
                      <span>
                        النشر:{" "}
                        {formatDate(
                          alert.published_at
                        )}
                      </span>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}

          {totalPages > 1 ? (
            <div className="archive-pagination">
              {safePage > 1 ? (
                <a
                  className="archive-page-link"
                  href={buildArchiveUrl(
                    currentFilters,
                    safePage - 1
                  )}
                >
                  السابق
                </a>
              ) : null}

              <span className="archive-page-current">
                {safePage}
              </span>

              {safePage < totalPages ? (
                <a
                  className="archive-page-link"
                  href={buildArchiveUrl(
                    currentFilters,
                    safePage + 1
                  )}
                >
                  التالي
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>
    </AppShell>
  );
}
