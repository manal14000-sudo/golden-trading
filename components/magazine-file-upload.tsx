"use client";

import { useMemo, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

type MagazineUploadKind = "cover" | "pdf";

type Props = {
  userId: string;
  kind: MagazineUploadKind;
  name: "cover_image_path" | "pdf_file_path";
  label: string;
  initialPath?: string | null;
};

const COVER_MAX_SIZE = 15 * 1024 * 1024;
const PDF_MAX_SIZE = 50 * 1024 * 1024;

const COVER_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

function extensionFor(file: File, kind: MagazineUploadKind) {
  const fromName = file.name.split(".").pop()?.toLowerCase();

  if (kind === "pdf") return "pdf";

  if (
    fromName === "png" ||
    fromName === "jpg" ||
    fromName === "jpeg" ||
    fromName === "webp"
  ) {
    return fromName;
  }

  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  return "jpg";
}

export function MagazineFileUpload({
  userId,
  kind,
  name,
  label,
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

  const [path, setPath] = useState(initialPath || "");

  const [status, setStatus] = useState<
    "idle" | "uploading" | "done" | "removing" | "error"
  >(initialPath ? "done" : "idle");

  const [message, setMessage] = useState(
    initialPath
      ? kind === "cover"
        ? "✅ يوجد غلاف محفوظ لهذا الإصدار."
        : "✅ يوجد ملف PDF محفوظ لهذا الإصدار."
      : ""
  );

  const maxSize = kind === "cover" ? COVER_MAX_SIZE : PDF_MAX_SIZE;

  const accept =
    kind === "cover"
      ? "image/png,image/jpeg,image/webp"
      : "application/pdf";

  const helper =
    kind === "cover"
      ? "PNG / JPG / WEBP — الحد الأقصى 15 MB"
      : "PDF — الحد الأقصى 50 MB";

  function validateFile(file: File) {
    if (kind === "cover") {
      if (!COVER_TYPES.has(file.type)) {
        return "نوع الغلاف غير مسموح. الصيغ المسموحة: PNG أو JPG أو WEBP.";
      }
    } else if (file.type !== "application/pdf") {
      return "الملف يجب أن يكون بصيغة PDF.";
    }

    if (file.size > maxSize) {
      return kind === "cover"
        ? "حجم الغلاف أكبر من 15 MB."
        : "حجم ملف PDF أكبر من 50 MB.";
    }

    return null;
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setMessage("");

    const validationError = validateFile(file);

    if (validationError) {
      setStatus("error");
      setMessage(validationError);
      event.target.value = "";
      return;
    }

    setStatus("uploading");
    setMessage(
      kind === "cover"
        ? "جاري رفع غلاف المجلة..."
        : "جاري رفع ملف PDF..."
    );

    const extension = extensionFor(file, kind);

    const randomPart =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : Math.random().toString(36).slice(2);

    const folder = kind === "cover" ? "covers" : "pdf";

    const newPath =
      `${userId}/${folder}/${Date.now()}-${randomPart}.${extension}`;

    const { error } = await supabase.storage
      .from("magazine-files")
      .upload(newPath, file, {
        cacheControl: "3600",
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      console.error("MAGAZINE UPLOAD ERROR:", error);
      setStatus("error");
      setMessage(
        kind === "cover"
          ? "تعذر رفع غلاف المجلة. حاولي مرة أخرى."
          : "تعذر رفع ملف PDF. حاولي مرة أخرى."
      );
      event.target.value = "";
      return;
    }

    if (path && path !== newPath) {
      await supabase.storage.from("magazine-files").remove([path]);
    }

    setPath(newPath);
    setStatus("done");
    setMessage(
      kind === "cover"
        ? "✅ تم رفع غلاف المجلة وهو جاهز للحفظ."
        : "✅ تم رفع ملف PDF وهو جاهز للحفظ."
    );

    event.target.value = "";
  }

  async function handleRemove() {
    if (!path) return;

    setStatus("removing");
    setMessage(
      kind === "cover"
        ? "جاري إزالة الغلاف..."
        : "جاري إزالة ملف PDF..."
    );

    const { error } = await supabase.storage
      .from("magazine-files")
      .remove([path]);

    if (error) {
      console.error("MAGAZINE REMOVE ERROR:", error);
      setStatus("error");
      setMessage(
        kind === "cover"
          ? "تعذر إزالة الغلاف. حاولي مرة أخرى."
          : "تعذر إزالة ملف PDF. حاولي مرة أخرى."
      );
      return;
    }

    setPath("");
    setStatus("idle");
    setMessage("");
  }

  const busy = status === "uploading" || status === "removing";

  return (
    <div className="magazine-upload">
      <div className="magazine-upload-heading">
        <span>{label}</span>

        {path ? (
          <button
            type="button"
            className="magazine-upload-remove"
            onClick={handleRemove}
            disabled={busy}
            aria-label={
              kind === "cover"
                ? "إزالة غلاف المجلة"
                : "إزالة ملف PDF"
            }
            title={
              kind === "cover"
                ? "إزالة الغلاف"
                : "إزالة ملف PDF"
            }
          >
            ✕
          </button>
        ) : null}
      </div>

      <label
        className={`magazine-upload-picker ${busy ? "disabled" : ""}`}
      >
        <span className="magazine-upload-icon">
          {kind === "cover" ? "🖼️" : "📄"}
        </span>

        <span className="magazine-upload-picker-text">
          {path
            ? kind === "cover"
              ? "تغيير الغلاف"
              : "تغيير ملف PDF"
            : kind === "cover"
              ? "اختيار غلاف المجلة"
              : "اختيار ملف PDF"}
        </span>

        <input
          type="file"
          accept={accept}
          onChange={handleFile}
          disabled={busy}
          className="magazine-upload-input"
        />
      </label>

      <input type="hidden" name={name} value={path} readOnly />

      <div
        className={`magazine-upload-status ${status}`}
        aria-live="polite"
      >
        {message || helper}
      </div>

      <style>{`
        .magazine-upload {
          width: 100%;
          box-sizing: border-box;
        }

        .magazine-upload-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 8px;
          color: #f0f0f0;
          font-size: 13px;
          font-weight: 900;
        }

        .magazine-upload-picker {
          min-height: 50px;
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          box-sizing: border-box;
          padding: 11px 13px;
          border-radius: 11px;
          border: 1px solid #4a3b20;
          background:
            linear-gradient(
              135deg,
              rgba(19,28,43,.96),
              rgba(13,15,19,.96)
            );
          color: #dbe9ff;
          cursor: pointer;
          transition:
            border-color .18s ease,
            background .18s ease,
            box-shadow .18s ease,
            transform .12s ease;
        }

        .magazine-upload-picker:hover:not(.disabled) {
          border-color: #5b9dff;
          background:
            linear-gradient(
              135deg,
              rgba(27,42,65,.98),
              rgba(16,20,27,.98)
            );
          box-shadow:
            0 0 17px rgba(91,157,255,.13);
          transform: translateY(-1px);
        }

        .magazine-upload-picker:active:not(.disabled) {
          transform: scale(.99);
        }

        .magazine-upload-picker.disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        .magazine-upload-icon {
          font-size: 20px;
          flex: 0 0 auto;
        }

        .magazine-upload-picker-text {
          font-size: 13px;
          font-weight: 900;
        }

        .magazine-upload-input {
          position: absolute;
          width: 1px;
          height: 1px;
          opacity: 0;
          pointer-events: none;
        }

        .magazine-upload-remove {
          width: 30px;
          height: 30px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 30px;
          border-radius: 50%;
          border: 1px solid rgba(255,107,107,.55);
          background: rgba(255,107,107,.08);
          color: #ff8a8a;
          cursor: pointer;
          font-weight: 900;
          transition:
            transform .12s ease,
            background .18s ease,
            border-color .18s ease;
        }

        .magazine-upload-remove:hover:not(:disabled) {
          background: rgba(255,107,107,.17);
          border-color: #ff8a8a;
          transform: scale(1.05);
        }

        .magazine-upload-remove:active:not(:disabled) {
          transform: scale(.94);
        }

        .magazine-upload-remove:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .magazine-upload-status {
          min-height: 21px;
          margin-top: 7px;
          color: #9da1aa;
          font-size: 12px;
          line-height: 1.65;
        }

        .magazine-upload-status.uploading,
        .magazine-upload-status.removing {
          color: #f4d35e;
        }

        .magazine-upload-status.done {
          color: #69e58c;
        }

        .magazine-upload-status.error {
          color: #ff8a8a;
        }

        @media (max-width: 600px) {
          .magazine-upload-picker {
            min-height: 48px;
          }

          .magazine-upload-picker-text {
            font-size: 12px;
          }
        }
      `}</style>
    </div>
  );
}
