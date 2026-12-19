import { SUBSCRIPTION_SETTING_KEYS } from "@/lib/membership/plans";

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
    .select("setting_value")
    .eq("setting_key", SUBSCRIPTION_SETTING_KEYS.enforce)
    .maybeSingle();
  return String(data?.setting_value || "") === "true";
}

export async function loadAssetAccess(db: Db, userId: string): Promise<AssetAccess> {
  const [{ data: profile }, enforced] = await Promise.all([
    db.from("profiles").select("membership_type, role").eq("id", userId).maybeSingle(),
    readEnforced(db),
  ]);

  return accessFor(profile?.membership_type ?? null, profile?.role ?? null, enforced);
}
