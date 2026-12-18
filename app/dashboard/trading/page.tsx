import { TraineeTradingView } from "@/app/dashboard/trading/trading-view";

// قسم الأوبشن: نفس صفحة التداول، والصفقات حسب نوعها
export default async function Page({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | undefined>>;
}) {
  return <TraineeTradingView searchParams={searchParams} assetType="option" />;
}
