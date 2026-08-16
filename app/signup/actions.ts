"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signup(formData: FormData) {
  const supabase = await createClient();

  const fullName = String(
    formData.get("full_name") ?? ""
  ).trim();

  const email = String(
    formData.get("email") ?? ""
  )
    .trim()
    .toLowerCase();

  const password = String(
    formData.get("password") ?? ""
  );

  const confirmPassword = String(
    formData.get("confirm_password") ?? ""
  );

  if (fullName.length < 2) {
    redirect(
      `/signup?error=${encodeURIComponent(
        "يرجى كتابة الاسم الكامل."
      )}`
    );
  }

  if (!email) {
    redirect(
      `/signup?error=${encodeURIComponent(
        "يرجى كتابة البريد الإلكتروني."
      )}`
    );
  }

  if (password.length < 8) {
    redirect(
      `/signup?error=${encodeURIComponent(
        "كلمة المرور يجب أن تكون 8 أحرف على الأقل."
      )}`
    );
  }

  if (password !== confirmPassword) {
    redirect(
      `/signup?error=${encodeURIComponent(
        "كلمتا المرور غير متطابقتين."
      )}`
    );
  }

  const requestHeaders = await headers();

  const origin =
    requestHeaders.get("origin") ||
    "https://golden-trading-xi.vercel.app";

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
      },

      // بعد تأكيد البريد يرجع المستخدم لصفحة الدخول
      emailRedirectTo: `${origin}/login?signup=confirmed`,
    },
  });

  if (error) {
    redirect(
      `/signup?error=${encodeURIComponent(
        "تعذر إرسال طلب العضوية. تأكد من البريد الإلكتروني وحاول مرة أخرى."
      )}`
    );
  }

  redirect("/signup?success=1");
}
