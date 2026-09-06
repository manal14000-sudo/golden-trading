"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getArabicCompanyNameBySymbol } from "@/lib/company-names";

async function checkAdmin() {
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
      "ليس لديك صلاحية إدارة قائمة المراقبة."
    );
  }

  return {
    supabase,
    user,
  };
}

function textOrNull(
  value: FormDataEntryValue | null
) {
  const text = String(value || "").trim();
  return text || null;
}

function integerOrZero(
  value: FormDataEntryValue | null
) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed)) {
    return 0;
  }

  return parsed;
}

function validateWatchStatus(
  value: string
) {
  const allowed = [
    "watching",
    "near_support",
    "near_resistance",
    "waiting_confirmation",
    "ready_entry",
    "paused",
  ];

  if (!allowed.includes(value)) {
    throw new Error(
      "حالة المراقبة غير صالحة."
    );
  }
}

function optionBiasValue(
  value: FormDataEntryValue | null
) {
  const bias = String(
    value || ""
  ).trim();

  if (!bias) {
    return null;
  }

  if (
    bias !== "call" &&
    bias !== "put"
  ) {
    throw new Error(
      "اختيار CALL / PUT غير صالح."
    );
  }

  return bias;
}

export async function createWatchlistItem(
  formData: FormData
) {
  const {
    supabase,
    user,
  } = await checkAdmin();

  const symbol = String(
    formData.get("symbol") || ""
  )
    .trim()
    .toUpperCase();

  if (!symbol) {
    throw new Error(
      "رمز الشركة مطلوب."
    );
  }

  // الاسم العربي يحدد تلقائيًا من نفس قاموس نخبة الشركات.
  const companyName =
    getArabicCompanyNameBySymbol(symbol);

  const watchStatus = String(
    formData.get("watch_status") ||
      "watching"
  );

  const optionBias =
    optionBiasValue(
      formData.get("option_bias")
    );

  const importantLevel =
    textOrNull(
      formData.get("important_level")
    );

  const note =
    textOrNull(
      formData.get("note")
    );

  const isVisible =
    String(
      formData.get("is_visible") ||
        "true"
    ) === "true";

  const displayOrder =
    integerOrZero(
      formData.get("display_order")
    );

  validateWatchStatus(
    watchStatus
  );

  const {
    error,
  } = await supabase
    .from("watchlist_items")
    .insert({
      symbol,
      company_name:
        companyName,
      watch_status:
        watchStatus,
      option_bias:
        optionBias,
      important_level:
        importantLevel,
      note,
      is_visible:
        isVisible,
      display_order:
        displayOrder,
      created_by:
        user.id,
    });

  if (error) {
    throw new Error(
      "تعذر إضافة الشركة للمراقبة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-watchlist"
  );
  revalidatePath("/admin/favorites");
  revalidatePath("/dashboard");
}

export async function updateWatchlistItem(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const itemId = String(
    formData.get("item_id") || ""
  );

  if (!itemId) {
    throw new Error(
      "معرّف عنصر المراقبة غير موجود."
    );
  }

  const symbol = String(
    formData.get("symbol") || ""
  )
    .trim()
    .toUpperCase();

  if (!symbol) {
    throw new Error(
      "رمز الشركة مطلوب."
    );
  }

  // عند تغيير الرمز يتحدث الاسم العربي تلقائيًا أيضًا.
  const companyName =
    getArabicCompanyNameBySymbol(symbol);

  const watchStatus = String(
    formData.get("watch_status") ||
      "watching"
  );

  const optionBias =
    optionBiasValue(
      formData.get("option_bias")
    );

  const importantLevel =
    textOrNull(
      formData.get("important_level")
    );

  const note =
    textOrNull(
      formData.get("note")
    );

  const isVisible =
    String(
      formData.get("is_visible") ||
        "true"
    ) === "true";

  const displayOrder =
    integerOrZero(
      formData.get("display_order")
    );

  validateWatchStatus(
    watchStatus
  );

  const {
    error,
  } = await supabase
    .from("watchlist_items")
    .update({
      symbol,
      company_name:
        companyName,
      watch_status:
        watchStatus,
      option_bias:
        optionBias,
      important_level:
        importantLevel,
      note,
      is_visible:
        isVisible,
      display_order:
        displayOrder,
    })
    .eq("id", itemId);

  if (error) {
    throw new Error(
      "تعذر تعديل عنصر المراقبة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-watchlist"
  );
  revalidatePath("/admin/favorites");
  revalidatePath("/dashboard");
}

export async function updateWatchlistStatus(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const itemId = String(
    formData.get("item_id") || ""
  );

  const watchStatus = String(
    formData.get("watch_status") || ""
  );

  if (!itemId) {
    throw new Error(
      "معرّف عنصر المراقبة غير موجود."
    );
  }

  validateWatchStatus(
    watchStatus
  );

  const {
    error,
  } = await supabase
    .from("watchlist_items")
    .update({
      watch_status:
        watchStatus,
    })
    .eq("id", itemId);

  if (error) {
    throw new Error(
      "تعذر تحديث حالة المراقبة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-watchlist"
  );
  revalidatePath("/admin/favorites");
  revalidatePath("/dashboard");
}

export async function updateWatchlistVisibility(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const itemId = String(
    formData.get("item_id") || ""
  );

  const isVisible =
    String(
      formData.get("is_visible") ||
        "false"
    ) === "true";

  if (!itemId) {
    throw new Error(
      "معرّف عنصر المراقبة غير موجود."
    );
  }

  const {
    error,
  } = await supabase
    .from("watchlist_items")
    .update({
      is_visible:
        isVisible,
    })
    .eq("id", itemId);

  if (error) {
    throw new Error(
      "تعذر تحديث ظهور عنصر المراقبة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-watchlist"
  );
  revalidatePath("/admin/favorites");
  revalidatePath("/dashboard");
}

export async function deleteWatchlistItem(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const itemId = String(
    formData.get("item_id") || ""
  );

  if (!itemId) {
    throw new Error(
      "معرّف عنصر المراقبة غير موجود."
    );
  }

  const {
    error,
  } = await supabase
    .from("watchlist_items")
    .delete()
    .eq("id", itemId);

  if (error) {
    throw new Error(
      "تعذر حذف عنصر المراقبة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-watchlist"
  );
  revalidatePath("/admin/favorites");
  revalidatePath("/dashboard");
}
