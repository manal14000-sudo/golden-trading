"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_COUNTRY_CODES = [
  "+966", // السعودية
  "+965", // الكويت
  "+973", // البحرين
  "+971", // الإمارات
  "+974", // قطر
  "+968", // عمان
  "+962", // الأردن
  "+20",  // مصر
];

function normalizeLocalPhone(
  countryCode: string,
  input: string
): string | null {
  if (!ALLOWED_COUNTRY_CODES.includes(countryCode)) {
    return null;
  }

  let digits = input.replace(/\D/g, "");

  if (!digits) {
    return null;
  }

  /*
   * إذا كتبت المتدربة صفر البداية
   * مثل 055 أو 050 في السعودية،
   * نحذفه قبل إضافة مفتاح الدولة.
   */
  digits = digits.replace(/^0+/, "");

  const fullPhone = `${countryCode}${digits}`;

  /*
   * تحقق عام مناسب للدول المحددة لدينا.
   * التحقق النهائي أيضًا يتم داخل Supabase.
   */
  if (!/^\+\d{8,15}$/.test(fullPhone)) {
    return null;
  }

  return fullPhone;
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

  const countryCode = String(
    formData.get("country_code") ?? ""
  ).trim();

  const rawPhone = String(
    formData.get("phone") ?? ""
  ).trim();

  const normalizedPhone =
    normalizeLocalPhone(
      countryCode,
      rawPhone
    );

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

  if (
    !ALLOWED_COUNTRY_CODES.includes(
      countryCode
    )
  ) {
    signupError(
      "يرجى اختيار الدولة."
    );
  }

  if (!rawPhone) {
    signupError(
      "يرجى كتابة رقم الجوال."
    );
  }

  if (!normalizedPhone) {
    signupError(
      "رقم الجوال غير صحيح. يرجى التأكد من اختيار الدولة وكتابة رقم الجوال المحلي بشكل صحيح."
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

  /*
   * التحقق من أن رقم الجوال
   * لم يستخدم في حساب سابق.
   */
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
        country_code:
          countryCode,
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
