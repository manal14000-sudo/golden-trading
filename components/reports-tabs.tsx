import Link from "next/link";

// تبويبات صفحة التقارير عند المدربة
export function ReportsTabs({ active }: { active: "stats" | "daily" }) {
  const tabs = [
    { key: "stats", href: "/admin/reports", label: "📊 الإحصائيات" },
    { key: "daily", href: "/admin/reports/daily", label: "🗓️ التقرير اليومي" },
  ] as const;

  return (
    <nav className="reports-tabs dr-screen-only" aria-label="أقسام التقارير">
      <style>{`
        .reports-tabs { display:flex; gap:8px; margin:0 0 18px; flex-wrap:wrap; }
        .reports-tab { min-height:40px; display:inline-flex; align-items:center; padding:0 16px; border-radius:10px; border:1px solid #3e4148; background:#17191e; color:#c8cbd2; font-size:13px; font-weight:900; text-decoration:none; }
        .reports-tab.is-active { border-color:#80691f; background:#443613; color:#ffe16a; }
      `}</style>
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          className={tab.key === active ? "reports-tab is-active" : "reports-tab"}
          aria-current={tab.key === active ? "page" : undefined}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
