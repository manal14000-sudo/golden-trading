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
      "ليس لديك صلاحية إدارة إضاءات التداول."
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

function validateLightContent({
  lightType,
  body,
  imagePath,
}: {
  lightType: string;
  body: string | null;
  imagePath: string | null;
}) {
  if (
    lightType !== "text" &&
    lightType !== "image"
  ) {
    throw new Error(
      "نوع الإضاءة غير صالح."
    );
  }

  if (
    lightType === "text" &&
    !body
  ) {
    throw new Error(
      "نص الإضاءة مطلوب."
    );
  }

  if (
    lightType === "image" &&
    !imagePath
  ) {
    throw new Error(
      "صورة الإضاءة مطلوبة."
    );
  }
}

export async function createTradingLight(
  formData: FormData
) {
  const {
    supabase,
    user,
  } = await checkAdmin();

  const lightType = String(
    formData.get("light_type") ||
      "text"
  );

  const title =
    textOrNull(
      formData.get("title")
    );

  const body =
    textOrNull(
      formData.get("body")
    );

  const imagePath =
    textOrNull(
      formData.get("image_path")
    );

  const status = String(
    formData.get("status") ||
      "draft"
  );

  if (
    ![
      "draft",
      "published",
      "archived",
    ].includes(status)
  ) {
    throw new Error(
      "حالة الإضاءة غير صالحة."
    );
  }

  validateLightContent({
    lightType,
    body,
    imagePath,
  });

  const publishedAt =
    status === "published"
      ? new Date().toISOString()
      : null;

  const {
    error,
  } = await supabase
    .from("trading_lights")
    .insert({
      light_type:
        lightType,
      title,
      body:
        lightType === "text"
          ? body
          : null,
      image_path:
        lightType === "image"
          ? imagePath
          : null,
      status,
      published_at:
        publishedAt,
      created_by:
        user.id,
    });

  if (error) {
    throw new Error(
      "تعذر إنشاء الإضاءة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-lights"
  );
  revalidatePath("/dashboard");
}

export async function updateTradingLight(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const lightId = String(
    formData.get("light_id") || ""
  );

  if (!lightId) {
    throw new Error(
      "معرّف الإضاءة غير موجود."
    );
  }

  const {
    data: currentLight,
    error: currentLightError,
  } = await supabase
    .from("trading_lights")
    .select("image_path")
    .eq("id", lightId)
    .maybeSingle();

  if (currentLightError) {
    throw new Error(
      "تعذر قراءة الصورة الحالية للإضاءة: " +
        currentLightError.message
    );
  }

  const lightType = String(
    formData.get("light_type") ||
      "text"
  );

  const title =
    textOrNull(
      formData.get("title")
    );

  const body =
    textOrNull(
      formData.get("body")
    );

  const imagePath =
    textOrNull(
      formData.get("image_path")
    );

  validateLightContent({
    lightType,
    body,
    imagePath,
  });

  const finalImagePath =
    lightType === "image"
      ? imagePath
      : null;

  const {
    error,
  } = await supabase
    .from("trading_lights")
    .update({
      light_type:
        lightType,
      title,
      body:
        lightType === "text"
          ? body
          : null,
      image_path:
        finalImagePath,
    })
    .eq("id", lightId);

  if (error) {
    throw new Error(
      "تعذر تعديل الإضاءة: " +
        error.message
    );
  }

  if (
    currentLight?.image_path &&
    currentLight.image_path !==
      finalImagePath
  ) {
    const {
      error: removeImageError,
    } = await supabase.storage
      .from("trading-lights")
      .remove([
        currentLight.image_path,
      ]);

    if (removeImageError) {
      console.error(
        "TRADING LIGHT OLD IMAGE REMOVE ERROR:",
        removeImageError
      );
    }
  }

  revalidatePath(
    "/admin/manage-lights"
  );
  revalidatePath("/dashboard");
}

export async function updateTradingLightStatus(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const lightId = String(
    formData.get("light_id") || ""
  );

  const status = String(
    formData.get("status") || ""
  );

  if (!lightId) {
    throw new Error(
      "معرّف الإضاءة غير موجود."
    );
  }

  if (
    ![
      "draft",
      "published",
      "archived",
    ].includes(status)
  ) {
    throw new Error(
      "حالة الإضاءة غير صالحة."
    );
  }

  const updateData: {
    status: string;
    published_at?: string | null;
  } = {
    status,
  };

  if (status === "published") {
    updateData.published_at =
      new Date().toISOString();
  }

  if (status === "draft") {
    updateData.published_at =
      null;
  }

  const {
    error,
  } = await supabase
    .from("trading_lights")
    .update(updateData)
    .eq("id", lightId);

  if (error) {
    throw new Error(
      "تعذر تحديث حالة الإضاءة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-lights"
  );
  revalidatePath("/dashboard");
}

export async function deleteTradingLight(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const lightId = String(
    formData.get("light_id") || ""
  );

  if (!lightId) {
    throw new Error(
      "معرّف الإضاءة غير موجود."
    );
  }

  const {
    data: light,
    error: readError,
  } = await supabase
    .from("trading_lights")
    .select("image_path")
    .eq("id", lightId)
    .maybeSingle();

  if (readError) {
    throw new Error(
      "تعذر قراءة بيانات الإضاءة: " +
        readError.message
    );
  }

  const {
    error,
  } = await supabase
    .from("trading_lights")
    .delete()
    .eq("id", lightId);

  if (error) {
    throw new Error(
      "تعذر حذف الإضاءة: " +
        error.message
    );
  }

  if (light?.image_path) {
    await supabase.storage
      .from("trading-lights")
      .remove([
        light.image_path,
      ]);
  }

  revalidatePath(
    "/admin/manage-lights"
  );
  revalidatePath("/dashboard");
}
