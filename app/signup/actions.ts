"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function normalizeSaudiPhone(
  input: string
): string | null {
  let digits = input.replace(/\D/g, "");

  if (digits.startsWith("00966")) {
    digits = digits.slice(2);
  }

  if (/^05\d{8}$/.test(digits)) {
    return `+966${digits.slice(1)}`;
  }

  if (/^5\d{8}$/.test(digits)) {
    return `+966${digits}`;
  }

  if (/^9665\d{8}$/.test(digits)) {
    return `+${digits}`;
  }

  return null;
}

function signupError(message: string): never {
  redirect(
    `/signup?error=${encodeURIComponent(message)}`
  );
}

export async function signup(
  formData: FormData
) {
  const supabase = await createClient();

  const fullName = String(
    formData.get("full_name") ?? ""
  ).trim();

  const rawPhone = String(
    formData.get("phone") ?? ""
  ).trim();

  const normalizedPhone =
    normalizeSaudiPhone(rawPhone);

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
    signupError(
      "يرجى كتابة الاسم الكامل."
    );
  }

  if (!rawPhone) {
    signupError(
      "يرجى كتابة رقم الجوال."
    );
  }

  if (!normalizedPhone) {
    signupError(
      "رقم الجوال غير صحيح. يرجى كتابة رقم جوال سعودي صحيح مثل 05XXXXXXXX."
    );
  }

  if (!email) {
    signupError(
      "يرجى كتابة البريد الإلكتروني."
    );
  }

  if (password.length < 8) {
    signupError(
      "كلمة المرور يجب أن تكون 8 أحرف على الأقل."
    );
  }

  if (password !== confirmPassword) {
    signupError(
      "كلمتا المرور غير متطابقتين."
    );
  }

  const {
    data: phoneRegistered,
    error: phoneCheckError,
  } = await supabase.rpc(
    "is_phone_registered",
    {
      p_phone: normalizedPhone,
    }
  );

  if (phoneCheckError) {
    signupError(
      "تعذر التحقق من رقم الجوال حاليًا. حاول مرة أخرى."
    );
  }

  if (phoneRegistered) {
    signupError(
      "رقم الجوال مسجل مسبقًا في المنصة. لا يمكن إنشاء حساب آخر بنفس رقم الجوال."
    );
  }

  const requestHeaders =
    await headers();

  const origin =
    requestHeaders.get("origin") ||
    "https://golden-trading-xi.vercel.app";

  const {
    data,
    error,
  } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        phone: normalizedPhone,
        phone_normalized:
          normalizedPhone,
      },

      emailRedirectTo:
        `${origin}/login?signup=confirmed`,
    },
  });

  if (error) {
    signupError(
      "تعذر إرسال طلب العضوية. تأكد من البيانات وحاول مرة أخرى."
    );
  }

  if (!data.user) {
    signupError(
      "تعذر إنشاء الحساب. حاول مرة أخرى."
    );
  }

  redirect("/signup?success=1");
}
