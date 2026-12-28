"use client";

import { useState } from "react";

// تصغير صورة الإيصال في المتصفح قبل الرفع (صور الجوال كبيرة)
async function shrinkImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 1.2 * 1024 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}
import { useFormStatus } from "react-dom";

// نموذج «تم السداد»: إرفاق صورة الإيصال ثم الإرسال، فيصل للمدربة تنبيه سداد مميز.
function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="rcp-submit" disabled={pending}>
      {pending ? "⏳ جارٍ رفع الإيصال..." : "✅ تم السداد — إرسال الإيصال"}
    </button>
  );
}

export function ReceiptUploadForm({
  action,
  hidden,
}: {
  action: (formData: FormData) => void | Promise<void>;
  hidden?: Record<string, string>;
}) {
  const [name, setName] = useState("");

  return (
    <form action={action} className="rcp-form">
      {Object.entries(hidden || {}).map(([key, value]) => (
        <input key={key} type="hidden" name={key} value={value} />
      ))}
      <label className="rcp-pick">
        <input
          type="file"
          name="receipt"
          accept="image/*,application/pdf"
          required
          onChange={async (event) => {
            const input = event.currentTarget;
            const picked = input.files?.[0];
            setName(picked?.name || "");
            if (!picked) return;
            const small = await shrinkImage(picked);
            if (small !== picked) {
              const dt = new DataTransfer();
              dt.items.add(small);
              input.files = dt.files;
            }
          }}
        />
        <span>📎 {name ? name : "إرفاق صورة إيصال التحويل"}</span>
      </label>
      <Submit />
      <style>{`
        .rcp-form { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
        .rcp-pick { position: relative; display: inline-flex; align-items: center; min-height: 42px; padding: 8px 14px; border-radius: 12px;
          border: 1px dashed rgba(244,211,94,.7); background: rgba(216,170,25,.08); color: #f4e7bd; font-weight: 800; cursor: pointer; max-width: 100%; }
        .rcp-pick span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 260px; }
        .rcp-pick input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
        .rcp-submit { min-height: 42px; padding: 8px 16px; border-radius: 12px; border: 0; cursor: pointer; font-family: inherit;
          background: linear-gradient(135deg, #f4d35e, #d8aa19); color: #111; font-weight: 1000; }
        .rcp-submit:disabled { opacity: .7; cursor: wait; }
      `}</style>
    </form>
  );
}
