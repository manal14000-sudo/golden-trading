"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requestPasswordReset(
  formData: FormData
) {
  const supabase = await createClient();

  const email = String(
    formData.get("email") ?? ""
  )
    .trim()
    .toLowerCase();

  if (!email) {
    redirect(
      `/forgot-password?error=${encodeURIComponent(
        "يرجى كتابة البريد الإلكتروني."
      )}`
    );
  }

  const requestHeaders = await headers();

  const origin =
    requestHeaders.get("origin") ||
    "https://golden-trading-xi.vercel.app";

  const redirectTo =
    `${origin}/auth/confirm?next=/reset-password`;

  const { error } =
    await supabase.auth.resetPasswordForEmail(
      email,
      {
        redirectTo,
      }
    );

  if (error) {
    console.error(
      "Password reset error:",
      error
    );

    redirect(
      `/forgot-password?error=${encodeURIComponent(
        "تعذر إرسال رابط الاستعادة. حاول مرة أخرى."
      )}`
    );
  }

  redirect("/forgot-password?success=1");
}
