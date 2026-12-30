// شركات قائمة المراقبة التي دخلنا فيها صفقة: تختفي عن المتدربين بعد 15 دقيقة من الدخول،
// حتى لا يظن من يدخل متأخرًا أن الوقت ما زال مناسبًا للدخول.
// لا يُحذف شيء من قاعدة البيانات: الإخفاء عند العرض فقط، والإدارة ترى الشركة مع تنبيه.

export const ENTERED_HIDE_AFTER_MS = 15 * 60 * 1000;

type WatchItem = {
  symbol?: string | null;
  created_at?: string | null;
  asset_type?: string | null;
};

type TradeRow = {
  symbol: string | null;
  status: string | null;
  asset_type: string | null;
  created_at: string | null;
  updated_at: string | null;
};

// أي حالة غير «قائمة المراقبة» (waiting) تعني أننا دخلنا الصفقة أو انتهت
const isEnteredStatus = (status: string | null) => !!status && status !== "waiting";

const norm = (s: unknown) => String(s || "").trim().toUpperCase();

/** يرجع لكل رمز وقت أول دخول بعد إضافته للمراقبة (أو null) */
export async function loadEnteredTimes<T extends WatchItem>(
  supabase: unknown,
  items: T[] | null | undefined
): Promise<Map<T, number>> {
  const result = new Map<T, number>();
  const list = items || [];
  const symbols = [...new Set(list.map((i) => norm(i.symbol)).filter(Boolean))];
  if (!symbols.length) return result;

  type Q = {
    from: (t: string) => {
      select: (c: string) => {
        in: (c: string, v: string[]) => {
          is: (c: string, v: null) => Promise<{ data: TradeRow[] | null; error: unknown }>;
        };
      };
    };
  };

  const { data, error } = await (supabase as Q)
    .from("trades")
    .select("symbol, status, asset_type, created_at, updated_at")
    .in("symbol", symbols)
    .is("deleted_at", null);
  if (error || !data) return result;

  for (const item of list) {
    const since = Date.parse(String(item.created_at || "")) || 0;
    const type = item.asset_type || "option";
    let first = Infinity;
    for (const t of data) {
      if (norm(t.symbol) !== norm(item.symbol)) continue;
      if ((t.asset_type || "option") !== type) continue;
      if (!isEnteredStatus(t.status)) continue;
      // وقت الدخول: إنشاء الصفقة بعد إضافة الشركة للمراقبة، أو تحديثها بعد ذلك
      // (صفقة أُنشئت «قائمة مراقبة» ثم تحولت إلى «تم الدخول»)
      const created = Date.parse(String(t.created_at || "")) || 0;
      const updated = Date.parse(String(t.updated_at || "")) || 0;
      const at = created >= since ? created : updated >= since ? updated : NaN;
      if (Number.isFinite(at) && at < first) first = at;
    }
    if (Number.isFinite(first)) result.set(item, first);
  }
  return result;
}

/** يخفي شركات المراقبة التي مرّ على الدخول فيها 15 دقيقة */
export async function hideEnteredWatchlist<T extends WatchItem>(
  supabase: unknown,
  items: T[] | null | undefined,
  now: number = Date.now()
): Promise<T[]> {
  const list = items || [];
  const entered = await loadEnteredTimes(supabase, list);
  return list.filter((item) => {
    const at = entered.get(item);
    return at === undefined || now - at < ENTERED_HIDE_AFTER_MS;
  });
}
