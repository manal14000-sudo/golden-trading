"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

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
  const text =
    String(value || "").trim();

  return text || null;
}

function numberOrNull(
  value: FormDataEntryValue | null
) {
  if (
    value === null ||
    String(value).trim() === ""
  ) {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed)
    ? parsed
    : null;
}

function validateLevelType(
  value: string
) {
  const allowed = [
    "watch",
    "support",
    "resistance",
    "breakout",
  ];

  if (!allowed.includes(value)) {
    throw new Error(
      "نوع المستوى غير صالح."
    );
  }
}

function validateMonitorStatus(
  value: string
) {
  const allowed = [
    "watching",
    "near_level",
    "ready",
    "avoid",
  ];

  if (!allowed.includes(value)) {
    throw new Error(
      "حالة المراقبة غير صالحة."
    );
  }
}

function validateVisibilityStatus(
  value: string
) {
  const allowed = [
    "draft",
    "published",
    "archived",
  ];

  if (!allowed.includes(value)) {
    throw new Error(
      "حالة الظهور غير صالحة."
    );
  }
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

  const companyName =
    textOrNull(
      formData.get("company_name")
    );

  const note =
    textOrNull(
      formData.get("note")
    );

  const keyLevel =
    numberOrNull(
      formData.get("key_level")
    );

  const levelType = String(
    formData.get("level_type") ||
      "watch"
  );

  const monitorStatus = String(
    formData.get("monitor_status") ||
      "watching"
  );

  const visibilityStatus = String(
    formData.get("visibility_status") ||
      "draft"
  );

  if (!symbol) {
    throw new Error(
      "رمز الشركة مطلوب."
    );
  }

  validateLevelType(
    levelType
  );

  validateMonitorStatus(
    monitorStatus
  );

  validateVisibilityStatus(
    visibilityStatus
  );

  const {
    error,
  } = await supabase
    .from("watchlist_items")
    .insert({
      symbol,
      company_name:
        companyName,
      note,
      key_level:
        keyLevel,
      level_type:
        levelType,
      monitor_status:
        monitorStatus,
      visibility_status:
        visibilityStatus,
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
  revalidatePath(
    "/dashboard"
  );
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

  const companyName =
    textOrNull(
      formData.get("company_name")
    );

  const note =
    textOrNull(
      formData.get("note")
    );

  const keyLevel =
    numberOrNull(
      formData.get("key_level")
    );

  const levelType = String(
    formData.get("level_type") ||
      "watch"
  );

  const monitorStatus = String(
    formData.get("monitor_status") ||
      "watching"
  );

  const visibilityStatus = String(
    formData.get("visibility_status") ||
      "draft"
  );

  if (!symbol) {
    throw new Error(
      "رمز الشركة مطلوب."
    );
  }

  validateLevelType(
    levelType
  );

  validateMonitorStatus(
    monitorStatus
  );

  validateVisibilityStatus(
    visibilityStatus
  );

  const {
    error,
  } = await supabase
    .from("watchlist_items")
    .update({
      symbol,
      company_name:
        companyName,
      note,
      key_level:
        keyLevel,
      level_type:
        levelType,
      monitor_status:
        monitorStatus,
      visibility_status:
        visibilityStatus,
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
  revalidatePath(
    "/dashboard"
  );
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

  const monitorStatus = String(
    formData.get("monitor_status") || ""
  );

  if (!itemId) {
    throw new Error(
      "معرّف عنصر المراقبة غير موجود."
    );
  }

  validateMonitorStatus(
    monitorStatus
  );

  const {
    error,
  } = await supabase
    .from("watchlist_items")
    .update({
      monitor_status:
        monitorStatus,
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
  revalidatePath(
    "/dashboard"
  );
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

  const visibilityStatus = String(
    formData.get("visibility_status") || ""
  );

  if (!itemId) {
    throw new Error(
      "معرّف عنصر المراقبة غير موجود."
    );
  }

  validateVisibilityStatus(
    visibilityStatus
  );

  const {
    error,
  } = await supabase
    .from("watchlist_items")
    .update({
      visibility_status:
        visibilityStatus,
    })
    .eq("id", itemId);

  if (error) {
    throw new Error(
      "تعذر تحديث حالة الظهور: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-watchlist"
  );
  revalidatePath(
    "/dashboard"
  );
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
  revalidatePath(
    "/dashboard"
  );
}
