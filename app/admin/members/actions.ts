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

  const { data: profile, error } =
    await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

  if (
    error ||
    !profile ||
    profile.role !== "admin"
  ) {
    throw new Error(
      "ليس لديك صلاحية إدارة العضويات."
    );
  }

  return supabase;
}

export async function updateMembership(
  formData: FormData
) {
  const supabase = await checkAdmin();

  const memberId = String(
    formData.get("member_id") || ""
  );

  const action = String(
    formData.get("membership_action") || ""
  );

  if (!memberId) {
    throw new Error(
      "معرّف العضو غير موجود."
    );
  }

  let membershipStatus = "pending";
  let subscriptionStatus = "inactive";

  if (
    action === "approve" ||
    action === "reactivate"
  ) {
    membershipStatus = "approved";
    subscriptionStatus = "active";
  } else if (action === "reject") {
    membershipStatus = "rejected";
  } else if (action === "suspend") {
    membershipStatus = "suspended";
  } else {
    throw new Error(
      "إجراء العضوية غير صالح."
    );
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      membership_status:
        membershipStatus,
      subscription_status:
        subscriptionStatus,
      updated_at:
        new Date().toISOString(),
    })
    .eq("id", memberId)
    .eq("role", "trainee");

  if (error) {
    throw new Error(
      "تعذر تحديث العضوية: " +
        error.message
    );
  }

  revalidatePath("/admin/members");
  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

export async function updateMemberExpiry(
  formData: FormData
) {
  const supabase = await checkAdmin();

  const memberId = String(
    formData.get("member_id") || ""
  );

  const startDate =
    String(
      formData.get(
        "subscription_start_date"
      ) || ""
    ).trim() || null;

  const expiryDate =
    String(
      formData.get(
        "subscription_end_date"
      ) || ""
    ).trim() || null;

  if (!memberId) {
    throw new Error(
      "معرّف العضو غير موجود."
    );
  }

  if (
    startDate &&
    expiryDate &&
    startDate > expiryDate
  ) {
    throw new Error(
      "تاريخ بداية العضوية لا يمكن أن يكون بعد تاريخ الانتهاء."
    );
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      subscription_start_date:
        startDate,
      subscription_end_date:
        expiryDate,
      updated_at:
        new Date().toISOString(),
    })
    .eq("id", memberId)
    .eq("role", "trainee");

  if (error) {
    throw new Error(
      "تعذر تحديث فترة العضوية: " +
        error.message
    );
  }

  revalidatePath("/admin/members");
  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settings");
}

export async function updateMembershipType(
  formData: FormData
) {
  const supabase = await checkAdmin();

  const memberId = String(
    formData.get("member_id") || ""
  );

  const rawType = String(
    formData.get("membership_type") || ""
  ).trim();

  if (!memberId) {
    throw new Error(
      "معرّف العضو غير موجود."
    );
  }

  const membershipType =
    rawType === ""
      ? null
      : rawType;

  if (
    membershipType !== null &&
    ![
      "silver",
      "gold",
      "diamond",
    ].includes(membershipType)
  ) {
    throw new Error(
      "نوع العضوية غير صالح."
    );
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      membership_type:
        membershipType,
      updated_at:
        new Date().toISOString(),
    })
    .eq("id", memberId)
    .eq("role", "trainee");

  if (error) {
    throw new Error(
      "تعذر تحديث نوع العضوية: " +
        error.message
    );
  }

  revalidatePath("/admin/members");
  revalidatePath("/admin");
  revalidatePath("/dashboard");
}
