"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";
import { createBrowserClient } from "@supabase/ssr";

type Props = {
  userId: string;
  initialPath?: string | null;
  label?: string;
  fieldName?: string;
  folder?: string;
  itemName?: string;
};

const MAX_FILE_SIZE = 15 * 1024 * 1024;

const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const SITE_LOGO_SRC = "/tiger-logo.png";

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

  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";

  return "jpg";
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>(
    (resolve, reject) => {
      const image = new Image();

      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(
          new Error(
            "تعذر تحميل صورة الشعار."
          )
        );

      image.src = src;
    }
  );
}

async function addLogoToImage(file: File) {
  const imageUrl =
    URL.createObjectURL(file);

  try {
    const [baseImage, logoImage] =
      await Promise.all([
        loadImage(imageUrl),
        loadImage(SITE_LOGO_SRC),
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
        "تعذر تجهيز صورة العقد."
      );
    }

    context.drawImage(
      baseImage,
      0,
      0,
      width,
      height
    );

    const logoNaturalWidth =
      logoImage.naturalWidth ||
      logoImage.width;

    const logoNaturalHeight =
      logoImage.naturalHeight ||
      logoImage.height;

    const maxLogoWidth =
      Math.min(
        width * 0.30,
        360
      );

    const maxLogoHeight =
      height * 0.34;

    const scale = Math.min(
      maxLogoWidth / logoNaturalWidth,
      maxLogoHeight / logoNaturalHeight
    );

    const logoWidth =
      Math.max(
        90,
        logoNaturalWidth * scale
      );

    const logoHeight =
      Math.max(
        90,
        logoNaturalHeight * scale
      );

    const x =
      (width - logoWidth) / 2;

    const y =
      (height - logoHeight) / 2;

    context.save();

    /*
      شعار الموقع الحالي يحتوي خلفية سوداء.
      وضع "screen" يجعل الأسود غير ظاهر على الصورة
      ويُبقي الأجزاء الذهبية من الشعار بدون مربع خلفه.
    */
    context.globalCompositeOperation =
      "screen";
    context.globalAlpha = 0.58;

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
            resolve,
            "image/png",
            0.95
          );
        }
      );

    if (!blob) {
      throw new Error(
        "تعذر إنشاء صورة العقد بالشعار."
      );
    }

    const baseName =
      file.name.replace(
        /\.[^/.]+$/,
        ""
      ) || "contract";

    return new File(
      [blob],
      `${baseName}-with-logo.png`,
      {
        type: "image/png",
      }
    );
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export function TradeChartUpload({
  userId,
  initialPath = null,
  label = "📊 صورة الشارت",
  fieldName = "chart_image_path",
  folder = "charts",
  itemName = "صورة الشارت",
}: Props) {
  const supabase = useMemo(
    () =>
      createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      ),
    []
  );

  const isContractImage =
    fieldName ===
      "contract_image_path" ||
    folder === "contracts" ||
    itemName.includes("العقد");

  const [path, setPath] = useState(
    initialPath || ""
  );

  const [status, setStatus] = useState<
    "idle" | "uploading" | "done" | "error"
  >(initialPath ? "done" : "idle");

  const [message, setMessage] = useState(
    initialPath
      ? `توجد ${itemName} محفوظة لهذه الصفقة.`
      : ""
  );

  const [addSiteLogo, setAddSiteLogo] =
    useState(isContractImage);

  const [previewUrl, setPreviewUrl] =
    useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  async function handleFile(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setMessage("");

    if (!ALLOWED_TYPES.has(file.type)) {
      setStatus("error");
      setMessage(
        "نوع الملف غير مسموح. استخدمي PNG أو JPG أو WEBP."
      );
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setStatus("error");
      setMessage(
        "حجم الصورة أكبر من 15 MB."
      );
      event.target.value = "";
      return;
    }

    setStatus("uploading");

    setMessage(
      isContractImage && addSiteLogo
        ? "⏳ جاري إضافة شعار الموقع ورفع صورة العقد..."
        : `⏳ جاري رفع ${itemName}...`
    );

    try {
      const fileToUpload =
        isContractImage && addSiteLogo
          ? await addLogoToImage(file)
          : file;

      const extension =
        extensionFor(fileToUpload);

      const randomPart =
        typeof crypto !== "undefined" &&
        "randomUUID" in crypto
          ? crypto.randomUUID()
          : Math.random()
              .toString(36)
              .slice(2);

      const safeFolder =
        folder
          .trim()
          .replace(/^\/+|\/+$/g, "") ||
        "uploads";

      const newPath =
        `${userId}/${safeFolder}/${Date.now()}-${randomPart}.${extension}`;

      const { error } =
        await supabase.storage
          .from("trade-charts")
          .upload(
            newPath,
            fileToUpload,
            {
              cacheControl: "3600",
              contentType:
                fileToUpload.type,
              upsert: false,
            }
          );

      if (error) {
        console.error(
          "TRADE IMAGE UPLOAD ERROR:",
          error
        );

        setStatus("error");
        setMessage(
          `تعذر رفع ${itemName}. حاولي مرة أخرى.`
        );
        event.target.value = "";
        return;
      }

      if (previewUrl) {
        URL.revokeObjectURL(
          previewUrl
        );
      }

      const nextPreviewUrl =
        URL.createObjectURL(
          fileToUpload
        );

      setPreviewUrl(
        nextPreviewUrl
      );

      setPath(newPath);
      setStatus("done");

      setMessage(
        isContractImage && addSiteLogo
          ? "✅ تم رفع صورة العقد مع شعار الموقع، وهي جاهزة للحفظ مع الصفقة."
          : `✅ تم رفع ${itemName} وهي جاهزة للحفظ مع الصفقة.`
      );
    } catch (error) {
      console.error(
        "TRADE IMAGE PROCESS ERROR:",
        error
      );

      setStatus("error");

      setMessage(
        error instanceof Error
          ? error.message
          : `تعذر تجهيز ${itemName}. حاولي مرة أخرى.`
      );

      event.target.value = "";
    }
  }

  function clearCurrentImage() {
    if (
      status === "uploading"
    ) {
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(
        previewUrl
      );
    }

    setPreviewUrl(null);
    setPath("");
    setStatus("idle");
    setMessage(
      `تمت إزالة ${itemName} من النموذج.`
    );
  }

  return (
    <div className="trade-chart-upload">
      <label className="trade-chart-label">
        {label}

        {isContractImage ? (
          <div className="trade-logo-option">
            <label className="trade-logo-toggle">
              <input
                type="checkbox"
                checked={addSiteLogo}
                onChange={(event) =>
                  setAddSiteLogo(
                    event.target.checked
                  )
                }
                disabled={
                  status ===
                  "uploading"
                }
              />

              <span className="trade-logo-switch">
                <span />
              </span>

              <span className="trade-logo-text">
                🐯 إضافة شعار الموقع
                على صورة العقد
              </span>
            </label>

            <small>
              يظهر الشعار في منتصف
              الصورة. ألغِ التحديد إذا
              أردتِ رفع الصورة بدون
              الشعار.
            </small>
          </div>
        ) : null}

        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFile}
          disabled={
            status === "uploading"
          }
          className="trade-chart-file"
        />
      </label>

      <input
        type="hidden"
        name={fieldName}
        value={path}
        readOnly
      />

      <div
        className={`trade-chart-status ${status}`}
        aria-live="polite"
      >
        {message ||
          "PNG / JPG / WEBP — الحد الأقصى 15 MB"}
      </div>

      {previewUrl ? (
        <div className="trade-image-preview">
          <img
            src={previewUrl}
            alt={`معاينة ${itemName}`}
          />

          <button
            type="button"
            className="trade-image-remove"
            onClick={
              clearCurrentImage
            }
            disabled={
              status ===
              "uploading"
            }
            title={`إزالة ${itemName}`}
            aria-label={`إزالة ${itemName}`}
          >
            ✕
          </button>
        </div>
      ) : null}

      {!previewUrl &&
      path &&
      initialPath ? (
        <button
          type="button"
          className="trade-remove-existing"
          onClick={
            clearCurrentImage
          }
          disabled={
            status ===
            "uploading"
          }
        >
          ❌ إزالة الصورة الحالية
          من هذه الصفقة
        </button>
      ) : null}

      <style>{`
        .trade-chart-upload {
          width: 100%;
          box-sizing: border-box;
        }

        .trade-chart-label {
          display: grid;
          gap: 8px;
          color: #f0f0f0;
          font-size: 14px;
          font-weight: 800;
        }

        .trade-logo-option {
          display: grid;
          gap: 7px;
          padding: 10px 11px;
          border-radius: 10px;
          border: 1px solid rgba(244,211,94,.22);
          background: rgba(216,170,25,.055);
        }

        .trade-logo-option small {
          color: #aeb3bc;
          font-size: 10px;
          font-weight: 700;
          line-height: 1.6;
        }

        .trade-logo-toggle {
          display: flex;
          align-items: center;
          gap: 9px;
          cursor: pointer;
          user-select: none;
        }

        .trade-logo-toggle input {
          position: absolute;
          opacity: 0;
          pointer-events: none;
        }

        .trade-logo-switch {
          position: relative;
          width: 40px;
          height: 22px;
          flex: 0 0 auto;
          border-radius: 999px;
          border: 1px solid #4b4f57;
          background: #24272d;
          transition:
            background .18s ease,
            border-color .18s ease,
            box-shadow .18s ease;
        }

        .trade-logo-switch span {
          position: absolute;
          top: 3px;
          right: 3px;
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: #a8adb6;
          transition:
            transform .18s ease,
            background .18s ease;
        }

        .trade-logo-toggle
        input:checked +
        .trade-logo-switch {
          background: rgba(216,170,25,.26);
          border-color: #d8aa19;
          box-shadow:
            0 0 12px
            rgba(216,170,25,.12);
        }

        .trade-logo-toggle
        input:checked +
        .trade-logo-switch span {
          transform:
            translateX(-18px);
          background: #f4d35e;
        }

        .trade-logo-text {
          color: #f4d35e;
          font-size: 12px;
          font-weight: 1000;
          line-height: 1.5;
        }

        .trade-chart-file {
          width: 100%;
          box-sizing: border-box;
          padding: 10px;
          border-radius: 9px;
          border: 1px solid #4a3b20;
          background: #0d0f13;
          color: #fff;
          cursor: pointer;
          transition:
            border-color .18s ease,
            background .18s ease,
            box-shadow .18s ease,
            transform .12s ease;
        }

        .trade-chart-file:hover:not(:disabled) {
          border-color: #d8aa19;
          background: #11141a;
          box-shadow:
            0 0 14px
            rgba(216,170,25,.10);
        }

        .trade-chart-file:active:not(:disabled) {
          transform: scale(.99);
        }

        .trade-chart-file:disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        .trade-chart-status {
          min-height: 20px;
          margin-top: 7px;
          color: #9da1aa;
          font-size: 12px;
          line-height: 1.6;
        }

        .trade-chart-status.uploading {
          color: #f4d35e;
        }

        .trade-chart-status.done {
          color: #69e58c;
        }

        .trade-chart-status.error {
          color: #ff8a8a;
        }

        .trade-image-preview {
          position: relative;
          width: 100%;
          margin-top: 9px;
          overflow: hidden;
          border-radius: 11px;
          border: 1px solid rgba(244,211,94,.28);
          background: #090b0f;
        }

        .trade-image-preview img {
          display: block;
          width: 100%;
          max-height: 220px;
          object-fit: contain;
          background: #090b0f;
        }

        .trade-image-remove {
          position: absolute;
          top: 8px;
          left: 8px;
          width: 32px;
          height: 32px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 0;
          border-radius: 999px;
          border: 1px solid rgba(255,120,120,.48);
          background: rgba(60,12,16,.90);
          color: #ff9ca3;
          font-size: 15px;
          font-weight: 1000;
          cursor: pointer;
          transition:
            transform .12s ease,
            filter .18s ease;
        }

        .trade-image-remove:hover:not(:disabled) {
          transform: scale(1.06);
          filter: brightness(1.12);
        }

        .trade-remove-existing {
          margin-top: 8px;
          min-height: 36px;
          padding: 7px 10px;
          border-radius: 9px;
          border: 1px solid rgba(255,120,120,.30);
          background: rgba(120,25,30,.10);
          color: #ff9ca3;
          font-size: 11px;
          font-weight: 900;
          cursor: pointer;
        }
      `}</style>
    </div>
  );
}
