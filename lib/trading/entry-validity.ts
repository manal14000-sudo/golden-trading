// صلاحية الدخول الفعلية للصفقة:
// غير صالحة إذا أُغلقت يدويًا (أو تحقق هدف، لأن تحقق الهدف يسجّلها invalid)،
// أو إذا انتهت المدة المحددة عند الطرح.
export function isEntryInvalid(
  trade: {
    entry_status?: string | null;
    entry_valid_until?: string | null;
  },
  now: number = Date.now()
) {
  if (trade.entry_status === "invalid") return true;

  if (trade.entry_valid_until) {
    const until = new Date(trade.entry_valid_until).getTime();
    if (Number.isFinite(until) && now >= until) return true;
  }

  return false;
}

export const ENTRY_VALID_LABEL = "🟢 صالحة للدخول";
export const ENTRY_INVALID_LABEL = "⛔ غير صالحة للدخول";
