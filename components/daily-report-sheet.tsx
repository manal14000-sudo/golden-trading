import { contractTitle } from "@/lib/ui/contract-card";
import { getArabicCompanyNameBySymbol } from "@/lib/company-names";
import type { ReportCompany, ReportLeg, ReportTarget } from "@/lib/trading/daily-report";
import { DailyReportDirection } from "@/components/daily-report-controls";

const TARGET_LABELS = ["الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس"];
const COMPANIES_PER_PAGE = 8;

function arabicDate(dateKey: string, options: Intl.DateTimeFormatOptions, calendar = "gregory") {
  return new Intl.DateTimeFormat(`ar-SA-u-ca-${calendar}-nu-latn`, { timeZone: "UTC", ...options }).format(
    new Date(`${dateKey}T12:00:00Z`)
  );
}

function TargetCells({ targets, blank }: { targets: ReportTarget[] | null; blank?: boolean }) {
  return (
    <>
      {TARGET_LABELS.map((label, index) => {
        const target = targets?.[index];
        const className = blank
          ? "dr-t dr-t-off"
          : target?.hit
            ? target.today
              ? "dr-t is-hit is-today"
              : "dr-t is-hit"
            : "dr-t";
        return (
          <td key={label} className={className}>
            {target?.value ? <span className="dr-t-val">{target.value}</span> : null}
          </td>
        );
      })}
    </>
  );
}

function LegCells({ leg, kind }: { leg: ReportLeg | null; kind: "option" | "stock" }) {
  return (
    <>
      <td className="dr-entry">
        {leg?.entry ? <span className="dr-entry-val">{leg.entry}</span> : null}
        {leg?.tag === "waiting" ? <span className="dr-tag">بانتظار الدخول</span> : null}
        {leg?.tag === "closedToday" ? <span className="dr-tag dr-tag-closed">أُغلقت في هذا اليوم</span> : null}
      </td>
      <td className="dr-days">
        {kind === "option" && leg?.daysLeft !== null && leg?.daysLeft !== undefined ? (
          <>
            <span className="dr-days-num">
              {leg.daysLeft === 0 ? "ينتهي اليوم" : `${leg.daysLeft} ${leg.daysLeft <= 10 && leg.daysLeft > 2 ? "أيام" : "يوم"}`}
            </span>
            {leg.expiry ? <span className="dr-days-date">{arabicDate(leg.expiry, { day: "numeric", month: "long" })}</span> : null}
          </>
        ) : null}
      </td>
    </>
  );
}

function CompanyRows({ company, dateKey }: { company: ReportCompany; dateKey: string }) {
  const name = getArabicCompanyNameBySymbol(company.symbol, company.companyName);
  const side = company.optionType;

  return (
    <>
      <tr className="dr-row dr-row-option">
        <td className="dr-company" rowSpan={2}>
          <span className="dr-symbol">{company.symbol}</span>
          {name && name !== company.symbol ? <span className="dr-name">{name}</span> : null}
          {company.contract ? (
            <span className="dr-contract" dir="ltr">
              {contractTitle(company.contract)}
            </span>
          ) : null}
          <span className="dr-side">
            <span className={side === "call" ? "dr-side-opt is-on dr-call" : "dr-side-opt"}>
              <span className="dr-box">{side === "call" ? "✓" : ""}</span>كول
            </span>
            <span className={side === "put" ? "dr-side-opt is-on dr-put" : "dr-side-opt"}>
              <span className="dr-box">{side === "put" ? "✓" : ""}</span>بوت
            </span>
          </span>
        </td>
        <LegCells leg={company.option} kind="option" />
        <td className="dr-direction" rowSpan={2}>
          <DailyReportDirection storageKey={`gt-daily-report:${dateKey}:${company.symbol}:${company.option?.tradeId ?? company.stock?.tradeId ?? ""}`} />
        </td>
        <td className="dr-type dr-type-option">أوبشن</td>
        <TargetCells targets={company.option?.companyTargets ?? null} />
        <TargetCells targets={company.option?.contractTargets ?? null} />
        <td className="dr-notes" rowSpan={2} />
      </tr>
      <tr className="dr-row dr-row-stock">
        <LegCells leg={company.stock} kind="stock" />
        <td className="dr-type dr-type-stock">أسهم</td>
        <TargetCells targets={company.stock?.companyTargets ?? null} />
        <TargetCells targets={null} blank />
      </tr>
    </>
  );
}

function HeaderRows() {
  return (
    <thead>
      <tr>
        <th rowSpan={2} className="dr-h dr-h-company">الشركة</th>
        <th rowSpan={2} className="dr-h dr-h-entry">الدخول</th>
        <th rowSpan={2} className="dr-h dr-h-days">كم تبقى على العقد؟</th>
        <th rowSpan={2} className="dr-h dr-h-dir">اتجاه الشركة</th>
        <th colSpan={7} className="dr-h dr-h-group">أهداف الشركة</th>
        <th colSpan={6} className="dr-h dr-h-group dr-h-contract">أهداف عقد الأوبشن</th>
        <th rowSpan={2} className="dr-h dr-h-notes">ملاحظات</th>
      </tr>
      <tr>
        <th className="dr-sub dr-sub-type">النوع</th>
        {TARGET_LABELS.map((label) => (
          <th key={`c-${label}`} className="dr-sub">{label}</th>
        ))}
        {TARGET_LABELS.map((label) => (
          <th key={`k-${label}`} className="dr-sub dr-sub-contract">{label}</th>
        ))}
      </tr>
    </thead>
  );
}

export function DailyReportSheet({ companies, dateKey }: { companies: ReportCompany[]; dateKey: string }) {
  const pages: ReportCompany[][] = [];
  for (let i = 0; i < companies.length; i += COMPANIES_PER_PAGE) {
    pages.push(companies.slice(i, i + COMPANIES_PER_PAGE));
  }
  if (pages.length === 0) pages.push([]);

  const weekdayDate = arabicDate(dateKey, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const hijri = arabicDate(dateKey, { day: "numeric", month: "long", year: "numeric" }, "islamic-umalqura");

  return (
    <div className="dr-sheet">
      <style>{SHEET_CSS}</style>
      {pages.map((pageCompanies, pageIndex) => (
        <section key={pageIndex} className="dr-page">
          <div className="dr-head">
            <div className="dr-head-title">
              <span className="dr-title">جدول متابعة الأوبشن والأسهم</span>
              <span className="dr-subtitle">
                {weekdayDate} · {hijri}
              </span>
            </div>
            <div className="dr-head-meta">
              <span className="dr-brand">التداول الذهبي</span>
              <span className="dr-count">
                {companies.length} {companies.length >= 3 && companies.length <= 10 ? "شركات" : "شركة"}
                {pages.length > 1 ? ` · صفحة ${pageIndex + 1} من ${pages.length}` : ""}
              </span>
            </div>
          </div>
          <table className="dr-table">
            <colgroup>
              <col className="dr-c-company" />
              <col className="dr-c-entry" />
              <col className="dr-c-days" />
              <col className="dr-c-dir" />
              <col className="dr-c-type" />
              {Array.from({ length: 12 }, (_, i) => (
                <col key={i} className="dr-c-target" />
              ))}
              <col className="dr-c-notes" />
            </colgroup>
            <HeaderRows />
            <tbody>
              {pageCompanies.length === 0 ? (
                <tr>
                  <td colSpan={18} className="dr-empty">ما فيه شركات متاحة في هذا اليوم.</td>
                </tr>
              ) : (
                pageCompanies.map((company, index) => (
                  <CompanyRows key={`${company.symbol}-${index}`} company={company} dateKey={dateKey} />
                ))
              )}
            </tbody>
          </table>
          <div className="dr-legend">
            <span><span className="dr-legend-dot is-hit" /> هدف تحقق</span>
            <span><span className="dr-legend-dot is-today" /> تحقق في هذا اليوم</span>
            <span>الدخول في سطر الأوبشن = سعر الشراء الفعلي للعقد</span>
          </div>
        </section>
      ))}
    </div>
  );
}

const SHEET_CSS = `
.dr-sheet { direction:rtl; color:#1c2b33; font-family:Tahoma, "Segoe UI", Arial, sans-serif; }
.dr-page { background:#fff; border-radius:10px; padding:16px 16px 12px; margin:0 0 18px; box-shadow:0 6px 24px rgba(0,0,0,.35); overflow-x:auto; }
.dr-head { display:flex; justify-content:space-between; align-items:flex-end; gap:12px; margin-bottom:10px; }
.dr-head-title, .dr-head-meta { display:flex; flex-direction:column; gap:4px; }
.dr-head-meta { align-items:flex-end; text-align:left; }
.dr-title { font-size:20px; font-weight:900; color:#14303f; }
.dr-subtitle { font-size:12px; color:#56656d; font-weight:700; }
.dr-brand { font-size:15px; font-weight:900; color:#b8902a; }
.dr-count { font-size:11px; color:#56656d; font-weight:700; }
.dr-table { width:100%; min-width:1040px; border-collapse:collapse; table-layout:fixed; font-size:12px; }
.dr-c-company { width:10%; } .dr-c-entry { width:6%; } .dr-c-days { width:6.5%; } .dr-c-dir { width:7%; }
.dr-c-type { width:4.5%; } .dr-c-target { width:4.5%; } .dr-c-notes { width:12%; }
.dr-table th, .dr-table td { border:1px solid #a9b6bd; text-align:center; vertical-align:middle; padding:0; }
.dr-h { background:#14303f; color:#fff; font-size:13px; font-weight:900; padding:9px 4px !important; }
.dr-h-contract { background:#2f5d50; }
.dr-sub { background:#f3ecdc; color:#14303f; font-size:9.5px; white-space:nowrap; overflow:hidden; font-weight:900; padding:5px 1px !important; }
.dr-sub-contract { background:#e7efec; color:#2f5d50; }
.dr-sub-type { background:#f3ecdc; }
.dr-row td { height:36px; }
.dr-row-stock td { border-bottom-color:#6f8590; }
.dr-row-stock + .dr-row-option td, .dr-row-option td.dr-company, .dr-row-option td.dr-direction, .dr-row-option td.dr-notes { border-top:1.6px solid #6f8590; }
.dr-company { padding:5px 6px !important; }
.dr-symbol { display:block; font-size:16px; font-weight:900; color:#14303f; letter-spacing:.5px; }
.dr-name { display:block; font-size:11px; color:#56656d; font-weight:700; margin-top:1px; }
.dr-contract { display:block; white-space:nowrap; font-size:9.5px; color:#2f5d50; font-weight:900; margin-top:3px; }
.dr-side { display:flex; justify-content:center; gap:10px; margin-top:6px; padding-top:5px; border-top:1px solid #d5dde1; }
.dr-side-opt { display:inline-flex; align-items:center; gap:4px; color:#7a868c; font-size:11px; font-weight:700; }
.dr-side-opt.is-on { color:#14303f; font-weight:900; }
.dr-call.is-on .dr-box { border-color:#2f8a55; color:#2f8a55; }
.dr-put.is-on .dr-box { border-color:#b0423f; color:#b0423f; }
.dr-box { width:13px; height:13px; border:1.3px solid #5d6b72; border-radius:2px; display:inline-flex; align-items:center; justify-content:center; font-size:11px; font-weight:900; line-height:1; background:#fff; }
.dr-entry-val { display:block; font-size:15px; font-weight:900; color:#14303f; }
.dr-tag { display:block; font-size:9px; font-weight:800; color:#9a6b12; margin-top:2px; }
.dr-tag-closed { color:#8a3c3a; }
.dr-days-num { display:block; font-size:13px; font-weight:900; color:#14303f; }
.dr-days-date { display:block; font-size:10px; color:#56656d; font-weight:700; }
.dr-direction { padding:4px !important; }
.dr-dir { display:flex; flex-direction:column; gap:10px; align-items:center; }
.dr-dir-opt { display:inline-flex; align-items:center; gap:6px; border:0; background:transparent; cursor:pointer; font:inherit; font-size:12px; font-weight:800; padding:2px 4px; min-width:76px; justify-content:center; }
.dr-up { color:#2f6b4c; } .dr-down { color:#9a3f3c; }
.dr-up .dr-box { border-color:#2f6b4c; } .dr-down .dr-box { border-color:#9a3f3c; }
.dr-dir-opt.is-on.dr-up .dr-box { background:#2f6b4c; color:#fff; }
.dr-dir-opt.is-on.dr-down .dr-box { background:#9a3f3c; color:#fff; }
.dr-type { font-size:12px; font-weight:900; }
.dr-type-option { background:#eaf3f1; color:#24564a; }
.dr-type-stock { background:#f7f0df; color:#7a5a1e; }
.dr-t { font-size:12px; font-weight:800; color:#1c2b33; }
.dr-t-off { background:#f4f6f7; }
.dr-t-val { display:inline-flex; align-items:center; justify-content:center; min-width:28px; height:24px; padding:0 3px; border-radius:999px; border:2px solid transparent; box-sizing:border-box; }
.dr-t.is-hit .dr-t-val { border-color:#2f8a55; background:#e3f4ea; color:#1e6b40; font-weight:900; }
.dr-t.is-hit.is-today .dr-t-val { background:#2f8a55; color:#fff; }
.dr-notes { background:#fff; }
.dr-empty { padding:30px !important; color:#56656d; font-size:14px; font-weight:800; }
.dr-legend { display:flex; gap:18px; flex-wrap:wrap; margin-top:8px; font-size:10.5px; color:#56656d; font-weight:700; }
.dr-legend > span { display:inline-flex; align-items:center; gap:5px; }
.dr-legend-dot { width:16px; height:12px; border-radius:999px; border:2px solid #2f8a55; background:#e3f4ea; display:inline-block; }
.dr-legend-dot.is-today { background:#2f8a55; }

/* على الشاشة: ألوان المنصة الداكنة. الطباعة والوضع الفاتح يبقون بالأبيض */
@media screen {
  .gt-shell:not(.gt-theme-light) .dr-sheet { --dr-line:#30333a; --dr-gold:#f4d35e; --dr-green:#7fe0a8; color:#e6e7ea; }
  .gt-shell:not(.gt-theme-light) .dr-page { background:#101216; border:1px solid rgba(216,170,25,.22); box-shadow:none; }
  .gt-shell:not(.gt-theme-light) .dr-title, .gt-shell:not(.gt-theme-light) .dr-brand { color:var(--dr-gold); }
  .gt-shell:not(.gt-theme-light) .dr-subtitle, .gt-shell:not(.gt-theme-light) .dr-count { color:#9fa3ab; }
  .gt-shell:not(.gt-theme-light) .dr-table th, .gt-shell:not(.gt-theme-light) .dr-table td { border-color:var(--dr-line); }
  .gt-shell:not(.gt-theme-light) .dr-row-stock td { border-bottom-color:#4a4536; }
  .gt-shell:not(.gt-theme-light) .dr-row-stock + .dr-row-option td, .gt-shell:not(.gt-theme-light) .dr-row-option td.dr-company, .gt-shell:not(.gt-theme-light) .dr-row-option td.dr-direction, .gt-shell:not(.gt-theme-light) .dr-row-option td.dr-notes { border-top-color:#4a4536; }
  .gt-shell:not(.gt-theme-light) .dr-h { background:#1a1c21; color:var(--dr-gold); border-color:#3a3322; }
  .gt-shell:not(.gt-theme-light) .dr-h-contract { background:#14201b; }
  .gt-shell:not(.gt-theme-light) .dr-sub, .gt-shell:not(.gt-theme-light) .dr-sub-type { background:#16181c; color:#d9c27a; }
  .gt-shell:not(.gt-theme-light) .dr-sub-contract { background:#121a16; color:var(--dr-green); }
  .gt-shell:not(.gt-theme-light) .dr-symbol, .gt-shell:not(.gt-theme-light) .dr-entry-val, .gt-shell:not(.gt-theme-light) .dr-days-num { color:#ffffff; }
  .gt-shell:not(.gt-theme-light) .dr-name, .gt-shell:not(.gt-theme-light) .dr-days-date { color:#9fa3ab; }
  .gt-shell:not(.gt-theme-light) .dr-contract { color:var(--dr-green); }
  .gt-shell:not(.gt-theme-light) .dr-side { border-top-color:var(--dr-line); }
  .gt-shell:not(.gt-theme-light) .dr-side-opt { color:#80858d; }
  .gt-shell:not(.gt-theme-light) .dr-side-opt.is-on { color:#ffffff; }
  .gt-shell:not(.gt-theme-light) .dr-box { background:transparent; border-color:#6b7078; }
  .gt-shell:not(.gt-theme-light) .dr-call.is-on .dr-box { border-color:#3fbf71; color:#69e58c; }
  .gt-shell:not(.gt-theme-light) .dr-put.is-on .dr-box { border-color:#e0626b; color:#ff8a92; }
  .gt-shell:not(.gt-theme-light) .dr-tag { color:var(--dr-gold); }
  .gt-shell:not(.gt-theme-light) .dr-tag-closed { color:#ff8a92; }
  .gt-shell:not(.gt-theme-light) .dr-up { color:#69e58c; } .gt-shell:not(.gt-theme-light) .dr-down { color:#ff8a92; }
  .gt-shell:not(.gt-theme-light) .dr-up .dr-box { border-color:#3fbf71; } .gt-shell:not(.gt-theme-light) .dr-down .dr-box { border-color:#e0626b; }
  .gt-shell:not(.gt-theme-light) .dr-dir-opt.is-on.dr-up .dr-box { background:#3fbf71; color:#0b0c0f; }
  .gt-shell:not(.gt-theme-light) .dr-dir-opt.is-on.dr-down .dr-box { background:#e0626b; color:#0b0c0f; }
  .gt-shell:not(.gt-theme-light) .dr-type-option { background:rgba(63,191,113,.09); color:var(--dr-green); }
  .gt-shell:not(.gt-theme-light) .dr-type-stock { background:rgba(216,170,25,.09); color:var(--dr-gold); }
  .gt-shell:not(.gt-theme-light) .dr-t { color:#e6e7ea; }
  .gt-shell:not(.gt-theme-light) .dr-t-off { background:#0b0c0f; }
  .gt-shell:not(.gt-theme-light) .dr-t.is-hit .dr-t-val { border-color:#3fbf71; background:rgba(63,191,113,.14); color:var(--dr-green); }
  .gt-shell:not(.gt-theme-light) .dr-t.is-hit.is-today .dr-t-val { background:#2f9e5d; color:#ffffff; }
  .gt-shell:not(.gt-theme-light) .dr-notes { background:transparent; }
  .gt-shell:not(.gt-theme-light) .dr-empty, .gt-shell:not(.gt-theme-light) .dr-legend { color:#9fa3ab; }
  .gt-shell:not(.gt-theme-light) .dr-legend-dot { border-color:#3fbf71; background:rgba(63,191,113,.14); }
  .gt-shell:not(.gt-theme-light) .dr-legend-dot.is-today { background:#2f9e5d; }
}

@media print {
  @page { size: A4 landscape; margin: 7mm; }
  html, body { background:#fff !important; }
  body * { visibility:hidden !important; }
  .dr-sheet, .dr-sheet * { visibility:visible !important; }
  .gt-sidebar, .gt-overlay, .gt-topbar, .gt-global-alerts, .gt-preview-banner, .dr-screen-only { display:none !important; }
  .gt-shell { display:block !important; min-height:0 !important; height:auto !important; background:#fff !important; }
  .gt-content { margin:0 !important; height:auto !important; overflow:visible !important; padding:0 !important; }
  .gt-page-content, .dr-wrap { padding:0 !important; margin:0 !important; }
  .dr-page { box-shadow:none; border-radius:0; padding:0; margin:0; overflow:visible; break-after:page; page-break-after:always; }
  .dr-page:last-child { break-after:auto; page-break-after:auto; }
  .dr-table { min-width:0; }
  .dr-row td { height:38px; }
  .dr-sheet * { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
}
`;
