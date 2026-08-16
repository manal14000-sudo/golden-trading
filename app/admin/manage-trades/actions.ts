"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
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
    data: adminProfile,
    error: adminProfileError,
  } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (
    adminProfileError ||
    !adminProfile ||
    adminProfile.role !== "admin"
  ) {
    throw new Error(
      "ليس لديك صلاحية إدارة الصفقات."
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

function checked(
  formData: FormData,
  field: string
) {
  const value = formData.get(field);

  return (
    value === "on" ||
    value === "true" ||
    value === "1"
  );
}

export async function createTrade(
  formData: FormData
) {
  const {
    supabase,
    user,
  } = await checkAdmin();

  const assetType = String(
    formData.get("asset_type") ||
      "option"
  );

  const optionType =
    assetType === "option"
      ? String(
          formData.get("option_type") ||
            "call"
        )
      : null;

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

  const chartImagePath =
    String(
      formData.get(
        "chart_image_path"
      ) || ""
    ).trim() || null;

  if (
    chartImagePath &&
    !chartImagePath.startsWith(
      `${user.id}/`
    )
  ) {
    throw new Error(
      "مسار صورة الشارت غير صالح."
    );
  }

  const sendToSite = checked(
    formData,
    "send_to_site"
  );

  const sendToTelegram = checked(
    formData,
    "send_to_telegram"
  );

  const { error } = await supabase
    .from("trades")
    .insert({
      symbol,

      company_name:
        String(
          formData.get(
            "company_name"
          ) || ""
        ).trim() || null,

      asset_type: assetType,

      trading_style: String(
        formData.get(
          "trading_style"
        ) || "scalp"
      ),

      option_type: optionType,

      strike_price: numberOrNull(
        formData.get(
          "strike_price"
        )
      ),

      expiration_date:
        String(
          formData.get(
            "expiration_date"
          ) || ""
        ) || null,

      entry_price: numberOrNull(
        formData.get(
          "entry_price"
        )
      ),

      entry_zone:
        String(
          formData.get(
            "entry_zone"
          ) || ""
        ).trim() || null,

      target_1: numberOrNull(
        formData.get(
          "target_1"
        )
      ),

      target_2: numberOrNull(
        formData.get(
          "target_2"
        )
      ),

      target_3: numberOrNull(
        formData.get(
          "target_3"
        )
      ),

      stop_loss: numberOrNull(
        formData.get(
          "stop_loss"
        )
      ),

      status: String(
        formData.get("status") ||
          "waiting"
      ),

      notes:
        String(
          formData.get(
            "notes"
          ) || ""
        ).trim() || null,

      chart_image_path:
        chartImagePath,

      send_to_site:
        sendToSite,

      send_to_telegram:
        sendToTelegram,

      created_by: user.id,
    });

  if (error) {
    if (chartImagePath) {
      await supabase.storage
        .from("trade-charts")
        .remove([
          chartImagePath,
        ]);
    }

    throw new Error(
      "تعذر حفظ الصفقة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath("/admin");
  revalidatePath(
    "/dashboard"
  );
}

export async function updateTrade(
  formData: FormData
) {
  const {
    supabase,
    user,
  } = await checkAdmin();

  const tradeId = String(
    formData.get("trade_id") || ""
  );

  if (!tradeId) {
    throw new Error(
      "معرّف الصفقة غير موجود."
    );
  }

  const {
    data: existingTrade,
    error: existingTradeError,
  } = await supabase
    .from("trades")
    .select(
      "chart_image_path"
    )
    .eq("id", tradeId)
    .maybeSingle();

  if (existingTradeError) {
    throw new Error(
      "تعذر قراءة صورة الصفقة الحالية: " +
        existingTradeError.message
    );
  }

  const oldChartPath =
    existingTrade?.chart_image_path ||
    null;

  const newChartPath =
    String(
      formData.get(
        "chart_image_path"
      ) || ""
    ).trim() || null;

  const chartWasReplaced =
    newChartPath &&
    newChartPath !==
      oldChartPath;

  if (
    chartWasReplaced &&
    !newChartPath.startsWith(
      `${user.id}/`
    )
  ) {
    throw new Error(
      "مسار صورة الشارت الجديدة غير صالح."
    );
  }

  const { error } = await supabase
    .from("trades")
    .update({
      entry_price: numberOrNull(
        formData.get(
          "entry_price"
        )
      ),

      target_1: numberOrNull(
        formData.get(
          "target_1"
        )
      ),

      target_2: numberOrNull(
        formData.get(
          "target_2"
        )
      ),

      target_3: numberOrNull(
        formData.get(
          "target_3"
        )
      ),

      stop_loss: numberOrNull(
        formData.get(
          "stop_loss"
        )
      ),

      status: String(
        formData.get("status") ||
          "waiting"
      ),

      notes:
        String(
          formData.get(
            "notes"
          ) || ""
        ).trim() || null,

      chart_image_path:
        newChartPath,

      send_to_site:
        checked(
          formData,
          "send_to_site"
        ),

      send_to_telegram:
        checked(
          formData,
          "send_to_telegram"
        ),
    })
    .eq("id", tradeId);

  if (error) {
    if (
      chartWasReplaced &&
      newChartPath
    ) {
      await supabase.storage
        .from("trade-charts")
        .remove([
          newChartPath,
        ]);
    }

    throw new Error(
      "تعذر تعديل الصفقة: " +
        error.message
    );
  }

  if (
    chartWasReplaced &&
    oldChartPath
  ) {
    await supabase.storage
      .from("trade-charts")
      .remove([
        oldChartPath,
      ]);
  }

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath("/admin");
  revalidatePath(
    "/dashboard"
  );
}

export async function updateTradeStatus(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const tradeId = String(
    formData.get("trade_id") || ""
  );

  const status = String(
    formData.get("status") || ""
  );

  const allowedStatuses = [
    "waiting",
    "entered",
    "open",
    "target1",
    "target2",
    "target3",
    "stopped",
    "closed",
  ];

  if (!tradeId) {
    throw new Error(
      "معرّف الصفقة غير موجود."
    );
  }

  if (
    !allowedStatuses.includes(
      status
    )
  ) {
    throw new Error(
      "حالة الصفقة غير صالحة."
    );
  }

  const { error } =
    await supabase
      .from("trades")
      .update({
        status,
      })
      .eq("id", tradeId);

  if (error) {
    throw new Error(
      "تعذر تحديث حالة الصفقة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath("/admin");
  revalidatePath(
    "/dashboard"
  );
}

export async function deleteTrade(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const tradeId = String(
    formData.get("trade_id") || ""
  );

  if (!tradeId) {
    throw new Error(
      "معرّف الصفقة غير موجود."
    );
  }

  const {
    data: tradeToDelete,
  } = await supabase
    .from("trades")
    .select(
      "chart_image_path"
    )
    .eq("id", tradeId)
    .maybeSingle();

  const { error } =
    await supabase
      .from("trades")
      .delete()
      .eq("id", tradeId);

  if (error) {
    throw new Error(
      "تعذر حذف الصفقة: " +
        error.message
    );
  }

  if (
    tradeToDelete
      ?.chart_image_path
  ) {
    await supabase.storage
      .from("trade-charts")
      .remove([
        tradeToDelete
          .chart_image_path,
      ]);
  }

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath("/admin");
  revalidatePath(
    "/dashboard"
  );
}
