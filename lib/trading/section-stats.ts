import type { SupabaseClient } from "@supabase/supabase-js";
import { CLOSED_RESULT_COLUMNS, closedTradeResult } from "@/lib/trading/home-stats";

// أرقام الصفقات المغلقة في صفحتي «الأوبشن» و«الأسهم».
// - مغلقة: كل صفقة منشورة حالتها مغلقة أو وقف خسارة
// - ناجحة: مغلقة وتحقق فيها هدف (شارت أو عقد)، أو أُغلقت بربح مسجّل
// - خاسرة: مغلقة بلا هدف، بوقف خسارة أو بخسارة مسجّلة
// - بلا نتيجة: مغلقة بلا هدف ولا ربح أو خسارة مسجّلة
// - نسبة النجاح: الناجحة ÷ المغلقة
export type SectionClosedStats = {
  closed: number;
  won: number;
  lost: number;
  neutral: number;
  successRate: number;
};

export async function loadSectionClosedStats(
  supabase: SupabaseClient,
  sectionOperator: string
): Promise<SectionClosedStats> {
  const { data, error } = await supabase
    .from("trades")
    .select(["id", ...CLOSED_RESULT_COLUMNS].join(", "))
    .eq("send_to_site", true)
    .is("deleted_at", null)
    .filter("asset_type", sectionOperator, "option")
    .in("status", ["closed", "stopped"])
    .limit(5000);

  if (error) {
    throw new Error("تعذر حساب الصفقات المغلقة: " + error.message);
  }

  const rows = (data || []) as unknown as Record<string, unknown>[];
  const results = rows.map(closedTradeResult);
  const won = results.filter((r) => r === "won").length;
  const lost = results.filter((r) => r === "lost").length;
  const closed = rows.length;

  return {
    closed,
    won,
    lost,
    neutral: closed - won - lost,
    successRate: closed > 0 ? Math.round((won / closed) * 100) : 0,
  };
}
