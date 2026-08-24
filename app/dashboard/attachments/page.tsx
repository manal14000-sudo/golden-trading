import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { AttachmentsTools } from "@/components/attachments-tools";

export default async function TraineeAttachmentsPage() {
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
    .select(
      "full_name, role, subscription_status, membership_status"
    )
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(
      "خطأ قراءة ملف المستخدم: " +
        profileError.message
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

  const membershipStatus =
    profile.membership_status || "pending";

  const subscriptionStatus =
    profile.subscription_status || "inactive";

  if (
    membershipStatus !== "approved" ||
    subscriptionStatus !== "active"
  ) {
    await supabase.auth.signOut();

    const reason =
      membershipStatus === "pending"
        ? "pending"
        : membershipStatus === "rejected"
          ? "rejected"
          : membershipStatus === "suspended"
            ? "suspended"
            : "inactive";

    redirect(`/login?membership=${reason}`);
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
      <section className="trainee-attachments-page">
        <style>{`
          .trainee-attachments-page {
            width: 100%;
            box-sizing: border-box;
            padding: 24px;
          }

          .trainee-attachments-hero {
            position: relative;
            overflow: hidden;
            padding: 24px;
            margin-bottom: 18px;
            border-radius: 18px;
            border: 1px solid rgba(216,170,25,.27);
            background:
              radial-gradient(
                circle at 84% 0%,
                rgba(216,170,25,.14),
                transparent 34%
              ),
              linear-gradient(
                180deg,
                #17191e,
                #0e1014
              );
          }

          .trainee-attachments-hero::after {
            content: "🧰";
            position: absolute;
            left: 24px;
            top: 5px;
            font-size: 78px;
            opacity: .05;
            pointer-events: none;
          }

          .trainee-attachments-hero h1 {
            margin: 0;
            color: #f4d35e;
            font-size: clamp(30px,4vw,42px);
            font-weight: 1000;
          }

          .trainee-attachments-hero p {
            max-width: 780px;
            margin: 9px 0 0;
            color: #c4c7cd;
            font-size: 15px;
            line-height: 1.9;
          }

          .trainee-attachments-note {
            margin-bottom: 18px;
            padding: 12px 14px;
            border-radius: 12px;
            border: 1px solid rgba(216,170,25,.17);
            background: rgba(216,170,25,.045);
            color: #c9ccd2;
            font-size: 12px;
            line-height: 1.8;
          }

          @media (max-width: 760px) {
            .trainee-attachments-page {
              padding: 13px;
            }

            .trainee-attachments-hero {
              padding: 20px 17px;
            }
          }
        `}</style>

        <div className="trainee-attachments-hero">
          <h1>🧰 الأدوات المساعدة</h1>
          <p>
            حاسبات وأدوات تعليمية تساعدك في حساب المتوسطات
            والأهداف والربح والخسارة وإدارة رأس المال.
          </p>
        </div>

        <div className="trainee-attachments-note">
          هذه الأدوات حسابية وتعليمية، والنتائج تساعد في التقدير
          ولا تُعد توصية تداول.
        </div>

        <AttachmentsTools />
      </section>
    </AppShell>
  );
}
