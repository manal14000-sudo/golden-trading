"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function toggleTradeFavorite(
  formData: FormData
) {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    profile.role !== "admin"
  ) {
    throw new Error(
      "ليس لديك صلاحية تعديل المفضلة."
    );
  }

  const tradeId = String(
    formData.get("trade_id") || ""
  ).trim();

  const favoriteAction = String(
    formData.get("favorite_action") || ""
  ).trim();

  if (!tradeId) {
    throw new Error(
      "معرّف الصفقة غير موجود."
    );
  }

  const {
    data: visibleTrade,
    error: tradeReadError,
  } = await supabase
    .from("trades")
    .select("id")
    .eq("id", tradeId)
    .is("deleted_at", null)
    .maybeSingle();

  if (
    tradeReadError ||
    !visibleTrade
  ) {
    throw new Error(
      "الصفقة غير متاحة حاليًا."
    );
  }

  if (favoriteAction === "remove") {
    const { error } = await supabase
      .from("favorites")
      .delete()
      .eq("user_id", user.id)
      .eq("item_type", "trade")
      .eq("item_id", tradeId);

    if (error) {
      throw new Error(
        "تعذر حذف الصفقة من المفضلة: " +
          error.message
      );
    }
  } else {
    const { error } = await supabase
      .from("favorites")
      .upsert(
        {
          user_id: user.id,
          item_type: "trade",
          item_id: tradeId,
        },
        {
          onConflict:
            "user_id,item_type,item_id",
          ignoreDuplicates: true,
        }
      );

    if (error) {
      throw new Error(
        "تعذر إضافة الصفقة إلى المفضلة: " +
          error.message
      );
    }
  }

  revalidatePath("/admin/manage-trades");
  revalidatePath("/admin/favorites");
}
