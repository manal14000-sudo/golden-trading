// صفحة معاينة فقط (لا تُدمج في main): شريط علوي مثل المنصة مع أيقونة التقويم
import { TopbarCalendar } from "@/components/topbar-calendar";

export default function Page() {
  return (
    <main dir="rtl" className="gt-shell" style={{ minHeight: "100vh", background: "#0a0b0e", color: "#f3ead0" }}>
      <header style={{ display: "flex", alignItems: "center", gap: 15, minHeight: 72, padding: "12px 22px", borderBottom: "1px solid rgba(216,170,25,.16)" }}>
        <div><strong>مرحبًا، منال (معاينة)</strong><div style={{ fontSize: 13, color: "#f4d35e" }}>المدربة / الإدارة</div></div>
        <div style={{ marginRight: "auto", display: "flex", gap: 10, alignItems: "center" }}>
          <TopbarCalendar />
          <span style={{ border: "1px solid rgba(216,170,25,.5)", borderRadius: 12, padding: "10px 14px", color: "#f4d35e", fontWeight: 800 }}>تسجيل الخروج</span>
        </div>
      </header>
      <style>{`.gt-topcal-btn{width:44px;height:44px;display:inline-flex;align-items:center;justify-content:center;border-radius:12px;border:1px solid rgba(216,170,25,.42);background:rgba(216,170,25,.07);color:#f4d35e;cursor:pointer}`}</style>
      <p style={{ padding: 30, color: "#b9ad8c" }}>اضغطي أيقونة التقويم في الشريط العلوي.</p>
    </main>
  );
}
