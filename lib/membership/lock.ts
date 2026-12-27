// قفل الأقسام على غير المشتركين.
// يشتغل القفل إذا شغّلته المدربة يدويًا (membership_access_enforced = true)
// أو تلقائيًا عند الوصول لتاريخ membership_lock_from.
// إذا ما انحفظ تاريخ في الإعدادات، يُستخدم التاريخ الافتراضي أدناه.

export const LOCK_FROM_KEY = "membership_lock_from";
export const DEFAULT_LOCK_FROM = "2026-12-31T00:00:00+03:00";

export const PAID_TYPES = ["silver", "gold", "diamond"] as const;

export function isLockActive(
  enforcedValue: unknown,
  lockFromValue: unknown,
  now: number = Date.now()
) {
  if (String(enforcedValue || "") === "true") return true;
  const raw = String(lockFromValue || "").trim() || DEFAULT_LOCK_FROM;
  const at = Date.parse(raw);
  return Number.isFinite(at) && now >= at;
}

// عضوية مدفوعة وسارية: فضية أو ذهبية أو ماسية، وتاريخ نهايتها لم يمضِ
export function isPaidActive(
  membershipType: unknown,
  endDate: unknown,
  now: number = Date.now()
) {
  const type = String(membershipType || "");
  if (!(PAID_TYPES as readonly string[]).includes(type)) return false;
  if (!endDate) return true;
  const end = Date.parse(String(endDate));
  return !Number.isFinite(end) || end >= now;
}
