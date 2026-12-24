import type { SupabaseClient } from "@supabase/supabase-js";

// أرقام الصفقات في الصفحة الرئيسية (للمدربة والمتدربات).
// تُحسب من كل الصفقات غير المحذوفة، وليس من آخر الصفقات المعروضة فقط.
// - رابحة: صفقة مغلقة (أو موقوفة) تحقق فيها هدف واحد على الأقل (شارت أو عقد)
// - خاسرة: صفقة أُغلقت بوقف خسارة ولم يتحقق فيها أي هدف
// - مغلقة: كل صفقة حالتها مغلقة أو وقف خسارة
// - قائمة: الصفقات المفتوحة (ليست مغلقة ولا موقوفة ولا بانتظار الدخول)
// - نسبة النجاح: الرابحة ÷ المغلقة

export type TradeStatsCounts = {
  winning: number;
  losing: number;
  open: number;
  closed: number;
  successRate: number;
};

export type HomeTradeStats = TradeStatsCounts & {
  // نفس الأرقام مقسّمة حسب نوع الصفقة: أسهم / أوبشن
  stock: TradeStatsCounts;
  option: TradeStatsCounts;
};

export const TARGET_COLUMNS = Array.from({ length: 6 }, (_, i) => [
  `chart_target_${i + 1}_hit_at`,
  `contract_target_${i + 1}_hit_at`,
]).flat();

export function tradeHitAnyTarget(trade: Record<string, unknown>) {
  return TARGET_COLUMNS.some((column) => Boolean(trade[column]));
}

function countTrades(
  trades: Record<string, unknown>[]
): TradeStatsCounts {
  let winning = 0;
  let losing = 0;
  let open = 0;
  let closed = 0;

  for (const trade of trades) {
    const status = String(trade.status ?? "");
    const isClosed = status === "closed" || status === "stopped";

    if (isClosed) {
      closed++;
      if (tradeHitAnyTarget(trade)) winning++;
      else if (status === "stopped") losing++;
    } else if (status !== "waiting") {
      open++;
    }
  }

  return {
    winning,
    losing,
    open,
    closed,
    successRate: closed > 0 ? Math.round((winning / closed) * 100) : 0,
  };
}

export function computeHomeTradeStats(
  trades: Record<string, unknown>[]
): HomeTradeStats {
  const isOption = (trade: Record<string, unknown>) =>
    trade.asset_type === "option";

  return {
    ...countTrades(trades),
    stock: countTrades(trades.filter((trade) => !isOption(trade))),
    option: countTrades(trades.filter(isOption)),
  };
}

export async function loadHomeTradeStats(
  supabase: SupabaseClient
): Promise<HomeTradeStats> {
  const rows: Record<string, unknown>[] = [];
  const pageSize = 1000;

  for (let from = 0; from < 20000; from += pageSize) {
    const { data, error } = await supabase
      .from("trades")
      .select(["id", "status", "asset_type", ...TARGET_COLUMNS].join(","))
      .is("deleted_at", null)
      .order("id", { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) {
      console.error("تعذر حساب أرقام الصفقات:", error.message);
      break;
    }

    rows.push(...((data ?? []) as unknown as Record<string, unknown>[]));
    if (!data || data.length < pageSize) break;
  }

  return computeHomeTradeStats(rows);
}
