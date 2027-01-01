import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { EliteCompaniesExplorer } from "@/components/elite-companies-explorer";
import { getStaticCompanyLogo } from "@/lib/company-logos-static";

type EliteCompany = {
  id: string;
  symbol: string;
  company_name: string | null;
  sector: string | null;
  sector_group: string | null;
  option_activity: string | null;
  volatility: string | null;
  note: string | null;
  logo_path: string | null;
  priority: number;
  is_visible: boolean;
  created_at: string;
  updated_at: string;
};

export default async function TraineeEliteCompaniesPage() {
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

  const {
    data: companiesData,
    error: companiesError,
  } = await supabase
    .from("elite_companies")
    .select(`
      id,
      symbol,
      company_name,
      sector,
      sector_group,
      option_activity,
      volatility,
      note,
      logo_path,
      priority,
      is_visible,
      created_at,
      updated_at
    `)
    .eq("is_visible", true)
    .order("priority", {
      ascending: true,
    });

  if (companiesError) {
    throw new Error(
      "تعذر قراءة قائمة النخبة: " +
        companiesError.message
    );
  }

  const companies =
    (companiesData || []) as EliteCompany[];

  const companiesWithLogo = companies.map(
    (company) => ({
      ...company,
      logo_url: company.logo_path
        ? supabase.storage
            .from("elite-company-logos")
            .getPublicUrl(company.logo_path)
            .data.publicUrl
        : getStaticCompanyLogo(company.symbol)?.src ||
          // بدون شعار مرفوع: نجلب الشعار تلقائيًا من مسار الشعارات
          `/api/logo/${encodeURIComponent(company.symbol)}?v=3`,
    })
  );

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "المتدرب"
      }
      role="trainee"
    >
      <EliteCompaniesExplorer
        companies={companiesWithLogo}
      />
    </AppShell>
  );
}
