import { AdminTradingView } from "@/app/admin/trading/trading-view";

// قسم الأوبشن: نفس صفحة التداول، والصفقات حسب نوعها
export default async function Page({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | undefined>>;
}) {
  return <AdminTradingView searchParams={searchParams} assetType="option" />;
}
