
"use client";

import { useMemo, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

type Props = {
  userId: string;
  name?: "image_path";
  label?: string;
  initialPath?: string | null;
};

const MAX_FILE_SIZE =
  15 * 1024 * 1024;

const ALLOWED_TYPES =
  new Set([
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

export function TradingLightImageUpload({
  userId,
  name = "image_path",
  label = "🖼️ صورة الإضاءة",
  initialPath = null,
}: Props) {
  const supabase = useMemo(
    () =>
      createBrowserClient(
        process.env
          .NEXT_PUBLIC_SUPABASE_URL!,
        process.env
          .NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      ),
    []
  );

  const [path, setPath] =
    useState(
      initialPath || ""
    );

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
        ? "✅ توجد صورة محفوظة لهذه الإضاءة."
        : ""
    );

  function validateFile(
    file: File
  ) {
    if (
      !ALLOWED_TYPES.has(
        file.type
      )
    ) {
      return "نوع الصورة غير مسموح. الصيغ المسموحة: PNG أو JPG أو WEBP.";
    }

    if (
      file.size >
      MAX_FILE_SIZE
    ) {
      return "حجم الصورة أكبر من 15 MB.";
    }

    return null;
  }

  async function handleFile(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file =
      event.target.files?.[0];

    if (!file) return;

    setMessage("");

    const validationError =
      validateFile(file);

    if (validationError) {
      setStatus("error");
      setMessage(
        validationError
      );
      event.target.value = "";
      return;
    }

    setStatus("uploading");
    setMessage(
      "جاري رفع صورة الإضاءة..."
    );

    const extension =
      extensionFor(file);

    const randomPart =
      typeof crypto !==
        "undefined" &&
      "randomUUID" in crypto
        ? crypto.randomUUID()
        : Math.random()
            .toString(36)
            .slice(2);

    const newPath =
      `${userId}/images/` +
      `${Date.now()}-${randomPart}.${extension}`;

    const {
      error,
    } = await supabase.storage
      .from("trading-lights")
      .upload(
        newPath,
        file,
        {
          cacheControl:
            "3600",
          contentType:
            file.type,
          upsert: false,
        }
      );

    if (error) {
      console.error(
        "TRADING LIGHT IMAGE UPLOAD ERROR:",
        error
      );

      setStatus("error");
      setMessage(
        "تعذر رفع صورة الإضاءة. حاولي مرة أخرى."
      );
      event.target.value = "";
      return;
    }

    if (
      path &&
      path !== newPath
    ) {
      await supabase.storage
        .from("trading-lights")
        .remove([path]);
    }

    setPath(newPath);
    setStatus("done");
    setMessage(
      "✅ تم رفع صورة الإضاءة وهي جاهزة للحفظ."
    );

    event.target.value = "";
  }

  async function handleRemove() {
    if (!path) return;

    setStatus("removing");
    setMessage(
      "جاري إزالة صورة الإضاءة..."
    );

    const {
      error,
    } = await supabase.storage
      .from("trading-lights")
      .remove([path]);

    if (error) {
      console.error(
        "TRADING LIGHT IMAGE REMOVE ERROR:",
        error
      );

      setStatus("error");
      setMessage(
        "تعذر إزالة صورة الإضاءة. حاولي مرة أخرى."
      );
      return;
    }

    setPath("");
    setStatus("idle");
    setMessage("");
  }

  const busy =
    status === "uploading" ||
    status === "removing";

  return (
    <div className="trading-light-upload">
      <div className="trading-light-upload-heading">
        <span>
          {label}
        </span>

        {path ? (
          <button
            type="button"
            className="trading-light-upload-remove"
            onClick={
              handleRemove
            }
            disabled={busy}
            aria-label="إزالة صورة الإضاءة"
            title="إزالة الصورة"
          >
            ✕
          </button>
        ) : null}
      </div>

      <label
        className={`trading-light-upload-picker ${
          busy
            ? "disabled"
            : ""
        }`}
      >
        <span className="trading-light-upload-icon">
          🖼️
        </span>

        <span className="trading-light-upload-picker-text">
          {path
            ? "تغيير صورة الإضاءة"
            : "اختيار صورة الإضاءة"}
        </span>

        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={
            handleFile
          }
          disabled={busy}
          className="trading-light-upload-input"
        />
      </label>

      <input
        type="hidden"
        name={name}
        value={path}
        readOnly
      />

      <div
        className={`trading-light-upload-status ${status}`}
        aria-live="polite"
      >
        {message ||
          "PNG / JPG / WEBP — الحد الأقصى 15 MB"}
      </div>

      <style>{`
        .trading-light-upload {
          width: 100%;
          box-sizing: border-box;
        }

        .trading-light-upload-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 8px;
          color: #f0f0f0;
          font-size: 13px;
          font-weight: 900;
        }

        .trading-light-upload-picker {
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

        .trading-light-upload-picker:hover:not(.disabled) {
          border-color: #5b9dff;
          background:
            linear-gradient(
              135deg,
              rgba(27,42,65,.98),
              rgba(16,20,27,.98)
            );
          box-shadow:
            0 0 17px
            rgba(91,157,255,.13);
          transform:
            translateY(-1px);
        }

        .trading-light-upload-picker:active:not(.disabled) {
          transform:
            scale(.99);
        }

        .trading-light-upload-picker.disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        .trading-light-upload-icon {
          font-size: 20px;
          flex: 0 0 auto;
        }

        .trading-light-upload-picker-text {
          font-size: 13px;
          font-weight: 900;
        }

        .trading-light-upload-input {
          position: absolute;
          width: 1px;
          height: 1px;
          opacity: 0;
          pointer-events: none;
        }

        .trading-light-upload-remove {
          width: 30px;
          height: 30px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 30px;
          border-radius: 50%;
          border:
            1px solid
            rgba(255,107,107,.55);
          background:
            rgba(255,107,107,.08);
          color: #ff8a8a;
          cursor: pointer;
          font-weight: 900;
          transition:
            transform .12s ease,
            background .18s ease,
            border-color .18s ease;
        }

        .trading-light-upload-remove:hover:not(:disabled) {
          background:
            rgba(255,107,107,.17);
          border-color: #ff8a8a;
          transform:
            scale(1.05);
        }

        .trading-light-upload-remove:active:not(:disabled) {
          transform:
            scale(.94);
        }

        .trading-light-upload-remove:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .trading-light-upload-status {
          min-height: 21px;
          margin-top: 7px;
          color: #9da1aa;
          font-size: 12px;
          line-height: 1.65;
        }

        .trading-light-upload-status.uploading,
        .trading-light-upload-status.removing {
          color: #f4d35e;
        }

        .trading-light-upload-status.done {
          color: #69e58c;
        }

        .trading-light-upload-status.error {
          color: #ff8a8a;
        }

        @media (max-width: 600px) {
          .trading-light-upload-picker {
            min-height: 48px;
          }

          .trading-light-upload-picker-text {
            font-size: 12px;
          }
        }
      `}</style>
    </div>
  );
}
