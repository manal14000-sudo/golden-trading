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
      "ليس لديك صلاحية إدارة مناطق الدعم والمقاومة."
    );
  }

  return {
    supabase,
    user,
  };
}

function numberOrNull(
  value: FormDataEntryValue | null
) {
  if (
    !value ||
    String(value).trim() === ""
  ) {
    return null;
  }

  const number = Number(value);

  return Number.isNaN(number)
    ? null
    : number;
}

function textOrNull(
  value: FormDataEntryValue | null
) {
  const text =
    String(value || "").trim();

  return text || null;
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

export async function createZone(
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

  // الاسم العربي يُحدد تلقائيًا من نفس قاموس نخبة الشركات والمراقبة.
  const companyName =
    getArabicCompanyNameBySymbol(symbol);

  const zoneType = String(
    formData.get("zone_type") ||
      "support"
  );

  const optionBias =
    optionBiasValue(
      formData.get("option_bias")
    );

  const isVisible =
    String(
      formData.get("is_visible") ||
        "true"
    ) === "true";

  const priceFrom = numberOrNull(
    formData.get("price_from")
  );

  const priceTo = numberOrNull(
    formData.get("price_to")
  );

  if (
    zoneType !== "support" &&
    zoneType !== "resistance"
  ) {
    throw new Error(
      "نوع المنطقة غير صالح."
    );
  }

  if (priceFrom === null) {
    throw new Error(
      "السعر الأساسي للمنطقة مطلوب."
    );
  }

  const {
    error,
  } = await supabase
    .from("market_zones")
    .insert({
      symbol,
      company_name: companyName,
      zone_type: zoneType,
      option_bias: optionBias,
      is_visible: isVisible,
      price_from: priceFrom,
      price_to: priceTo,
      timeframe:
        textOrNull(
          formData.get("timeframe")
        ) || "daily",
      importance:
        textOrNull(
          formData.get("importance")
        ) || "medium",
      status:
        textOrNull(
          formData.get("status")
        ) || "active",
      notes: textOrNull(
        formData.get("notes")
      ),
      chart_image_path:
        textOrNull(
          formData.get(
            "chart_image_path"
          )
        ),
      created_by: user.id,
    });

  if (error) {
    throw new Error(
      "تعذر حفظ المنطقة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-zones"
  );
  revalidatePath("/admin/favorites");
  revalidatePath("/dashboard");
}

export async function updateZone(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const zoneId = String(
    formData.get("zone_id") || ""
  );

  if (!zoneId) {
    throw new Error(
      "معرّف المنطقة غير موجود."
    );
  }

  // نموذج تعديل المنطقة الحالي لا يحتوي على حقل لتغيير الرمز،
  // لذلك نقرأ رمز المنطقة المحفوظ ونحدث الاسم العربي منه تلقائيًا.
  const {
    data: currentZone,
    error: currentZoneError,
  } = await supabase
    .from("market_zones")
    .select("symbol, company_name")
    .eq("id", zoneId)
    .maybeSingle();

  if (
    currentZoneError ||
    !currentZone
  ) {
    throw new Error(
      "تعذر قراءة رمز الشركة للمنطقة الحالية."
    );
  }

  const symbol = String(
    currentZone.symbol || ""
  )
    .trim()
    .toUpperCase();

  if (!symbol) {
    throw new Error(
      "رمز الشركة للمنطقة الحالية غير موجود."
    );
  }

  const companyName =
    getArabicCompanyNameBySymbol(
      symbol,
      currentZone.company_name
    );

  const zoneType = String(
    formData.get("zone_type") ||
      "support"
  );

  if (
    zoneType !== "support" &&
    zoneType !== "resistance"
  ) {
    throw new Error(
      "نوع المنطقة غير صالح."
    );
  }

  const optionBias =
    optionBiasValue(
      formData.get("option_bias")
    );

  const isVisible =
    String(
      formData.get("is_visible") ||
        "true"
    ) === "true";

  const priceFrom = numberOrNull(
    formData.get("price_from")
  );

  const priceTo = numberOrNull(
    formData.get("price_to")
  );

  if (priceFrom === null) {
    throw new Error(
      "السعر الأساسي للمنطقة مطلوب."
    );
  }

  const {
    error,
  } = await supabase
    .from("market_zones")
    .update({
      company_name: companyName,
      zone_type: zoneType,
      option_bias: optionBias,
      is_visible: isVisible,
      price_from: priceFrom,
      price_to: priceTo,
      timeframe:
        textOrNull(
          formData.get("timeframe")
        ) || "daily",
      importance:
        textOrNull(
          formData.get("importance")
        ) || "medium",
      notes: textOrNull(
        formData.get("notes")
      ),
      chart_image_path:
        textOrNull(
          formData.get(
            "chart_image_path"
          )
        ),
      updated_at:
        new Date().toISOString(),
    })
    .eq("id", zoneId);

  if (error) {
    throw new Error(
      "تعذر تعديل المنطقة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-zones"
  );
  revalidatePath("/admin/favorites");
  revalidatePath("/dashboard");
}

export async function updateZoneEntrySignal(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const zoneId = String(
    formData.get("zone_id") || ""
  );

  const entrySignalStatus = String(
    formData.get(
      "entry_signal_status"
    ) || "waiting"
  );

  const entrySignalNote =
    textOrNull(
      formData.get(
        "entry_signal_note"
      )
    );

  if (!zoneId) {
    throw new Error(
      "معرّف المنطقة غير موجود."
    );
  }

  const allowedStatuses = new Set([
    "waiting",
    "ready",
    "entered",
    "blocked",
    "archived",
  ]);

  if (
    !allowedStatuses.has(
      entrySignalStatus
    )
  ) {
    throw new Error(
      "حالة قرار الدخول غير صالحة."
    );
  }

  const {
    error,
  } = await supabase
    .from("market_zones")
    .update({
      entry_signal_status:
        entrySignalStatus,
      entry_signal_note:
        entrySignalNote,
      entry_signal_updated_at:
        new Date().toISOString(),
      updated_at:
        new Date().toISOString(),
    })
    .eq("id", zoneId);

  if (error) {
    throw new Error(
      "تعذر تحديث حالة الدخول: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-zones"
  );
  revalidatePath("/admin/favorites");
  revalidatePath("/dashboard");
}

export async function updateZoneStatus(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const zoneId = String(
    formData.get("zone_id") || ""
  );

  const status = String(
    formData.get("status") ||
      "active"
  );

  if (!zoneId) {
    throw new Error(
      "معرّف المنطقة غير موجود."
    );
  }

  if (
    status !== "active" &&
    status !== "inactive"
  ) {
    throw new Error(
      "حالة المنطقة غير صالحة."
    );
  }

  const {
    error,
  } = await supabase
    .from("market_zones")
    .update({
      status,
      updated_at:
        new Date().toISOString(),
    })
    .eq("id", zoneId);

  if (error) {
    throw new Error(
      "تعذر تحديث حالة المنطقة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-zones"
  );
  revalidatePath("/admin/favorites");
  revalidatePath("/dashboard");
}

export async function deleteZone(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const zoneId = String(
    formData.get("zone_id") || ""
  );

  if (!zoneId) {
    throw new Error(
      "معرّف المنطقة غير موجود."
    );
  }

  const {
    data: existingZone,
    error: readError,
  } = await supabase
    .from("market_zones")
    .select("chart_image_path")
    .eq("id", zoneId)
    .maybeSingle();

  if (readError) {
    throw new Error(
      "تعذر قراءة بيانات المنطقة: " +
        readError.message
    );
  }

  const {
    error,
  } = await supabase
    .from("market_zones")
    .delete()
    .eq("id", zoneId);

  if (error) {
    throw new Error(
      "تعذر حذف المنطقة: " +
        error.message
    );
  }

  if (
    existingZone?.chart_image_path
  ) {
    await supabase.storage
      .from("trade-charts")
      .remove([
        existingZone.chart_image_path,
      ]);
  }

  revalidatePath(
    "/admin/manage-zones"
  );
  revalidatePath("/admin/favorites");
  revalidatePath("/dashboard");
}
