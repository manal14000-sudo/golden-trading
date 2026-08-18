import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";

export default async function ManageWatchlistPage() {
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

  if (profileError || !profile) {
    throw new Error("تعذر قراءة بيانات الإدارة.");
  }

  if (profile.role !== "admin") {
    redirect("/dashboard");
  }

  return (
    <AppShell
      name={profile.full_name || user.email || "الإدارة"}
      role="admin"
    >
      <section className="watchlist-page">
        <style>{`
          .watchlist-page {
            width: 100%;
            box-sizing: border-box;
            padding: 26px;
          }

          .watchlist-hero {
            margin-bottom: 18px;
          }

          .watchlist-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(28px, 3vw, 40px);
          }

          .watchlist-hero p {
            margin: 8px 0 0;
            color: #aeb1b8;
            line-height: 1.8;
          }

          .watchlist-card {
            border: 1px solid rgba(216,170,25,.22);
            background: rgba(255,255,255,.018);
            border-radius: 16px;
            padding: 18px;
          }

          .watchlist-card h3 {
            margin: 0 0 10px;
            color: #f4d35e;
            font-size: 20px;
          }

          .watchlist-card p {
            margin: 0;
            color: #b8bbc2;
            line-height: 1.9;
          }

          .watchlist-ready {
            margin-top: 14px;
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 9px 12px;
            border-radius: 999px;
            border: 1px solid rgba(105,229,140,.28);
            background: rgba(105,229,140,.07);
            color: #69e58c;
            font-size: 12px;
            font-weight: 900;
          }

          @media (max-width: 760px) {
            .watchlist-page {
              padding: 14px;
            }
          }
        `}</style>

        <div className="watchlist-hero">
          <h2>◉ إدارة المراقبة</h2>

          <p>
            إدارة الشركات الموجودة في قائمة المراقبة ومتابعة
            المستويات والحالة والملاحظات قبل الدخول.
          </p>
        </div>

        <div className="watchlist-card">
          <h3>قائمة المراقبة</h3>

          <p>
            الصفحة جاهزة للربط بقاعدة البيانات. في الخطوة التالية
            سنضيف نموذج إدخال الشركات وحالات المراقبة والبطاقات
            التي ستظهر للمتدربات.
          </p>

          <div className="watchlist-ready">
            ✅ الصفحة تعمل
          </div>
        </div>
      </section>
    </AppShell>
  );
}
