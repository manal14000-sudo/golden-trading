import { SUBSCRIPTION_SETTING_KEYS } from "@/lib/membership/plans";
import { LOCK_FROM_KEY, isLockActive } from "@/lib/membership/lock";

// صلاحيات الأقسام حسب العضوية:
// الفضية = الأسهم فقط، الذهبية = الأوبشن فقط، الماسية/غير محددة/الإدارة = الكل.
// لا تُطبَّق إلا إذا شغّلت المدربة «تطبيق صلاحيات العضويات» في الإعدادات.

export type AssetAccess = {
  enforced: boolean;
  stocks: boolean;
  options: boolean;
  membershipType: string | null;
};

export function accessFor(
  membershipType: string | null | undefined,
  role: string | null | undefined,
  enforced: boolean
): AssetAccess {
  const type = membershipType || null;

  if (!enforced || role === "admin") {
    return { enforced, stocks: true, options: true, membershipType: type };
  }

  if (type === "silver") return { enforced, stocks: true, options: false, membershipType: type };
  if (type === "gold") return { enforced, stocks: false, options: true, membershipType: type };

  return { enforced, stocks: true, options: true, membershipType: type };
}

export function allowedAssetTypes(access: AssetAccess) {
  const list: string[] = [];
  if (access.stocks) list.push("stock");
  if (access.options) list.push("option");
  return list;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any };

export async function readEnforced(db: Db) {
  const { data } = await db
    .from("app_settings")
    .select("setting_key, setting_value")
    .in("setting_key", [SUBSCRIPTION_SETTING_KEYS.enforce, LOCK_FROM_KEY]);
  const rows = (data || []) as { setting_key: string; setting_value: unknown }[];
  const get = (key: string) => rows.find((row) => row.setting_key === key)?.setting_value;
  return isLockActive(get(SUBSCRIPTION_SETTING_KEYS.enforce), get(LOCK_FROM_KEY));
}

export async function loadAssetAccess(db: Db, userId: string): Promise<AssetAccess> {
  const [{ data: profile }, enforced] = await Promise.all([
    db.from("profiles").select("membership_type, role").eq("id", userId).maybeSingle(),
    readEnforced(db),
  ]);

  return accessFor(profile?.membership_type ?? null, profile?.role ?? null, enforced);
}

// تصفية قائمة حسب صلاحية العضوية: الأسهم / الأوبشن. العناصر بدون نوع معروف تبقى ظاهرة.
export function filterByAssetAccess<T>(
  rows: T[] | null | undefined,
  access: AssetAccess,
  assetOf: (row: T) => unknown
): T[] {
  const list = (rows || []) as T[];
  if (access.stocks && access.options) return list;

  return list.filter((row) => {
    const asset = assetOf(row);
    if (asset === "stock") return access.stocks;
    if (asset === "option") return access.options;
    return true;
  });
}

// نوع الأصل لصفقات التنبيهات (لتصفية التنبيهات المرتبطة بصفقة)
export async function tradeAssetTypes(db: Db, ids: unknown[]) {
  const unique = Array.from(new Set(ids.filter((id) => id !== null && id !== undefined).map(String)));
  const map = new Map<string, string>();
  if (unique.length === 0) return map;

  const { data } = await db.from("trades").select("id, asset_type").in("id", unique);
  for (const row of (data || []) as { id: unknown; asset_type: string | null }[]) {
    map.set(String(row.id), String(row.asset_type || ""));
  }
  return map;
}
