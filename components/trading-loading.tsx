import { AppShell } from "@/components/app-shell";

// شاشة تحميل فورية لقسمي الأوبشن والأسهم: تظهر مباشرة عند الضغط على القسم
// بدل انتظار تحميل الصفحة كاملة، ثم تُستبدل بالصفقات فور وصولها.
export function TradingLoading({
  role,
  section,
}: {
  role: "admin" | "trainee";
  section: "option" | "stock";
}) {
  const isStock = section === "stock";

  return (
    <AppShell name="" role={role}>
      <style>{`
        @keyframes gtPulse { 0%,100% { opacity: .45 } 50% { opacity: .9 } }
        .gt-skel { background: rgba(255,255,255,.06); border-radius: 14px; animation: gtPulse 1.2s ease-in-out infinite; }
      `}</style>

      <div
        style={{
          padding: "26px 28px",
          borderRadius: 22,
          border: "1px solid rgba(216,170,25,.30)",
          background: "linear-gradient(180deg,#17191e,#0e1014)",
          marginBottom: 16,
        }}
      >
        <h1 style={{ margin: 0, color: "#f4d35e", fontSize: 34 }}>
          {isStock ? "📈 الأسهم" : "📜 الأوبشن"}
        </h1>
        <p style={{ margin: "10px 0 0", opacity: 0.7 }}>جاري تحميل الصفقات...</p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
          gap: 14,
          marginBottom: 16,
        }}
      >
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className="gt-skel" style={{ height: 86 }} />
        ))}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
          gap: 16,
        }}
      >
        {[0, 1, 2].map((n) => (
          <div key={n} className="gt-skel" style={{ height: 300, borderRadius: 22 }} />
        ))}
      </div>
    </AppShell>
  );
}
