import type { SupabaseClient } from "@supabase/supabase-js";
import { TARGET_COLUMNS, tradeHitAnyTarget } from "@/lib/trading/home-stats";

// أرقام الصفقات المغلقة في صفحتي «الأوبشن» و«الأسهم».
// - مغلقة: كل صفقة منشورة حالتها مغلقة أو وقف خسارة
// - ناجحة: مغلقة وتحقق فيها هدف واحد على الأقل (شارت أو عقد)
// - خاسرة: مغلقة ولم يتحقق فيها أي هدف (وقف خسارة، أو انتهاء الخطة / خروج يدوي بلا هدف)
// - نسبة النجاح: الناجحة ÷ المغلقة
export type SectionClosedStats = {
  closed: number;
  won: number;
  lost: number;
  successRate: number;
};

export async function loadSectionClosedStats(
  supabase: SupabaseClient,
  sectionOperator: string
): Promise<SectionClosedStats> {
  const { data, error } = await supabase
    .from("trades")
    .select(["id", "status", ...TARGET_COLUMNS].join(", "))
    .eq("send_to_site", true)
    .is("deleted_at", null)
    .filter("asset_type", sectionOperator, "option")
    .in("status", ["closed", "stopped"])
    .limit(5000);

  if (error) {
    throw new Error("تعذر حساب الصفقات المغلقة: " + error.message);
  }

  const rows = (data || []) as unknown as Record<string, unknown>[];
  const won = rows.filter(tradeHitAnyTarget).length;
  const closed = rows.length;

  return {
    closed,
    won,
    lost: closed - won,
    successRate: closed > 0 ? Math.round((won / closed) * 100) : 0,
  };
}
