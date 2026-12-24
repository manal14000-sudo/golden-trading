"use client";

import { useEffect } from "react";

// إذا فتحت المتدربة رابط تفعيل منتهي الصلاحية، يرجعها Supabase للمنصة
// ومعه الخطأ بعد علامة # في الرابط، والخادم ما يشوفه. هنا نقرأه في المتصفح
// ونحوّلها لرسالة واضحة مع نموذج إعادة الإرسال ورمز التفعيل.
export default function LinkErrorNotice() {
  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");

    if (!hash) return;

    const params = new URLSearchParams(hash);
    const code = params.get("error_code") || params.get("error");

    if (!code) return;

    const url = new URL(window.location.href);
    url.hash = "";
    url.searchParams.delete("signup");
    url.searchParams.set("unconfirmed", "1");
    url.searchParams.set("expired", "1");

    window.location.replace(url.toString());
  }, []);

  return null;
}
