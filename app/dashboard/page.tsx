import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

export default async function DashboardPage() {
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
      "خطأ قراءة ملف المستخدم: " + profileError.message
    );
  }

  if (!profile) {
    throw new Error(
      "لم يتم العثور على ملف المستخدم."
    );
  }

  if (profile.role === "admin") {
    redirect("/admin");
  }

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "المتدربة"
      }
      role="trainee"
    >
      <section className="page">
        <div className="banner">
          <strong className="red">
            🔴 تنبيه عاجل — نموذج:
          </strong>{" "}
          شريط التنبيهات سيعمل فعليًا في
          المرحلة الثانية.
        </div>

        <div className="grid4">
          <div className="kpi">
            <span>اتجاه السوق</span>
            <strong className="green">
              إيجابي
            </strong>
          </div>

          <div className="kpi">
            <span>رابحة</span>
            <strong className="green">
              9
            </strong>
          </div>

          <div className="kpi">
            <span>خاسرة</span>
            <strong className="red">
              3
            </strong>
          </div>

          <div className="kpi">
            <span>صفقات قائمة</span>
            <strong className="gold">
              4
            </strong>
          </div>
        </div>

        <div
          className="grid"
          style={{ marginTop: 11 }}
        >
          <div className="card">
            <h3 className="gold">
              ⭐ المفضلة
            </h3>

            <div className="row">
              <b>NVDA</b>
              <span className="green">
                +2.4%
              </span>
            </div>

            <div className="row">
              <b>AAPL</b>
              <span className="green">
                +1.1%
              </span>
            </div>
          </div>

          <div className="card">
            <h3 className="gold">
              ◉ قائمة المراقبة
            </h3>

            <div className="row">
              <b>AMD</b>
              <span>عند دعم</span>
            </div>

            <div className="row">
              <b>TSLA</b>
              <span>قرب مقاومة</span>
            </div>
          </div>

          <div className="card">
            <h3 className="gold">
              ✨ إضاءة اليوم
            </h3>

            <p>
              إدارة المخاطر أهم من البحث عن
              الصفقة المثالية.
            </p>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
