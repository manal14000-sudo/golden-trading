"use client";

import { useMemo, useRef, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

/*
  رفع صورة باركود السداد (QR البنك) من إعدادات الاشتراك.
  الصورة تُرفع من المتصفح إلى brand-assets/logos/، ثم يُحفظ رابطها
  في الإعدادات وتظهر للمتدربات في بطاقة «بيانات السداد».
*/

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export function PaymentQrUpload({
  initialUrl,
  saveAction,
}: {
  initialUrl: string;
  saveAction: (url: string) => Promise<void>;
}) {
  const supabase = useMemo(
    () =>
      createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      ),
    []
  );

  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(initialUrl);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function onFile(file: File | undefined) {
    if (!file || busy) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      setMessage("نوع الصورة غير مسموح. الصيغ المسموحة: PNG أو JPG أو WEBP.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setMessage("حجم الصورة يجب ألا يتجاوز 5 MB.");
      return;
    }

    setBusy(true);
    setMessage("جاري رفع الصورة...");

    try {
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      // نفس مجلد الشعار الذي تسمح به صلاحيات التخزين الحالية
      const path = `logos/payment-qr-${Date.now()}.${ext}`;

      const { error } = await supabase.storage
        .from("brand-assets")
        .upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
      if (error) throw new Error(error.message);

      const publicUrl = supabase.storage.from("brand-assets").getPublicUrl(path).data.publicUrl;
      await saveAction(publicUrl);

      setUrl(publicUrl);
      setMessage("✅ تم حفظ الباركود، ويظهر الآن للمتدربين في بيانات السداد.");
    } catch (error) {
      setMessage("تعذر رفع الصورة: " + (error instanceof Error ? error.message : String(error)));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await saveAction("");
      setUrl("");
      setMessage("تم حذف الباركود من بيانات السداد.");
    } catch (error) {
      setMessage("تعذر الحذف: " + (error instanceof Error ? error.message : String(error)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="payment-qr-box">
      <div className="payment-qr-title">صورة باركود البنك (QR) لبيانات السداد</div>

      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="باركود السداد" className="payment-qr-preview" />
      ) : (
        <div className="payment-qr-empty">لم تُرفع صورة باركود بعد.</div>
      )}

      <div className="payment-qr-actions">
        <button type="button" className="payment-qr-button" disabled={busy} onClick={() => inputRef.current?.click()}>
          {busy ? "⏳ جاري..." : url ? "🔄 تغيير الصورة" : "📷 رفع صورة الباركود"}
        </button>
        {url ? (
          <button type="button" className="payment-qr-remove" disabled={busy} onClick={remove}>
            حذف
          </button>
        ) : null}
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={(event) => onFile(event.target.files?.[0])}
        />
      </div>

      {message ? <div className="payment-qr-message">{message}</div> : null}
    </div>
  );
}
