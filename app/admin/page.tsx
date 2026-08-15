import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

export default async function AdminPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(
      "خطأ قراءة ملف المدربة: " +
        profileError.message
    );
  }

  if (!profile) {
    throw new Error(
      "لم يتم العثور على ملف المدربة."
    );
  }

  if (profile.role !== "admin") {
    redirect("/dashboard");
  }

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "منال"
      }
      role="admin"
    >
      <section className="page">
        <h2 className="gold">
          🐯 لوحة المدربة
        </h2>

        <p className="muted">
          أهلًا بك في لوحة إدارة التداول الذهبي.
        </p>

        <div className="grid4">
          <div className="kpi">
            <span>حالة الحساب</span>
            <strong className="green">
              فعّال
            </strong>
          </div>

          <div className="kpi">
            <span>الصلاحية</span>
            <strong className="gold">
              Admin
            </strong>
          </div>

          <div className="kpi">
            <span>قاعدة البيانات</span>
            <strong className="green">
              متصلة
            </strong>
          </div>

          <div className="kpi">
            <span>المرحلة</span>
            <strong>01</strong>
          </div>
        </div>

        <div
          className="grid"
          style={{ marginTop: 11 }}
        >
          <div className="card">
            <h3 className="gold">
              🚀 الصفقات
            </h3>

            <p>
              سنضيف هنا إنشاء وإدارة الصفقات.
            </p>
          </div>

          <div className="card">
            <h3 className="gold">
              👥 الأعضاء
            </h3>

            <p>
              إدارة بيانات واشتراكات المتدربات.
            </p>
          </div>

          <div className="card">
            <h3 className="gold">
              🔔 التنبيهات
            </h3>

            <p>
              تنبيهات الموقع وTelegram ستضاف
              في المرحلة التالية.
            </p>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
