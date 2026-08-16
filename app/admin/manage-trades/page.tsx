import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

export default async function ManageTradesPage() {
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

  return (
    <AppShell
      name={profile.full_name || user.email || "الإدارة"}
      role="admin"
    >
      <section className="page">
        <h2 className="gold">
          🚀 إدارة الصفقات
        </h2>

        <p className="muted">
          إطلاق الصفقات وتحديثها وإدارة تنبيهاتها.
        </p>

        <div
          className="card"
          style={{
            marginTop: 18,
            textAlign: "center",
            padding: 30,
          }}
        >
          <h3 className="gold">
            إدارة الصفقات جاهزة للبناء
          </h3>

          <p className="muted">
            سيتم نقل نموذج إضافة الصفقات والإجراءات السريعة
            إلى هذه الصفحة.
          </p>
        </div>
      </section>
    </AppShell>
  );
}
