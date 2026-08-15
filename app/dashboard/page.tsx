import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

export default async function DashboardPage() {
  const s = await createClient();

  const {
    data: { user },
    error: userError,
  } = await s.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const {
    data: profile,
    error: profileError,
  } = await s
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(
      "خطأ قراءة ملف المستخدم من Supabase: " + profileError.message
    );
  }

  if (!profile) {
    throw new Error("لم يتم العثور على ملف المستخدم.");
  }

  if (profile.role === "admin") {
    redirect("/admin");
  }

  return (
    <AppShell
      name={profile.full_name || user.email || "المتدربة"}
      role="trainee"
    >
      <section className="page">
        <div className="banner">
          <strong className="red">🔴 تنبيه عاجل — نموذج:</strong>{" "}
          شريط التنبيهات سيعمل فعليًا في المرحلة الثانية.
        </div>

        <div className="grid4">
          <div className="kpi">
            <span>اتجاه السوق</span>
            <strong className="green">إيجابي</strong>
          </div>

          <div className="kpi">
            <span>رابحة</span>
            <strong className="green">9</strong>
          </div>

          <div className="kpi">
            <span>خاسرة</span>
            <strong className="red">3</strong>
          </div>

          <div className="kpi">
            <span>صفقات قائمة</span>
            <strong className="gold">4</strong>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
