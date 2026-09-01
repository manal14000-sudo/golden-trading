export default function DashboardLoading() {
  return (
    <div
      style={{
        minHeight: "60vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "32px 20px",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "14px",
          color: "#f4d35e",
          fontWeight: 800,
        }}
      >
        <div
          style={{
            width: "42px",
            height: "42px",
            borderRadius: "50%",
            border: "4px solid rgba(244, 211, 94, 0.22)",
            borderTopColor: "#f4d35e",
            animation: "dashboard-spin 0.8s linear infinite",
          }}
        />

        <span>جاري تحميل الصفحة...</span>

        <style>{`
          @keyframes dashboard-spin {
            from {
              transform: rotate(0deg);
            }

            to {
              transform: rotate(360deg);
            }
          }
        `}</style>
      </div>
    </div>
  );
}
