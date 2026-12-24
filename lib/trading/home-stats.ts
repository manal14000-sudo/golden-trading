import type { SupabaseClient } from "@supabase/supabase-js";

// أرقام الصفقات في الصفحة الرئيسية (للمدربة والمتدربات).
// تُحسب من كل الصفقات غير المحذوفة، وليس من آخر الصفقات المعروضة فقط.
// تُحسب الصفقات المنشورة على المنصة فقط (send_to_site).
// - رابحة: صفقة مغلقة تحقق فيها هدف (شارت أو عقد)، أو أُغلقت بربح مسجّل
// - خاسرة: صفقة مغلقة بلا هدف، أُغلقت بوقف خسارة أو بخسارة مسجّلة (مثل انتهاء الخطة بخسارة)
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

// الأعمدة اللازمة لتصنيف الصفقة المغلقة
export const CLOSED_RESULT_COLUMNS = [
  "status",
  "close_reason",
  "realized_profit_loss",
  ...TARGET_COLUMNS,
];

export function isClosedTrade(trade: Record<string, unknown>) {
  const status = String(trade.status ?? "");
  return status === "closed" || status === "stopped";
}

// نتيجة الصفقة المغلقة: ناجحة / خاسرة / بلا نتيجة (لا هدف ولا ربح أو خسارة مسجّلة)
export function closedTradeResult(
  trade: Record<string, unknown>
): "won" | "lost" | "neutral" {
  const pnl = Number(trade.realized_profit_loss);
  const hasPnl =
    trade.realized_profit_loss !== null &&
    trade.realized_profit_loss !== undefined &&
    trade.realized_profit_loss !== "" &&
    Number.isFinite(pnl);

  if (tradeHitAnyTarget(trade) || (hasPnl && pnl > 0)) return "won";

  if (
    String(trade.status ?? "") === "stopped" ||
    String(trade.close_reason ?? "") === "stop_loss" ||
    (hasPnl && pnl < 0)
  ) {
    return "lost";
  }

  return "neutral";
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

    if (isClosedTrade(trade)) {
      closed++;
      const result = closedTradeResult(trade);
      if (result === "won") winning++;
      else if (result === "lost") losing++;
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
      .select(["id", "asset_type", ...CLOSED_RESULT_COLUMNS].join(","))
      .eq("send_to_site", true)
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
