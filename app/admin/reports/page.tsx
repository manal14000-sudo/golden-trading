import { receiptsDb } from "@/lib/payments/receipts";
import { daysLeft, isPermanent } from "@/lib/membership/billing";
import { isPaidActive } from "@/lib/membership/lock";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { ReportsTabs } from "@/components/reports-tabs";
import { StatSplit } from "@/components/stat-split";
import { computePeriodStats, PERIOD_STATS_COLUMNS, type PeriodTrade } from "@/lib/trading/period-stats";
import { riyadhToday } from "@/lib/trading/daily-report";

type SearchParams = {
  month?: string;
  from?: string;
  to?: string;
};

// كل التواريخ بتوقيت الرياض (UTC+3)
const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000;

function startOfMonth(month: string) {
  if (!/^\d{4}-\d{2}$/.test(month)) return null;
  const [year, monthNumber] = month.split("-").map(Number);
  if (!year || monthNumber < 1 || monthNumber > 12) return null;
  return new Date(Date.UTC(year, monthNumber - 1, 1) - RIYADH_OFFSET_MS);
}

function nextMonth(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber, 1) - RIYADH_OFFSET_MS);
}

function dateStart(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getTime() - RIYADH_OFFSET_MS);
}

function endExclusiveFromDate(value: string) {
  const date = dateStart(value);
  if (!date) return null;
  return new Date(date.getTime() + 24 * 60 * 60 * 1000);
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams> | SearchParams;
}) {
  const params = await Promise.resolve(searchParams);
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile) {
    throw new Error("تعذر قراءة بيانات الإدارة.");
  }

  if (profile.role !== "admin") redirect("/dashboard");

  const currentMonth = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
  })
    .format(new Date())
    .slice(0, 7);

  const selectedMonth = typeof params.month === "string" ? params.month : "";
  const fromValue = typeof params.from === "string" ? params.from : "";
  const toValue = typeof params.to === "string" ? params.to : "";

  let periodStart: Date | null = null;
  let periodEndExclusive: Date | null = null;
  let periodLabel = "كل الفترات";

  if (fromValue || toValue) {
    periodStart = fromValue ? dateStart(fromValue) : null;
    periodEndExclusive = toValue ? endExclusiveFromDate(toValue) : null;

    if (fromValue && toValue && fromValue === toValue) periodLabel = `يوم ${fromValue}`;
    else if (fromValue && toValue) periodLabel = `من ${fromValue} إلى ${toValue}`;
    else if (fromValue) periodLabel = `من ${fromValue}`;
    else if (toValue) periodLabel = `حتى ${toValue}`;
  } else {
    const month = selectedMonth || currentMonth;
    const monthStart = startOfMonth(month);
    if (monthStart) {
      periodStart = monthStart;
      periodEndExclusive = nextMonth(month);
      periodLabel = selectedMonth ? `شهر ${selectedMonth}` : "الشهر الحالي";
    }
  }

  // نجيب كل الصفقات المنشورة اللي انفتحت قبل نهاية الفترة، لأن الهدف أو الإغلاق ممكن يصير
  // داخل الفترة لصفقة انفتحت قبلها. الحساب بتاريخ كل حدث في computePeriodStats.
  let tradesQuery = supabase
    .from("trades")
    .select(PERIOD_STATS_COLUMNS)
    .eq("send_to_site", true)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .range(0, 4999);

  if (periodEndExclusive) tradesQuery = tradesQuery.lt("created_at", periodEndExclusive.toISOString());

  const { data: tradesData, error: tradesError } = await tradesQuery;
  if (tradesError) {
    throw new Error("تعذر قراءة بيانات الصفقات للتقارير: " + tradesError.message);
  }

  let watchQuery = supabase.from("watchlist_items").select("id, created_at");
  if (periodStart) watchQuery = watchQuery.gte("created_at", periodStart.toISOString());
  if (periodEndExclusive) watchQuery = watchQuery.lt("created_at", periodEndExclusive.toISOString());

  const { data: watchData, error: watchError } = await watchQuery;
  if (watchError) {
    throw new Error("تعذر قراءة شركات المراقبة: " + watchError.message);
  }

  const { count: activeMembers, error: membersError } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "trainee")
    .eq("membership_status", "approved")
    .eq("subscription_status", "active");

  if (membersError) {
    throw new Error("تعذر قراءة عدد الأعضاء النشطين: " + membersError.message);
  }

  const stats = computePeriodStats(
    (tradesData || []) as unknown as PeriodTrade[],
    periodStart ? periodStart.getTime() : null,
    periodEndExclusive ? periodEndExclusive.getTime() : null
  );
  const totalTrades = stats.opened;
  const successfulTrades = stats.hitTarget;
  const stoppedTrades = stats.stopped;
  const activeTrades = stats.active;
  const closedTrades = stats.closed;
  const resolvedTrades = stats.resolved;
  const targetRate = stats.targetRate;
  const today = riyadhToday();

  const chartItems = [
    { label: "حققت أهدافًا", count: successfulTrades, className: "success" },
    { label: "وقف خسارة", count: stoppedTrades, className: "danger" },
    { label: "قائمة / متابعة", count: activeTrades, className: "active" },
    { label: "مغلقة", count: closedTrades, className: "closed" },
  ];
  const chartMax = Math.max(1, ...chartItems.map((item) => item.count));

  // تقرير الاشتراكات: المشتركون المسددون حسب العضوية، ومدفوعات الفترة
  const riyadhDay = (value: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(value);
  const payFrom = periodStart ? riyadhDay(periodStart) : null;
  const payTo = periodEndExclusive ? riyadhDay(new Date(periodEndExclusive.getTime() - 1)) : null;
  let paymentsQuery = (receiptsDb() || supabase).from("membership_payments").select("user_id, plan, amount, paid_at");
  if (payFrom) paymentsQuery = paymentsQuery.gte("paid_at", payFrom);
  if (payTo) paymentsQuery = paymentsQuery.lte("paid_at", payTo);
  const [{ data: memberRows }, { data: periodPayments }] = await Promise.all([
    supabase.from("profiles").select("membership_type, subscription_end_date, membership_trial").eq("role", "trainee"),
    paymentsQuery,
  ]);
  const subs = { silver: 0, gold: 0, diamond: 0, permanent: 0, trial: 0, expiring: 0, unpaid: 0 };
  for (const row of memberRows || []) {
    const type = String(row.membership_type || "");
    if (!isPaidActive(row.membership_type, row.subscription_end_date)) {
      subs.unpaid += 1;
      continue;
    }
    if (isPermanent(row.subscription_end_date)) {
      subs.permanent += 1;
      continue;
    }
    if (row.membership_trial) {
      subs.trial += 1;
      continue;
    }
    if (type === "silver" || type === "gold" || type === "diamond") subs[type] += 1;
    const left = daysLeft(row.subscription_end_date);
    if (left !== null && left <= 7) subs.expiring += 1;
  }
  const paidTotal = subs.silver + subs.gold + subs.diamond;
  const registeredTotal = (memberRows || []).length;
  const paidRate = registeredTotal ? Math.round((paidTotal / registeredTotal) * 100) : 0;
  const payRows = (periodPayments || []) as { user_id: string | null; plan: string | null; amount: number; paid_at: string }[];
  const payByPlan = { silver: 0, gold: 0, diamond: 0 } as Record<string, number>;
  const newByPlan: Record<string, Set<string>> = { silver: new Set(), gold: new Set(), diamond: new Set() };
  for (const row of payRows) {
    if (row.plan && row.plan in newByPlan) newByPlan[row.plan].add(row.user_id || `${row.paid_at}-${row.amount}`);
  }
  const newTotal = newByPlan.silver.size + newByPlan.gold.size + newByPlan.diamond.size;
  let payAmount = 0;
  for (const row of payRows) {
    payAmount += Number(row.amount || 0);
    if (row.plan && row.plan in payByPlan) payByPlan[row.plan] += Number(row.amount || 0);
  }

  return (
    <AppShell
      name={profile.full_name || user.email || "الإدارة"}
      role="admin"
    >
      <section className="reports-page">
        <style>{`
          .reports-page { width:100%; box-sizing:border-box; padding:26px; }
          .reports-hero { display:flex; align-items:flex-end; justify-content:space-between; gap:16px; margin-bottom:18px; }
          .reports-hero h2 { margin:0; color:#f4d35e; font-size:clamp(28px,3vw,40px); }
          .reports-hero p { margin:8px 0 0; color:#aeb1b8; line-height:1.8; }
          .reports-period-badge { padding:10px 13px; border-radius:10px; border:1px solid rgba(216,170,25,.22); background:rgba(216,170,25,.055); color:#f4d35e; font-size:12px; font-weight:900; white-space:nowrap; }
          .reports-card { border:1px solid rgba(216,170,25,.19); background:rgba(255,255,255,.018); border-radius:16px; padding:18px; margin-bottom:18px; }
          .reports-card h3 { color:#f4d35e; margin:0 0 14px; font-size:19px; }
          .reports-filter-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; align-items:end; }
          .reports-field { display:grid; gap:6px; color:#d5d8de; font-size:12px; font-weight:800; }
          .reports-input { width:100%; box-sizing:border-box; min-height:41px; border-radius:9px; border:1px solid #3f3520; background:#0d0f13; color:#fff; padding:9px 10px; outline:none; }
          .reports-actions { display:flex; gap:8px; flex-wrap:wrap; }
          .reports-button { min-height:41px; border-radius:9px; padding:0 14px; border:1px solid #80691f; background:#443613; color:#ffe16a; font-weight:900; cursor:pointer; }
          .reports-reset { min-height:41px; display:inline-flex; align-items:center; justify-content:center; border-radius:9px; padding:0 14px; border:1px solid #3e4148; background:#17191e; color:#c8cbd2; text-decoration:none; font-size:12px; font-weight:800; }
          .reports-filter-note { margin:10px 0 0; color:#747983; font-size:10px; line-height:1.7; }
          .reports-kpis { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; margin-bottom:18px; }
          .report-kpi { padding:17px; min-height:105px; box-sizing:border-box; border-radius:14px; border:1px solid rgba(216,170,25,.18); background:linear-gradient(180deg,#14161b,#0e1014); }
          .report-kpi span { display:block; color:#a9adb5; font-size:12px; font-weight:800; margin-bottom:10px; }
          .report-kpi strong { display:block; font-size:29px; color:#fff; margin-bottom:8px; }
          .report-kpi.success strong { color:#69e58c; }
          .report-kpi.danger strong { color:#ff8a92; }
          .report-kpi.gold strong { color:#f4d35e; }
          .report-kpi.blue strong { color:#8ab8ff; }
          .report-sub { display:block; color:#a9adb5; font-size:12px; font-weight:700; }
          .reports-chart { display:grid; gap:15px; }
          .report-chart-row { display:grid; grid-template-columns:125px minmax(0,1fr) 42px; gap:10px; align-items:center; }
          .report-chart-label { color:#cfd2d8; font-size:12px; font-weight:800; }
          .report-chart-track { height:13px; border-radius:999px; overflow:hidden; border:1px solid #282b31; background:#0a0c10; }
          .report-chart-bar { height:100%; min-width:0; border-radius:inherit; }
          .report-chart-bar.success { background:#3fbf71; }
          .report-chart-bar.danger { background:#c5535c; }
          .report-chart-bar.active { background:#c69c32; }
          .report-chart-bar.closed { background:#757b86; }
          .report-chart-value { color:#f4d35e; text-align:center; font-size:13px; font-weight:900; }
          .reports-summary { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; margin-top:16px; }
          .report-summary-box { border-radius:11px; padding:13px; border:1px solid rgba(255,255,255,.07); background:rgba(255,255,255,.018); }
          .report-summary-box span { color:#8f949e; display:block; font-size:11px; margin-bottom:6px; }
          .report-summary-box strong { color:#f4d35e; font-size:17px; }
          @media (max-width:1150px) { .reports-kpis { grid-template-columns:repeat(3,minmax(0,1fr)); } .reports-filter-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
          @media (max-width:760px) { .reports-page { padding:14px; } .reports-hero { align-items:stretch; flex-direction:column; } .reports-kpis,.reports-filter-grid,.reports-summary { grid-template-columns:1fr; } .reports-actions { width:100%; } .reports-button,.reports-reset { flex:1; } .report-chart-row { grid-template-columns:105px minmax(0,1fr) 34px; } }
        `}</style>

        <ReportsTabs active="stats" />

        <div className="reports-hero">
          <div>
            <h2>📊 التقارير</h2>
            <p>متابعة أداء الصفقات التدريبية ونشاط المنصة.</p>
          </div>
          <div className="reports-period-badge">{periodLabel}</div>
        </div>

        <div className="reports-card">
          <h3>🔎 فلترة التقارير</h3>
          <form method="get" className="reports-filter-grid">
            <label className="reports-field">
              الشهر
              <input name="month" type="month" dir="ltr" lang="en-GB" defaultValue={selectedMonth} className="reports-input" />
            </label>
            <label className="reports-field">
              من تاريخ
              <input name="from" type="date" dir="ltr" lang="en-GB" defaultValue={fromValue} className="reports-input" />
            </label>
            <label className="reports-field">
              إلى تاريخ
              <input name="to" type="date" dir="ltr" lang="en-GB" defaultValue={toValue} className="reports-input" />
            </label>
            <div className="reports-actions">
              <button type="submit" className="reports-button">تطبيق الفلتر</button>
              <Link href={`/admin/reports?from=${today}&to=${today}`} className="reports-reset">اليوم</Link>
              <Link href="/admin/reports" className="reports-reset">الشهر الحالي</Link>
            </div>
          </form>
          <p className="reports-filter-note">إذا أدخلتِ نطاقًا زمنيًا «من / إلى» فسيتم استخدامه بدل اختيار الشهر. «حققت أهدافًا» تحسب الصفقات اللي تحقق فيها هدف خلال الفترة حتى لو انفتحت قبلها، و«وقف خسارة» و«مغلقة» بتاريخ الإغلاق.</p>
        </div>

        <div className="reports-card">
          <h3>💳 تقرير الاشتراكات</h3>
          <div className="reports-kpis">
            <div className="report-kpi gold"><span>من المسجلين ({registeredTotal})</span><strong>{paidTotal} سدّدوا</strong><small className="report-sub">{paidRate}% · {subs.unpaid} لم يسددوا</small></div>
            <div className="report-kpi success"><span>اشتركوا في الفترة</span><strong>{newTotal}</strong><small className="report-sub">🥈 فضية {newByPlan.silver.size} · 👑 ذهبية {newByPlan.gold.size} · 💎 ماسية {newByPlan.diamond.size}</small></div>
            <div className="report-kpi gold"><span>المشتركون المسددون (عضوية سارية)</span><strong>{paidTotal}</strong></div>
            <div className="report-kpi"><span>🥈 الفضية — الأسهم</span><strong>{subs.silver}</strong></div>
            <div className="report-kpi"><span>👑 الذهبية — الأوبشن</span><strong>{subs.gold}</strong></div>
            <div className="report-kpi"><span>💎 الماسية — الأسهم والأوبشن</span><strong>{subs.diamond}</strong></div>
            <div className="report-kpi success"><span>مدفوعات الفترة</span><strong>{payAmount.toLocaleString("en-US")} ريال</strong><small className="report-sub">{payRows.length} عملية سداد</small></div>
            <div className="report-kpi danger"><span>تنتهي خلال 7 أيام</span><strong>{subs.expiring}</strong></div>
            <div className="report-kpi blue"><span>🏆 دائمة · 🎁 تجريبية (بدون رسوم)</span><strong>{subs.permanent} · {subs.trial}</strong></div>
            <div className="report-kpi"><span>بدون عضوية سارية</span><strong>{subs.unpaid}</strong></div>
          </div>
          <div className="reports-summary">
            <div className="report-summary-box"><span>مدفوعات الفضية</span><strong>{payByPlan.silver.toLocaleString("en-US")} ريال</strong></div>
            <div className="report-summary-box"><span>مدفوعات الذهبية</span><strong>{payByPlan.gold.toLocaleString("en-US")} ريال</strong></div>
            <div className="report-summary-box"><span>مدفوعات الماسية</span><strong>{payByPlan.diamond.toLocaleString("en-US")} ريال</strong></div>
          </div>
        </div>

        <div className="reports-kpis">
          <div className="report-kpi gold"><span>صفقات فُتحت في الفترة</span><strong>{totalTrades}</strong><StatSplit stock={stats.stock.opened} option={stats.option.opened} /></div>
          <div className="report-kpi success"><span>حققت أهدافًا</span><strong>{successfulTrades}</strong><StatSplit stock={stats.stock.hitTarget} option={stats.option.hitTarget} color="#69e58c" /></div>
          <div className="report-kpi danger"><span>وقف خسارة</span><strong>{stoppedTrades}</strong><StatSplit stock={stats.stock.stopped} option={stats.option.stopped} color="#ff8a92" /></div>
          <div className="report-kpi"><span>صفقات قائمة / متابعة</span><strong>{activeTrades}</strong><StatSplit stock={stats.stock.active} option={stats.option.active} color="#ffffff" /></div>
          <div className="report-kpi gold"><span>نسبة تحقق الأهداف</span><strong>{targetRate}%</strong><StatSplit stock={stats.stock.targetRate} option={stats.option.targetRate} suffix="%" /></div>
          <div className="report-kpi"><span>صفقات مغلقة</span><strong>{closedTrades}</strong><StatSplit stock={stats.stock.closed} option={stats.option.closed} color="#ffffff" /></div>
          <div className="report-kpi blue"><span>شركات المراقبة المضافة</span><strong>{watchData?.length || 0}</strong></div>
          <div className="report-kpi success"><span>الأعضاء المسجلون</span><strong>{activeMembers ?? 0}</strong></div>
        </div>

        <div className="reports-card">
          <h3>📊 رسم تقارير الإدارة</h3>
          <div className="reports-chart">
            {chartItems.map((item) => (
              <div key={item.label} className="report-chart-row">
                <span className="report-chart-label">{item.label}</span>
                <div className="report-chart-track">
                  <div
                    className={`report-chart-bar ${item.className}`}
                    style={{
                      width: `${Math.max(
                        item.count > 0 ? 5 : 0,
                        Math.round((item.count / chartMax) * 100)
                      )}%`,
                    }}
                  />
                </div>
                <strong className="report-chart-value">{item.count}</strong>
              </div>
            ))}
          </div>

          <div className="reports-summary">
            <div className="report-summary-box"><span>الصفقات المحسومة</span><strong>{resolvedTrades}</strong></div>
            <div className="report-summary-box"><span>تحقق الأهداف من المحسومة</span><strong>{targetRate}%</strong></div>
            <div className="report-summary-box"><span>الفترة المعروضة</span><strong style={{ fontSize:13 }}>{periodLabel}</strong></div>
          </div>
        </div>

      </section>
    </AppShell>
  );
}
