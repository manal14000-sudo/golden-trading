import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { StockSites } from "@/components/stock-sites";

export default async function TraineeSitesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("full_name, role").eq("id", user.id).maybeSingle();
  if (profile?.role === "admin") redirect("/admin/sites");

  return (
    <AppShell name={profile?.full_name || user.email || "المتدرب"} role="trainee">
      <StockSites />
    </AppShell>
  );
}
