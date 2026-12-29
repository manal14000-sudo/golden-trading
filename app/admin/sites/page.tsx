import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { StockSites } from "@/components/stock-sites";

export default async function AdminSitesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("full_name, role").eq("id", user.id).maybeSingle();
  if (!profile || profile.role !== "admin") redirect("/dashboard/sites");

  return (
    <AppShell name={profile.full_name || user.email || "المدربة"} role="admin">
      <StockSites />
    </AppShell>
  );
}
