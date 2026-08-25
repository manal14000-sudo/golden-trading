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

  const coverPath =
    textOrNull(
      formData.get(
        "cover_image_path"
      )
    );

  const pdfPath =
    textOrNull(
      formData.get(
        "pdf_file_path"
      )
    );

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

  const issueNumber = Number(
    formData.get("issue_number")
  );

  if (
    !Number.isInteger(issueNumber) ||
    issueNumber < 1
  ) {
    throw new Error(
      "رقم الإصدار غير صالح."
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

  const coverPath =
    textOrNull(
      formData.get(
        "cover_image_path"
      )
    );

  const pdfPath =
    textOrNull(
      formData.get(
        "pdf_file_path"
      )
    );

  const {
    data: currentIssue,
    error: currentIssueError,
  } = await supabase
    .from("magazine_issues")
    .select(
      "cover_image_path, pdf_file_path"
    )
    .eq("id", issueId)
    .maybeSingle();

  if (currentIssueError) {
    throw new Error(
      "تعذر قراءة ملفات الإصدار الحالية: " +
        currentIssueError.message
    );
  }

  const {
    error,
  } = await supabase
    .from("magazine_issues")
    .update({
      issue_number:
        issueNumber,
      title,
      subtitle: textOrNull(
        formData.get("subtitle")
      ),
      description: textOrNull(
        formData.get("description")
      ),
      cover_image_path:
        coverPath,
      pdf_file_path:
        pdfPath,
    })
    .eq("id", issueId);

  if (error) {
    throw new Error(
      "تعذر تعديل الإصدار: " +
        error.message
    );
  }

  const oldPaths = [
    currentIssue?.cover_image_path,
    currentIssue?.pdf_file_path,
  ].filter(
    (value): value is string =>
      Boolean(value)
  );

  const keptPaths = new Set(
    [
      coverPath,
      pdfPath,
    ].filter(
      (value): value is string =>
        Boolean(value)
    )
  );

  const pathsToRemove =
    oldPaths.filter(
      (path) =>
        !keptPaths.has(path)
    );

  if (
    pathsToRemove.length > 0
  ) {
    const {
      error: removeError,
    } = await supabase.storage
      .from("magazine-files")
      .remove(pathsToRemove);

    if (removeError) {
      console.error(
        "MAGAZINE OLD FILE REMOVE ERROR:",
        removeError
      );
    }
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
