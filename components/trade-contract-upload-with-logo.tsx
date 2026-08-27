"use client";

import { ChangeEvent, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

type LogoPosition =
  | "center"
  | "top-right"
  | "top-left"
  | "bottom-right"
  | "bottom-left";

type TradeContractUploadWithLogoProps = {
  label?: string;
  inputName?: string;
  bucket?: string;
  folder?: string;
  initialPath?: string | null;
  logoSrc?: string;
};

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return "حدث خطأ غير متوقع.";
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>(
    (resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(
          new Error("تعذر تحميل الصورة.")
        );
      image.src = src;
    }
  );
}

async function mergeLogoOnImage(
  file: File,
  logoSrc: string,
  position: LogoPosition
) {
  const baseObjectUrl =
    URL.createObjectURL(file);

  try {
    const [baseImage, logoImage] =
      await Promise.all([
        loadImage(baseObjectUrl),
        loadImage(logoSrc),
      ]);

    const canvas =
      document.createElement("canvas");
    const width =
      baseImage.naturalWidth ||
      baseImage.width;
    const height =
      baseImage.naturalHeight ||
      baseImage.height;

    canvas.width = width;
    canvas.height = height;

    const context =
      canvas.getContext("2d");

    if (!context) {
      throw new Error(
        "تعذر تجهيز الصورة."
      );
    }

    context.drawImage(
      baseImage,
      0,
      0,
      width,
      height
    );

    const minSide = Math.min(
      width,
      height
    );

    const padding = Math.round(
      minSide * 0.04
    );

    const logoWidth =
      position === "center"
        ? Math.round(minSide * 0.30)
        : Math.round(minSide * 0.18);

    const logoRatio =
      logoWidth /
      (logoImage.naturalWidth ||
        logoImage.width);

    const logoHeight = Math.round(
      (logoImage.naturalHeight ||
        logoImage.height) * logoRatio
    );

    let x = padding;
    let y = padding;

    if (position === "center") {
      x = Math.round(
        (width - logoWidth) / 2
      );
      y = Math.round(
        (height - logoHeight) / 2
      );
    }

    if (position === "top-right") {
      x = width - logoWidth - padding;
      y = padding;
    }

    if (position === "top-left") {
      x = padding;
      y = padding;
    }

    if (position === "bottom-right") {
      x = width - logoWidth - padding;
      y = height - logoHeight - padding;
    }

    if (position === "bottom-left") {
      x = padding;
      y = height - logoHeight - padding;
    }

    context.save();

    context.globalAlpha =
      position === "center"
        ? 0.28
        : 0.92;

    context.shadowColor =
      "rgba(0,0,0,.25)";
    context.shadowBlur = 16;

    context.drawImage(
      logoImage,
      x,
      y,
      logoWidth,
      logoHeight
    );

    context.restore();

    const blob =
      await new Promise<Blob | null>(
        (resolve) => {
          canvas.toBlob(
            (result) =>
              resolve(result),
            "image/png",
            1
          );
        }
      );

    if (!blob) {
      throw new Error(
        "تعذر إنشاء الصورة النهائية."
      );
    }

    const fileName =
      file.name.replace(
        /\.[^/.]+$/,
        ""
      ) + "-logo.png";

    return new File([blob], fileName, {
      type: "image/png",
    });
  } finally {
    URL.revokeObjectURL(baseObjectUrl);
  }
}

export function TradeContractUploadWithLogo({
  label = "صورة عقد الأوبشن",
  inputName = "option_image_path",
  bucket = "trade-images",
  folder = "option-contracts",
  initialPath = null,
  logoSrc = "/golden-trading-logo.png",
}: TradeContractUploadWithLogoProps) {
  const [showLogo, setShowLogo] =
    useState(true);
  const [logoPosition, setLogoPosition] =
    useState<LogoPosition>("center");
  const [uploadedPath, setUploadedPath] =
    useState(initialPath || "");
  const [previewUrl, setPreviewUrl] =
    useState<string | null>(null);
  const [uploading, setUploading] =
    useState(false);
  const [message, setMessage] =
    useState<string>("");
  const [error, setError] =
    useState<string>("");

  async function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file =
      event.target.files?.[0];

    if (!file) return;

    setError("");
    setMessage("");
    setUploading(true);

    try {
      const finalFile = showLogo
        ? await mergeLogoOnImage(
            file,
            logoSrc,
            logoPosition
          )
        : file;

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }

      const localPreview =
        URL.createObjectURL(finalFile);
      setPreviewUrl(localPreview);

      const supabase =
        createBrowserClient(
          process.env
            .NEXT_PUBLIC_SUPABASE_URL!,
          process.env
            .NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
        );

      const extension =
        finalFile.name
          .split(".")
          .pop()
          ?.toLowerCase() || "png";

      const path = `${folder}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } =
        await supabase.storage
          .from(bucket)
          .upload(path, finalFile, {
            upsert: true,
            cacheControl: "3600",
          });

      if (uploadError) {
        throw new Error(
          uploadError.message
        );
      }

      setUploadedPath(path);
      setMessage(
        "تم رفع الصورة بنجاح."
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="trade-contract-logo-uploader">
      <input
        type="hidden"
        name={inputName}
        value={uploadedPath}
      />

      <input
        type="hidden"
        name="show_site_logo"
        value={String(showLogo)}
      />

      <input
        type="hidden"
        name="site_logo_position"
        value={logoPosition}
      />

      <div className="field-title">
        {label}
      </div>

      <div className="upload-options">
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={showLogo}
            onChange={(e) =>
              setShowLogo(
                e.target.checked
              )
            }
          />
          <span>
            إظهار لوقو الموقع على
            الصورة
          </span>
        </label>

        <label className="select-wrap">
          <span>مكان اللوقو</span>
          <select
            value={logoPosition}
            onChange={(e) =>
              setLogoPosition(
                e.target.value as LogoPosition
              )
            }
          >
            <option value="center">
              الوسط
            </option>
            <option value="top-right">
              أعلى اليمين
            </option>
            <option value="top-left">
              أعلى اليسار
            </option>
            <option value="bottom-right">
              أسفل اليمين
            </option>
            <option value="bottom-left">
              أسفل اليسار
            </option>
          </select>
        </label>
      </div>

      <label className="file-input-wrap">
        <span>
          {uploading
            ? "جارٍ تجهيز ورفع الصورة..."
            : "اختيار صورة العقد"}
        </span>

        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFileChange}
          disabled={uploading}
        />
      </label>

      {uploadedPath ? (
        <div className="saved-path">
          تم حفظ الصورة ✅
        </div>
      ) : null}

      {message ? (
        <div className="success-msg">
          {message}
        </div>
      ) : null}

      {error ? (
        <div className="error-msg">
          {error}
        </div>
      ) : null}

      {previewUrl ? (
        <div className="preview-box">
          <img
            src={previewUrl}
            alt="معاينة صورة العقد"
          />
        </div>
      ) : null}

      <style jsx>{`
        .trade-contract-logo-uploader {
          width: 100%;
          display: grid;
          gap: 12px;
          padding: 14px;
          border-radius: 14px;
          border: 1px solid rgba(244, 211, 94, 0.18);
          background: rgba(255, 255, 255, 0.02);
        }

        .field-title {
          color: #f4d35e;
          font-size: 14px;
          font-weight: 900;
        }

        .upload-options {
          display: grid;
          grid-template-columns: 1fr 220px;
          gap: 12px;
          align-items: end;
        }

        .checkbox-row {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #f6f7fb;
          font-size: 13px;
          font-weight: 700;
        }

        .checkbox-row input {
          accent-color: #f4d35e;
        }

        .select-wrap {
          display: grid;
          gap: 6px;
        }

        .select-wrap span {
          color: #c9ced8;
          font-size: 12px;
          font-weight: 800;
        }

        .select-wrap select {
          height: 42px;
          border-radius: 10px;
          border: 1px solid rgba(244, 211, 94, 0.2);
          background: #12151b;
          color: #ffffff;
          padding: 0 12px;
          outline: none;
        }

        .file-input-wrap {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 46px;
          padding: 0 14px;
          border-radius: 10px;
          border: 1px solid rgba(244, 211, 94, 0.28);
          background: rgba(244, 211, 94, 0.08);
          color: #f4d35e;
          font-size: 13px;
          font-weight: 900;
          cursor: pointer;
          position: relative;
          overflow: hidden;
          width: fit-content;
        }

        .file-input-wrap input {
          position: absolute;
          inset: 0;
          opacity: 0;
          cursor: pointer;
        }

        .saved-path,
        .success-msg {
          color: #7ef0a8;
          font-size: 12px;
          font-weight: 800;
        }

        .error-msg {
          color: #ff8d95;
          font-size: 12px;
          font-weight: 800;
        }

        .preview-box {
          width: 100%;
          max-width: 340px;
          border-radius: 14px;
          overflow: hidden;
          border: 1px solid rgba(244, 211, 94, 0.15);
          background: #0e1014;
        }

        .preview-box img {
          width: 100%;
          display: block;
          object-fit: cover;
        }

        @media (max-width: 760px) {
          .upload-options {
            grid-template-columns: 1fr;
          }

          .preview-box {
            max-width: 100%;
          }
        }
      `}</style>
    </div>
  );
}
