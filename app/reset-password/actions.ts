"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function updatePassword(formData: FormData) {
  const supabase = await createClient();

  const password = String(
    formData.get("password") ?? ""
  );

  const confirmPassword = String(
    formData.get("confirm_password") ?? ""
  );

  if (password.length < 8) {
    redirect(
      `/reset-password?error=${encodeURIComponent(
        "كلمة المرور يجب أن تكون 8 أحرف على الأقل."
      )}`
    );
  }

  if (password !== confirmPassword) {
    redirect(
      `/reset-password?error=${encodeURIComponent(
        "كلمتا المرور غير متطابقتين."
      )}`
    );
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect(
      `/reset-password?error=${encodeURIComponent(
        "رابط الاستعادة غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا."
      )}`
    );
  }

  const { error } = await supabase.auth.updateUser({
    password,
  });

  if (error) {
    redirect(
      `/reset-password?error=${encodeURIComponent(
        "تعذر تحديث كلمة المرور. حاول مرة أخرى."
      )}`
    );
  }

  await supabase.auth.signOut();

  redirect("/login?password=updated");
}
