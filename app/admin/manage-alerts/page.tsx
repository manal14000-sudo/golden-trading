import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

export default async function ManageAlertsPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "admin") {
    redirect("/dashboard");
  }

  const { data: rules, error: rulesError } = await supabase
    .from("alert_automation_rules")
    .select("*")
    .order("created_at", { ascending: true });

  if (rulesError) {
    throw new Error("تعذر قراءة قواعد التنبيهات: " + rulesError.message);
  }

  const { data: alerts, error: alertsError } = await supabase
    .from("alerts")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(20);

  if (alertsError) {
    throw new Error("تعذر قراءة التنبيهات: " + alertsError.message);
  }

  return (
    <AppShell
      name={profile.full_name || user.email || "الإدارة"}
      role="admin"
    >
      <section style={{ padding: 24 }}>
        <h1 style={{ color: "#f4d35e", marginBottom: 8 }}>
          🔔 مركز التنبيهات
        </h1>

        <p style={{ color: "#9da3ad", marginBottom: 18 }}>
          إدارة التنبيهات اليدوية وتنبيهات TradingView وقواعد الإرسال التلقائي.
        </p>

        <div
          style={{
            border: "1px solid rgba(216,170,25,.22)",
            borderRadius: 16,
            padding: 18,
            background: "#111318",
            marginBottom: 16,
          }}
        >
          <h2 style={{ color: "#f4d35e", marginTop: 0 }}>
            ⚙️ قواعد الإرسال التلقائي
          </h2>

          {!rules || rules.length === 0 ? (
            <p style={{ color: "#9da3ad" }}>لا توجد قواعد.</p>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  style={{
                    border: "1px solid #30343b",
                    borderRadius: 10,
                    padding: 12,
                    color: "#e5e7eb",
                  }}
                >
                  <strong>{rule.alert_type}</strong>
                  <div style={{ marginTop: 6, fontSize: 12 }}>
                    {rule.auto_publish ? "إرسال تلقائي" : "مراجعة أولًا"}
                    {" • "}
                    {rule.send_to_platform ? "المنصة" : "بدون منصة"}
                    {" • "}
                    {rule.send_to_telegram ? "Telegram" : "بدون Telegram"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          style={{
            border: "1px solid rgba(216,170,25,.22)",
            borderRadius: 16,
            padding: 18,
            background: "#111318",
          }}
        >
          <h2 style={{ color: "#f4d35e", marginTop: 0 }}>
            🕘 آخر التنبيهات
          </h2>

          {!alerts || alerts.length === 0 ? (
            <p style={{ color: "#9da3ad" }}>لا توجد تنبيهات حتى الآن.</p>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {alerts.map((alert) => (
                <div
                  key={alert.id}
                  style={{
                    border: "1px solid #30343b",
                    borderRadius: 10,
                    padding: 12,
                    color: "#e5e7eb",
                  }}
                >
                  <strong style={{ color: "#f4d35e" }}>
                    {alert.symbol || "تنبيه"} — {alert.alert_type}
                  </strong>
                  <div style={{ marginTop: 6 }}>{alert.message}</div>
                  <div style={{ marginTop: 6, color: "#8f96a0", fontSize: 11 }}>
                    {alert.source} • {alert.status}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </AppShell>
  );
}
