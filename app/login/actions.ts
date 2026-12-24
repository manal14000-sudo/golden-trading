"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export async function login(formData: FormData) {
  const s = await createClient();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  const { error } = await s.auth.signInWithPassword({ email, password });

  if (error) {
    // البريد لم يُفعَّل بعد: نعرض لها زر إعادة إرسال رسالة التفعيل
    if (error.code === "email_not_confirmed") {
      redirect("/login?unconfirmed=1");
    }

    redirect(`/login?error=${encodeURIComponent("بيانات الدخول غير صحيحة")}`);
  }

  redirect("/dashboard");
}

// إعادة إرسال رسالة تفعيل الحساب.
// نعرض نفس الرسالة دائمًا حتى لا نكشف هل البريد مسجّل أم لا.
export async function resendConfirmation(formData: FormData) {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();

  if (!email || !email.includes("@") || email.length > 254) {
    redirect(
      `/login?unconfirmed=1&error=${encodeURIComponent("اكتب بريدك الإلكتروني بشكل صحيح.")}`
    );
  }

  const s = await createClient();
  const requestHeaders = await headers();
  const origin =
    requestHeaders.get("origin") || "https://golden-trading-xi.vercel.app";

  const { error } = await s.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: `${origin}/login?signup=confirmed`,
    },
  });

  if (error && (error.status === 429 || error.code === "over_email_send_rate_limit")) {
    redirect(
      `/login?unconfirmed=1&error=${encodeURIComponent("تم إرسال رسالة قبل قليل. انتظر دقيقة ثم حاول مرة أخرى.")}`
    );
  }

  if (error) {
    console.error("RESEND CONFIRMATION ERROR:", error.message);
  }

  redirect("/login?resent=1");
}

// تفعيل الحساب برمز التفعيل المكتوب في الرسالة.
// يفيد إذا لم يعمل زر الرسالة، أو وصلت للبريد المهمل وتعطّلت روابطها،
// أو فُتحت الرسالة على جهاز آخر.
export async function verifySignupCode(formData: FormData) {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();

  // نقبل الأرقام العربية والمسافات ونحوّلها لأرقام إنجليزية
  const token = String(formData.get("code") ?? "")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/\D/g, "");

  if (!email || !email.includes("@") || email.length > 254) {
    redirect(
      `/login?unconfirmed=1&error=${encodeURIComponent("اكتب بريدك الإلكتروني المسجّل بشكل صحيح.")}`
    );
  }

  if (token.length < 6 || token.length > 10) {
    redirect(
      `/login?unconfirmed=1&error=${encodeURIComponent("اكتب رمز التفعيل كما هو في الرسالة.")}`
    );
  }

  const s = await createClient();

  let { error } = await s.auth.verifyOtp({ email, token, type: "email" });

  if (error) {
    const second = await s.auth.verifyOtp({ email, token, type: "signup" });
    error = second.error;
  }

  if (error) {
    console.error("VERIFY SIGNUP CODE ERROR:", error.message);
    redirect(
      `/login?unconfirmed=1&error=${encodeURIComponent("رمز التفعيل غير صحيح أو انتهت صلاحيته. اطلب رسالة جديدة واكتب الرمز الجديد.")}`
    );
  }

  redirect("/dashboard");
}
