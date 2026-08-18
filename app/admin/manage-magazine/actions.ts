"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const MAX_COVER_SIZE =
  15 * 1024 * 1024;

const MAX_PDF_SIZE =
  50 * 1024 * 1024;

const ALLOWED_COVER_TYPES =
  new Set([
    "image/png",
    "image/jpeg",
    "image/webp",
  ]);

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
      "ليس لديك صلاحية إدارة المجلة."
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

function safeExtension(
  file: File,
  fallback: string
) {
  const fromName = file.name
    .split(".")
    .pop()
    ?.toLowerCase()
    .replace(
      /[^a-z0-9]/g,
      ""
    );

  return fromName || fallback;
}

async function uploadMagazineFile({
  supabase,
  userId,
  file,
  folder,
}: {
  supabase: Awaited<
    ReturnType<typeof createClient>
  >;
  userId: string;
  file: File;
  folder: "covers" | "pdf";
}) {
  const fallbackExtension =
    folder === "pdf"
      ? "pdf"
      : file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
          ? "webp"
          : "jpg";

  const extension =
    safeExtension(
      file,
      fallbackExtension
    );

  const randomPart =
    typeof crypto !== "undefined" &&
    "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random()
          .toString(36)
          .slice(2);

  const path =
    `${userId}/${folder}/` +
    `${Date.now()}-${randomPart}.${extension}`;

  const bytes =
    await file.arrayBuffer();

  const {
    error,
  } = await supabase.storage
    .from("magazine-files")
    .upload(
      path,
      bytes,
      {
        cacheControl: "3600",
        contentType: file.type,
        upsert: false,
      }
    );

  if (error) {
    throw new Error(
      "تعذر رفع الملف: " +
        error.message
    );
  }

  return path;
}

export async function createMagazineIssue(
  formData: FormData
) {
  const {
    supabase,
    user,
  } = await checkAdmin();

  const issueNumber = Number(
    formData.get("issue_number")
  );

  const title = String(
    formData.get("title") || ""
  ).trim();

  if (
    !Number.isInteger(issueNumber) ||
    issueNumber < 1
  ) {
    throw new Error(
      "رقم الإصدار غير صالح."
    );
  }

  if (!title) {
    throw new Error(
      "عنوان الإصدار مطلوب."
    );
  }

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
      "حالة الإصدار غير صالحة."
    );
  }

  const coverValue =
    formData.get("cover_file");

  const pdfValue =
    formData.get("pdf_file");

  const coverFile =
    coverValue instanceof File &&
    coverValue.size > 0
      ? coverValue
      : null;

  const pdfFile =
    pdfValue instanceof File &&
    pdfValue.size > 0
      ? pdfValue
      : null;

  if (
    coverFile &&
    !ALLOWED_COVER_TYPES.has(
      coverFile.type
    )
  ) {
    throw new Error(
      "غلاف المجلة يجب أن يكون PNG أو JPG أو WEBP."
    );
  }

  if (
    coverFile &&
    coverFile.size >
      MAX_COVER_SIZE
  ) {
    throw new Error(
      "حجم غلاف المجلة أكبر من 15 MB."
    );
  }

  if (
    pdfFile &&
    pdfFile.type !==
      "application/pdf"
  ) {
    throw new Error(
      "ملف المجلة يجب أن يكون PDF."
    );
  }

  if (
    pdfFile &&
    pdfFile.size >
      MAX_PDF_SIZE
  ) {
    throw new Error(
      "حجم ملف PDF أكبر من 50 MB."
    );
  }

  let coverPath:
    | string
    | null = null;

  let pdfPath:
    | string
    | null = null;

  try {
    if (coverFile) {
      coverPath =
        await uploadMagazineFile({
          supabase,
          userId: user.id,
          file: coverFile,
          folder: "covers",
        });
    }

    if (pdfFile) {
      pdfPath =
        await uploadMagazineFile({
          supabase,
          userId: user.id,
          file: pdfFile,
          folder: "pdf",
        });
    }

    const publishedAt =
      status === "published"
        ? new Date().toISOString()
        : null;

    const {
      error,
    } = await supabase
      .from("magazine_issues")
      .insert({
        issue_number:
          issueNumber,
        title,
        subtitle: textOrNull(
          formData.get("subtitle")
        ),
        description:
          textOrNull(
            formData.get(
              "description"
            )
          ),
        cover_image_path:
          coverPath,
        pdf_file_path:
          pdfPath,
        status,
        published_at:
          publishedAt,
        created_by: user.id,
      });

    if (error) {
      throw new Error(
        "تعذر إنشاء الإصدار: " +
          error.message
      );
    }
  } catch (error) {
    const uploadedPaths = [
      coverPath,
      pdfPath,
    ].filter(
      (value): value is string =>
        Boolean(value)
    );

    if (
      uploadedPaths.length > 0
    ) {
      await supabase.storage
        .from("magazine-files")
        .remove(uploadedPaths);
    }

    throw error;
  }

  revalidatePath(
    "/admin/manage-magazine"
  );
  revalidatePath("/dashboard");
}

export async function updateMagazineIssue(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const issueId = String(
    formData.get("issue_id") || ""
  );

  if (!issueId) {
    throw new Error(
      "معرّف الإصدار غير موجود."
    );
  }

  const title = String(
    formData.get("title") || ""
  ).trim();

  if (!title) {
    throw new Error(
      "عنوان الإصدار مطلوب."
    );
  }

  const {
    error,
  } = await supabase
    .from("magazine_issues")
    .update({
      title,
      subtitle: textOrNull(
        formData.get("subtitle")
      ),
      description: textOrNull(
        formData.get("description")
      ),
      cover_image_path: textOrNull(
        formData.get(
          "cover_image_path"
        )
      ),
      pdf_file_path: textOrNull(
        formData.get(
          "pdf_file_path"
        )
      ),
    })
    .eq("id", issueId);

  if (error) {
    throw new Error(
      "تعذر تعديل الإصدار: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-magazine"
  );
  revalidatePath("/dashboard");
}

export async function updateMagazineIssueStatus(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const issueId = String(
    formData.get("issue_id") || ""
  );

  const status = String(
    formData.get("status") || ""
  );

  if (!issueId) {
    throw new Error(
      "معرّف الإصدار غير موجود."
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
      "حالة الإصدار غير صالحة."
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
    .from("magazine_issues")
    .update(updateData)
    .eq("id", issueId);

  if (error) {
    throw new Error(
      "تعذر تحديث حالة الإصدار: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-magazine"
  );
  revalidatePath("/dashboard");
}

export async function deleteMagazineIssue(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const issueId = String(
    formData.get("issue_id") || ""
  );

  if (!issueId) {
    throw new Error(
      "معرّف الإصدار غير موجود."
    );
  }

  const {
    data: issue,
    error: readError,
  } = await supabase
    .from("magazine_issues")
    .select(
      "cover_image_path, pdf_file_path"
    )
    .eq("id", issueId)
    .maybeSingle();

  if (readError) {
    throw new Error(
      "تعذر قراءة بيانات الإصدار: " +
        readError.message
    );
  }

  const {
    error,
  } = await supabase
    .from("magazine_issues")
    .delete()
    .eq("id", issueId);

  if (error) {
    throw new Error(
      "تعذر حذف الإصدار: " +
        error.message
    );
  }

  const filesToRemove = [
    issue?.cover_image_path,
    issue?.pdf_file_path,
  ].filter(
    (value): value is string =>
      Boolean(value)
  );

  if (
    filesToRemove.length > 0
  ) {
    await supabase.storage
      .from("magazine-files")
      .remove(filesToRemove);
  }

  revalidatePath(
    "/admin/manage-magazine"
  );
  revalidatePath("/dashboard");
}
