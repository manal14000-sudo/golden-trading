"use server";

// حفظ سريع لاتجاه السوق من نافذة التذكير (للإدارة فقط).
// لا يغيّر إعداد إظهار الاتجاه للمتدربين.
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const DIRECTIONS = new Set(["positive", "negative", "neutral"]);
const MOMENTUM = new Set(["buy", "sell"]);
const STRENGTHS = new Set(["weak", "medium", "strong"]);

export async function quickSaveMarketDirection(input: {
  direction: string;
  momentum: string;
  strength: string;
}): Promise<{ ok: true; updatedAt: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "يلزم تسجيل الدخول." };

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (!profile || profile.role !== "admin") return { ok: false, error: "ليس لديك صلاحية تعديل اتجاه السوق." };

  const { direction, momentum, strength } = input;
  if (!DIRECTIONS.has(direction) || !MOMENTUM.has(momentum) || !STRENGTHS.has(strength)) {
    return { ok: false, error: "إحدى قيم اتجاه السوق غير صالحة." };
  }

  const updatedAt = new Date().toISOString();
  const { error } = await supabase.from("app_settings").upsert(
    [
      { setting_key: "market_direction", setting_value: direction },
      { setting_key: "market_momentum_type", setting_value: momentum },
      { setting_key: "market_momentum_strength", setting_value: strength },
      { setting_key: "market_direction_updated_at", setting_value: updatedAt },
    ],
    { onConflict: "setting_key" }
  );
  if (error) return { ok: false, error: "تعذر حفظ اتجاه السوق: " + error.message };

  revalidatePath("/admin/settings");
  revalidatePath("/admin");
  revalidatePath("/dashboard");
  return { ok: true, updatedAt };
}
