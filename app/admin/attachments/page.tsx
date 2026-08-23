import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { AttachmentsTools } from "@/components/attachments-tools";

export default async function AdminAttachmentsPage() {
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

  if (
    profileError ||
    !profile ||
    profile.role !== "admin"
  ) {
    redirect("/dashboard");
  }

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "الإدارة"
      }
      role="admin"
    >
      <section className="admin-attachments-page">
        <style>{`
          .admin-attachments-page {
            width: 100%;
            box-sizing: border-box;
            padding: 26px;
          }

          .admin-attachments-hero {
            margin-bottom: 18px;
          }

          .admin-attachments-hero h2 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(
              28px,
              3vw,
              40px
            );
          }

          .admin-attachments-hero p {
            margin: 8px 0 0;
            color: #aeb1b8;
            line-height: 1.8;
          }

          .admin-attachments-note {
            margin-bottom: 18px;
            padding: 12px 14px;
            border-radius: 12px;
            border:
              1px solid
              rgba(
                216,
                170,
                25,
                .18
              );
            background:
              rgba(
                216,
                170,
                25,
                .045
              );
            color: #c8cbd2;
            font-size: 12px;
            line-height: 1.8;
          }

          @media (
            max-width: 760px
          ) {
            .admin-attachments-page {
              padding: 14px;
            }
          }
        `}</style>

        <div className="admin-attachments-hero">
          <h2>
            📎 الملحقات
          </h2>

          <p>
            مجموعة الأدوات والحاسبات المساعدة
            المستخدمة داخل منصة التداول الذهبي.
          </p>
        </div>

        <div className="admin-attachments-note">
          هذه الأدوات حسابية وتعليمية، ويمكن
          استخدام نفس المكوّن لاحقًا داخل
          واجهة المتدربات بدون تكرار الكود.
        </div>

        <AttachmentsTools />
      </section>
    </AppShell>
  );
}
