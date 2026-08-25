"use client";

import { useMemo, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

type Props = {
  userId: string;
  name?: "logo_path";
  label?: string;
  initialPath?: string | null;
};

const MAX_FILE_SIZE = 8 * 1024 * 1024;

const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

function extensionFor(file: File) {
  const fromName = file.name
    .split(".")
    .pop()
    ?.toLowerCase();

  if (
    fromName === "png" ||
    fromName === "jpg" ||
    fromName === "jpeg" ||
    fromName === "webp"
  ) {
    return fromName;
  }

  if (file.type === "image/png") {
    return "png";
  }

  if (file.type === "image/webp") {
    return "webp";
  }

  return "jpg";
}

export function EliteCompanyLogoUpload({
  userId,
  name = "logo_path",
  label = "🖼️ شعار الشركة",
  initialPath = null,
}: Props) {
  const supabase = useMemo(
    () =>
      createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      ),
    []
  );

  const [path, setPath] =
    useState(initialPath || "");

  const [status, setStatus] =
    useState<
      | "idle"
      | "uploading"
      | "done"
      | "removing"
      | "error"
    >(
      initialPath
        ? "done"
        : "idle"
    );

  const [message, setMessage] =
    useState(
      initialPath
        ? "✅ يوجد شعار محفوظ لهذه الشركة."
        : ""
    );

  const busy =
    status === "uploading" ||
    status === "removing";

  const previewUrl =
    path
      ? supabase.storage
          .from("elite-company-logos")
          .getPublicUrl(path)
          .data.publicUrl
      : "";

  function validateFile(file: File) {
    if (!ALLOWED_TYPES.has(file.type)) {
      return "نوع الصورة غير مسموح. استخدمي PNG أو JPG أو WEBP.";
    }

    if (file.size > MAX_FILE_SIZE) {
      return "حجم الشعار أكبر من 8 MB.";
    }

    return null;
  }

  async function handleFile(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file =
      event.target.files?.[0];

    if (!file) return;

    const validationError =
      validateFile(file);

    if (validationError) {
      setStatus("error");
      setMessage(validationError);
      event.target.value = "";
      return;
    }

    setStatus("uploading");
    setMessage("جاري رفع شعار الشركة...");

    const extension =
      extensionFor(file);

    const randomPart =
      typeof crypto !== "undefined" &&
      "randomUUID" in crypto
        ? crypto.randomUUID()
        : Math.random()
            .toString(36)
            .slice(2);

    const newPath =
      `${userId}/logos/` +
      `${Date.now()}-${randomPart}.${extension}`;

    const {
      error,
    } = await supabase.storage
      .from("elite-company-logos")
      .upload(
        newPath,
        file,
        {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false,
        }
      );

    if (error) {
      console.error(
        "ELITE COMPANY LOGO UPLOAD ERROR:",
        error
      );

      setStatus("error");
      setMessage(
        "تعذر رفع شعار الشركة. حاولي مرة أخرى."
      );
      event.target.value = "";
      return;
    }

    // لو سبق رفع شعار جديد في نفس جلسة التعديل ولم يُحفظ بعد،
    // نحذف النسخة المؤقتة السابقة فقط. لا نحذف الشعار المحفوظ
    // في قاعدة البيانات إلا بعد نجاح حفظ التعديل على السيرفر.
    if (
      path &&
      path !== initialPath &&
      path !== newPath
    ) {
      await supabase.storage
        .from("elite-company-logos")
        .remove([path]);
    }

    setPath(newPath);
    setStatus("done");
    setMessage(
      "✅ تم رفع الشعار وهو جاهز للحفظ."
    );

    event.target.value = "";
  }

  async function handleRemove() {
    if (!path) return;

    setStatus("removing");
    setMessage("جاري إزالة الشعار...");

    // إذا كان الشعار الحالي نسخة جديدة غير محفوظة في قاعدة البيانات،
    // نحذفه فورًا من Storage. أما الشعار الأصلي المحفوظ فنترك حذفه
    // للسيرفر بعد الضغط على حفظ التعديل.
    if (
      path !== initialPath
    ) {
      const {
        error,
      } = await supabase.storage
        .from("elite-company-logos")
        .remove([path]);

      if (error) {
        console.error(
          "ELITE COMPANY TEMP LOGO REMOVE ERROR:",
          error
        );

        setStatus("error");
        setMessage(
          "تعذر إزالة الشعار. حاولي مرة أخرى."
        );
        return;
      }
    }

    setPath("");
    setStatus("idle");
    setMessage("");
  }

  return (
    <div className="elite-logo-upload">
      {previewUrl ? (
        <div className="elite-logo-preview">
          <img
            src={previewUrl}
            alt="معاينة شعار الشركة"
          />

          <button
            type="button"
            onClick={handleRemove}
            disabled={busy}
            className="elite-logo-remove"
            title="حذف الشعار"
            aria-label="حذف شعار الشركة"
          >
            ✕
          </button>
        </div>
      ) : null}

      <label
        className={`elite-logo-picker ${
          busy ? "disabled" : ""
        }`}
      >
        <span>🖼️</span>
        <span>
          {path
            ? "تغيير الشعار"
            : label}
        </span>

        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFile}
          disabled={busy}
        />
      </label>

      <input
        type="hidden"
        name={name}
        value={path}
        readOnly
      />

      <div
        className={`elite-logo-status ${status}`}
        aria-live="polite"
      >
        {message ||
          "PNG / JPG / WEBP — الحد الأقصى 8 MB"}
      </div>

      <style>{`
        .elite-logo-upload {
          width: 100%;
          box-sizing: border-box;
          margin-top: 6px;
        }

        .elite-logo-preview {
          position: relative;
          width: 82px;
          height: 82px;
          margin-bottom: 8px;
          border-radius: 15px;
          border: 1px solid rgba(244,211,94,.30);
          background: #fff;
          overflow: hidden;
        }

        .elite-logo-preview img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          display: block;
          padding: 7px;
          box-sizing: border-box;
        }

        .elite-logo-remove {
          position: absolute;
          top: 5px;
          left: 5px;
          width: 27px;
          height: 27px;
          border-radius: 50%;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: 1px solid rgba(255,90,90,.55);
          background: rgba(35,8,8,.88);
          color: #ff8a8a;
          font-weight: 950;
          cursor: pointer;
        }

        .elite-logo-remove:hover:not(:disabled) {
          background: #5b1515;
        }

        .elite-logo-picker {
          min-height: 43px;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          box-sizing: border-box;
          padding: 9px 12px;
          border-radius: 10px;
          border: 1px solid #4a3b20;
          background: #0d0f13;
          color: #dce9ff;
          cursor: pointer;
          font-size: 12px;
          font-weight: 900;
          transition:
            border-color .18s ease,
            background .18s ease,
            transform .12s ease;
        }

        .elite-logo-picker:hover:not(.disabled) {
          border-color: #d8aa19;
          background: #16140e;
          transform: translateY(-1px);
        }

        .elite-logo-picker.disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        .elite-logo-picker input {
          position: absolute;
          width: 1px;
          height: 1px;
          opacity: 0;
          pointer-events: none;
        }

        .elite-logo-status {
          min-height: 18px;
          margin-top: 6px;
          color: #858a94;
          font-size: 10px;
          line-height: 1.6;
        }

        .elite-logo-status.uploading,
        .elite-logo-status.removing {
          color: #f4d35e;
        }

        .elite-logo-status.done {
          color: #69e58c;
        }

        .elite-logo-status.error {
          color: #ff8a8a;
        }
      `}</style>
    </div>
  );
}
