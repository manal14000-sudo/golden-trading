import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { ReportsTabs } from "@/components/reports-tabs";
import { DailyReportSheet } from "@/components/daily-report-sheet";
import { DailyReportPrintButton } from "@/components/daily-report-controls";
import {
  buildDailyReport,
  isDateKey,
  riyadhDayBounds,
  riyadhToday,
  shiftDateKey,
  type DailyReportTrade,
} from "@/lib/trading/daily-report";

// التقرير اليومي للمدربة فقط: جدول متابعة الأوبشن والأسهم ليوم تختاره، جاهز للطباعة.
// قراءة فقط: لا يرسل شيئًا للتليجرام ولا للمتدربات.

const TARGET_FIELDS = Array.from({ length: 6 }, (_, i) => [
  `chart_target_${i + 1}`,
  `contract_target_${i + 1}`,
  `chart_target_${i + 1}_hit_at`,
  `contract_target_${i + 1}_hit_at`,
]).flat();

const REPORT_SELECT = [
  "id",
  "symbol",
  "company_name",
  "asset_type",
  "option_type",
  "strike_price",
  "expiration_date",
  "entry_price",
  "option_entry_price",
  "status",
  "closed_at",
  "created_at",
  ...TARGET_FIELDS,
].join(",");

export default async function AdminDailyReportPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }> | { date?: string };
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

  const today = riyadhToday();
  const dateKey = isDateKey(params.date) ? params.date : today;
  const { end } = riyadhDayBounds(dateKey);

  // الصفقات المنشورة على المنصة اللي انفتحت قبل نهاية اليوم، والفلترة الباقية في الكود
  const { data, error } = await supabase
    .from("trades")
    .select(REPORT_SELECT)
    .eq("send_to_site", true)
    .is("deleted_at", null)
    .lt("created_at", new Date(end).toISOString())
    .order("created_at", { ascending: false })
    .limit(400);

  if (error) {
    throw new Error("تعذر قراءة الصفقات للتقرير اليومي: " + error.message);
  }

  const companies = buildDailyReport((data || []) as unknown as DailyReportTrade[], dateKey);

  return (
    <AppShell name={profile.full_name || user.email || "الإدارة"} role="admin">
      <section className="dr-wrap">
        <style>{`
          .dr-wrap { width:100%; box-sizing:border-box; padding:26px; }
          .dr-hero { display:flex; align-items:flex-end; justify-content:space-between; gap:16px; margin-bottom:14px; flex-wrap:wrap; }
          .dr-hero-title { color:#f4d35e; font-size:clamp(26px,3vw,36px); font-weight:900; }
          .dr-hero-sub { margin-top:6px; color:#aeb1b8; font-size:13px; line-height:1.8; }
          .dr-toolbar { display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:16px; }
          .dr-date-form { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
          .dr-date-input { min-height:41px; border-radius:9px; border:1px solid #3f3520; background:#0d0f13; color:#fff; padding:0 10px; color-scheme:dark; }
          .dr-btn { min-height:41px; display:inline-flex; align-items:center; justify-content:center; border-radius:9px; padding:0 14px; border:1px solid #3e4148; background:#17191e; color:#c8cbd2; font-size:13px; font-weight:900; text-decoration:none; cursor:pointer; font-family:inherit; }
          .dr-btn-gold, .dr-btn-print { border-color:#80691f; background:#443613; color:#ffe16a; }
          .dr-btn-print { margin-inline-start:auto; }
          @media (max-width:760px) { .dr-wrap { padding:14px; } .dr-btn-print { margin-inline-start:0; } }
        `}</style>

        <ReportsTabs active="daily" />

        <div className="dr-hero dr-screen-only">
          <div>
            <div className="dr-hero-title">🗓️ التقرير اليومي</div>
            <div className="dr-hero-sub">
              الشركات المتاحة في اليوم المختار مع أهدافها، والأهداف المتحققة عليها دائرة خضراء. اتجاه الشركة تختارينه بنفسك قبل الطباعة.
            </div>
          </div>
        </div>

        <div className="dr-toolbar dr-screen-only">
          <form method="get" className="dr-date-form">
            <input
              name="date"
              type="date"
              defaultValue={dateKey}
              max={today}
              className="dr-date-input"
              aria-label="تاريخ التقرير"
            />
            <button type="submit" className="dr-btn dr-btn-gold">عرض</button>
          </form>
          <Link href={`/admin/reports/daily?date=${shiftDateKey(dateKey, -1)}`} className="dr-btn">
            → اليوم السابق
          </Link>
          {dateKey < today ? (
            <Link href={`/admin/reports/daily?date=${shiftDateKey(dateKey, 1)}`} className="dr-btn">
              اليوم التالي ←
            </Link>
          ) : null}
          {dateKey !== today ? (
            <Link href="/admin/reports/daily" className="dr-btn">اليوم</Link>
          ) : null}
          <DailyReportPrintButton />
        </div>

        <DailyReportSheet companies={companies} dateKey={dateKey} />
      </section>
    </AppShell>
  );
}
