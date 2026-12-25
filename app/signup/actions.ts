"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { autoApproveNewMember } from "@/lib/membership/auto-approve";
import { notifyAdmin } from "@/lib/admin-notify";

const ALLOWED_COUNTRY_CODES = [
  "+966", // السعودية
  "+965", // الكويت
  "+973", // البحرين
  "+971", // الإمارات
  "+974", // قطر
  "+968", // عمان
  "+962", // الأردن
  "+20",  // مصر
] as const;

function normalizeLocalPhone(
  countryCode: string,
  input: string
): string | null {
  if (
    !ALLOWED_COUNTRY_CODES.includes(
      countryCode as (typeof ALLOWED_COUNTRY_CODES)[number]
    )
  ) {
    return null;
  }

  let digits = input.replace(/\D/g, "");

  if (!digits) {
    return null;
  }

  /*
   * إذا كتبت المتدربة الرقم بصيغة دولية 00
   * نحذف 00 من البداية.
   */
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  /*
   * نحذف مفتاح الدولة إذا كتبته المتدربة
   * داخل خانة الرقم بالخطأ.
   *
   * مثال:
   * الدولة +973
   * والرقم المكتوب 9733XXXXXXX
   */
  const dialDigits = countryCode.replace("+", "");

  if (digits.startsWith(dialDigits)) {
    digits = digits.slice(dialDigits.length);
  }

  /*
   * حذف صفر واحد فقط من بداية الرقم المحلي.
   * مثال السعودية:
   * 05XXXXXXXX -> 5XXXXXXXX
   */
  if (digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  /*
   * تحقق حسب الدولة
   */
  switch (countryCode) {
    // السعودية
    case "+966":
      if (!/^5\d{8}$/.test(digits)) {
        return null;
      }
      break;

    // الكويت
    case "+965":
      if (!/^\d{8}$/.test(digits)) {
        return null;
      }
      break;

    // البحرين
    case "+973":
      if (!/^\d{8}$/.test(digits)) {
        return null;
      }
      break;

    // الإمارات
    case "+971":
      if (!/^5\d{8}$/.test(digits)) {
        return null;
      }
      break;

    // قطر
    case "+974":
      if (!/^\d{8}$/.test(digits)) {
        return null;
      }
      break;

    // عمان
    case "+968":
      if (!/^\d{8}$/.test(digits)) {
        return null;
      }
      break;

    // الأردن
    case "+962":
      if (!/^7\d{8}$/.test(digits)) {
        return null;
      }
      break;

    // مصر
    case "+20":
      if (!/^1\d{9}$/.test(digits)) {
        return null;
      }
      break;

    default:
      return null;
  }

  return `${countryCode}${digits}`;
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
      countryCode as (typeof ALLOWED_COUNTRY_CODES)[number]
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
      "رقم الجوال غير صحيح للدولة المختارة. يرجى التأكد من الرقم والمحاولة مرة أخرى."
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
   * غير مستخدم في حساب سابق.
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

  // فترة القبول التلقائي (التسجيل التجريبي): تُقبل العضوية فورًا
  const autoApproved =
    await autoApproveNewMember(
      data.user.id
    );

  // تنبيه المدربة بطلب العضوية الجديد (إذا كان البريد مسجلًا من قبل لا يُرسل تنبيه)
  if ((data.user.identities?.length ?? 1) > 0) {
    await notifyAdmin({
      kind: "new_signup",
      title: autoApproved
        ? "🆕 عضو جديد (قُبل تلقائيًا)"
        : "🆕 طلب عضوية جديد بانتظار القبول",
      body: `${fullName}\nالجوال: ${normalizedPhone}`,
      link: "/admin/members",
      userId: data.user.id,
    });
  }

  redirect(
    autoApproved
      ? "/signup?success=1&approved=1"
      : "/signup?success=1"
  );
}
