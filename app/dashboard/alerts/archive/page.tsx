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
  created_at: string;
  published_at: string | null;
};

type SearchParams = {
  q?: string;
  type?: string;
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
      dateStyle: "medium",
      timeStyle: "short",
    }
  ).format(date);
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
    period: string;
  },
  page: number
) {
  const params = new URLSearchParams();

  if (current.q) {
    params.set("q", current.q);
  }

  if (current.type !== "all") {
    params.set("type", current.type);
  }

  if (current.period !== "all") {
    params.set("period", current.period);
  }

  if (page > 1) {
    params.set("page", String(page));
  }

  const query = params.toString();

  return query
    ? `/dashboard/alerts/archive?${query}`
    : "/dashboard/alerts/archive";
}

export default async function TraineeAlertsArchivePage({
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

  const q = String(params.q || "")
    .trim()
    .toUpperCase()
    .slice(0, 30);

  const type =
    String(params.type || "all");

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
      "id, symbol, alert_type, title, message, price, source, created_at, published_at",
      {
        count: "exact",
      }
    )
    .eq("status", "published")
    .eq("publish_to_platform", true);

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
      "published_at",
      {
        ascending: false,
        nullsFirst: false,
      }
    )
    .order(
      "created_at",
      { ascending: false }
    )
    .range(from, to);

  if (alertsError) {
    throw new Error(
      "تعذر قراءة سجل التنبيهات: " +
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
        totalCount / PAGE_SIZE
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
    period,
  };

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "المتدربة"
      }
      role="trainee"
    >
      <section className="trainee-alerts-archive">
        <style>{`
          .trainee-alerts-archive{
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
            font-weight:1000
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
              1.3fr repeat(2,minmax(160px,.7fr));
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
            font-size:15px;
            direction:ltr
          }

          .archive-type{
            margin-top:4px;
            color:#aeb3bc;
            font-size:11px;
            font-weight:800
          }

          .archive-price{
            padding:5px 8px;
            border-radius:9px;
            border:1px solid rgba(255,255,255,.08);
            background:rgba(255,255,255,.03);
            color:#fff;
            font-size:11px;
            font-weight:1000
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
            padding-top:9px;
            border-top:1px solid rgba(255,255,255,.045);
            color:#868d97;
            font-size:10px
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


          /* =========================================
             LIGHT THEME — ALERTS ARCHIVE
             Colors only. Typography and responsive sizing stay unchanged.
             ========================================= */

          .gt-shell.gt-theme-light .trainee-alerts-archive {
            color: #17343a;
          }

          .gt-shell.gt-theme-light .archive-head h1 {
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .archive-head p {
            color: #385b60 !important;
          }

          .gt-shell.gt-theme-light .archive-back {
            color: #2f7f86 !important;
            border-color: rgba(79,191,195,.34) !important;
            background: rgba(79,191,195,.10) !important;
          }

          .gt-shell.gt-theme-light .archive-back:hover {
            background: rgba(79,191,195,.16) !important;
            border-color: rgba(47,127,134,.52) !important;
          }

          .gt-shell.gt-theme-light .archive-filter-card,
          .gt-shell.gt-theme-light .archive-results {
            border-color: rgba(79,191,195,.22) !important;
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #f7faf9
              ) !important;
            box-shadow:
              0 10px 24px rgba(47,127,134,.07) !important;
          }

          .gt-shell.gt-theme-light .archive-field {
            color: #294b50 !important;
          }

          .gt-shell.gt-theme-light .archive-input,
          .gt-shell.gt-theme-light .archive-select {
            border-color: rgba(79,191,195,.30) !important;
            background: #ffffff !important;
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light .archive-input:focus,
          .gt-shell.gt-theme-light .archive-select:focus {
            border-color: #4fbfc3 !important;
            box-shadow:
              0 0 0 3px rgba(79,191,195,.10) !important;
          }

          .gt-shell.gt-theme-light .archive-submit {
            border-color: #2f7f86 !important;
            background:
              linear-gradient(
                180deg,
                #63c9cc,
                #4fbfc3
              ) !important;
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light .archive-reset {
            border-color: rgba(138,115,184,.32) !important;
            background: #eee8f7 !important;
            color: #69538f !important;
          }

          .gt-shell.gt-theme-light .archive-summary strong {
            color: #2f7f86 !important;
          }

          .gt-shell.gt-theme-light .archive-summary span {
            color: #61767a !important;
          }

          .gt-shell.gt-theme-light .archive-alert {
            border-color: rgba(79,191,195,.20) !important;
            background:
              linear-gradient(
                180deg,
                #ffffff,
                #f8fbfb
              ) !important;
            box-shadow:
              0 7px 18px rgba(47,127,134,.05) !important;
          }

          .gt-shell.gt-theme-light .archive-alert-top,
          .gt-shell.gt-theme-light .archive-alert-top > div,
          .gt-shell.gt-theme-light .archive-symbol,
          .gt-shell.gt-theme-light .archive-type {
            background: transparent !important;
            box-shadow: none !important;
          }

          .gt-shell.gt-theme-light .archive-symbol {
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light .archive-type {
            color: #506b70 !important;
          }

          .gt-shell.gt-theme-light .archive-price {
            border-color: rgba(79,191,195,.26) !important;
            background: #eef6f6 !important;
            color: #17343a !important;
          }

          .gt-shell.gt-theme-light .archive-message {
            color: #294b50 !important;
          }

          .gt-shell.gt-theme-light .archive-meta {
            border-top-color: rgba(79,191,195,.16) !important;
            color: #61767a !important;
          }

          .gt-shell.gt-theme-light .archive-empty {
            color: #5a7176 !important;
          }

          .gt-shell.gt-theme-light .archive-page-link {
            border-color: rgba(79,191,195,.24) !important;
            background: #eef6f6 !important;
            color: #3a646a !important;
          }

          .gt-shell.gt-theme-light .archive-page-current {
            border-color: rgba(184,134,11,.58) !important;
            background:
              linear-gradient(
                180deg,
                #efe5b5,
                #dfcf7d
              ) !important;
            color: #5b4300 !important;
          }

          @media(max-width:800px){
            .archive-filters{
              grid-template-columns:1fr
            }
          }

          @media(max-width:560px){
            .trainee-alerts-archive{
              padding:13px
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
              📚 سجل التنبيهات
            </h1>

            <p>
              جميع التنبيهات المنشورة لك،
              مع البحث والفلترة و20 تنبيهًا
              في كل صفحة.
            </p>
          </div>

          <a
            href="/dashboard/alerts"
            className="archive-back gt-back-pill"
          >
            <BackArrow />
            العودة للتنبيهات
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
                href="/dashboard/alerts/archive"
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

                    {alert.price !== null ? (
                      <span className="archive-price">
                        💰 {alert.price}
                      </span>
                    ) : null}
                  </div>

                  {alert.title ? (
                    <div className="archive-type">
                      {alert.title}
                    </div>
                  ) : null}

                  <div className="archive-message">
                    {alert.message}
                  </div>

                  <div className="archive-meta">
                    <span>
                      {alert.source === "tradingview"
                        ? "📡 TradingView"
                        : "✍️ من المدربة"}
                    </span>

                    <span>
                      {formatDate(
                        alert.published_at ||
                          alert.created_at
                      )}
                    </span>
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
