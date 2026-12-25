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

type LogoPosition =
  | "center"
  | "bottom-center"
  | "bottom-right"
  | "bottom-left";

type UploadStatus =
  | "idle"
  | "preparing"
  | "ready"
  | "uploading"
  | "done"
  | "error";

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

  if (file.type === "image/png") {
    return "png";
  }

  if (file.type === "image/webp") {
    return "webp";
  }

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

function logoPositionLabel(
  position: LogoPosition
) {
  switch (position) {
    case "center":
      return "الوسط";

    case "bottom-center":
      return "أسفل المنتصف";

    case "bottom-right":
      return "أسفل اليمين";

    case "bottom-left":
      return "أسفل اليسار";

    default:
      return "الوسط";
  }
}

async function prepareImage(
  file: File,
  addLogo: boolean,
  position: LogoPosition
) {
  if (!addLogo) {
    return file;
  }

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

    const logoNaturalWidth =
      logoImage.naturalWidth ||
      logoImage.width;

    const logoNaturalHeight =
      logoImage.naturalHeight ||
      logoImage.height;

    const isCenter =
      position === "center";

    const maxLogoWidth =
      isCenter
        ? Math.min(
            width * 0.30,
            360
          )
        : Math.min(
            width * 0.20,
            230
          );

    const maxLogoHeight =
      isCenter
        ? height * 0.34
        : height * 0.22;

    const scale = Math.min(
      maxLogoWidth /
        logoNaturalWidth,
      maxLogoHeight /
        logoNaturalHeight
    );

    const logoWidth =
      Math.max(
        isCenter ? 90 : 70,
        logoNaturalWidth * scale
      );

    const logoHeight =
      Math.max(
        isCenter ? 90 : 70,
        logoNaturalHeight * scale
      );

    const padding = Math.max(
      18,
      Math.round(
        Math.min(width, height) *
          0.035
      )
    );

    let x =
      (width - logoWidth) / 2;

    let y =
      (height - logoHeight) / 2;

    if (
      position ===
      "bottom-center"
    ) {
      x =
        (width - logoWidth) / 2;
      y =
        height -
        logoHeight -
        padding;
    }

    if (
      position ===
      "bottom-right"
    ) {
      x =
        width -
        logoWidth -
        padding;

      y =
        height -
        logoHeight -
        padding;
    }

    if (
      position ===
      "bottom-left"
    ) {
      x = padding;

      y =
        height -
        logoHeight -
        padding;
    }

    context.save();

    /*
      الشعار الحالي يحتوي خلفية سوداء.
      screen يخفي الأسود بصريًا ويُبقي
      الأجزاء الذهبية بدون مربع خلف الشعار.
    */
    context.globalCompositeOperation =
      "screen";

    context.globalAlpha =
      isCenter ? 0.58 : 0.82;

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
        "تعذر إنشاء الصورة بالشعار."
      );
    }

    const baseName =
      file.name.replace(
        /\.[^/.]+$/,
        ""
      ) || "trade-image";

    return new File(
      [blob],
      `${baseName}-with-logo.png`,
      {
        type: "image/png",
      }
    );
  } finally {
    URL.revokeObjectURL(
      imageUrl
    );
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
        process.env
          .NEXT_PUBLIC_SUPABASE_URL!,
        process.env
          .NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      ),
    []
  );

  const isContractImage =
    fieldName ===
      "contract_image_path" ||
    folder === "contracts" ||
    itemName.includes("العقد");

  const isChartImage =
    fieldName ===
      "chart_image_path" ||
    folder === "charts" ||
    itemName.includes("الشارت");

  const supportsLogoOverlay =
    isContractImage ||
    isChartImage;

  const [path, setPath] =
    useState(
      initialPath || ""
    );

  const [status, setStatus] =
    useState<UploadStatus>(
      initialPath
        ? "done"
        : "idle"
    );

  const [message, setMessage] =
    useState(
      initialPath
        ? `توجد ${itemName} محفوظة لهذه الصفقة.`
        : ""
    );

  /*
    المطلوب:
    - العقد والشارت: الشعار مفعّل افتراضيًا،
      ويمكن إلغاؤه قبل الرفع.
  */
  const [
    addSiteLogo,
    setAddSiteLogo,
  ] = useState(
    supportsLogoOverlay
  );

  const [
    logoPosition,
    setLogoPosition,
  ] =
    useState<LogoPosition>(
      "center"
    );

  const [
    selectedFile,
    setSelectedFile,
  ] =
    useState<File | null>(
      null
    );

  const [
    preparedFile,
    setPreparedFile,
  ] =
    useState<File | null>(
      null
    );

  const [
    previewUrl,
    setPreviewUrl,
  ] =
    useState<string | null>(
      null
    );

  /*
    هذه هي النقطة المهمة في التعديل:
    كلما تغيّر مكان الشعار أو تشغيله/إيقافه
    نعيد بناء المعاينة فورًا، بدون رفع الصورة.
  */
  useEffect(() => {
    if (!selectedFile) {
      return;
    }

    // نثبت الملف في متغير محلي بعد التحقق منه
    // حتى يتعامل TypeScript معه كـ File داخل الدالة غير المتزامنة.
    const fileForPreview = selectedFile;

    let cancelled = false;
    let generatedUrl:
      | string
      | null = null;

    async function refreshPreview() {
      setStatus("preparing");

      setMessage(
        supportsLogoOverlay &&
          addSiteLogo
          ? `⏳ جاري تحديث المعاينة — ${logoPositionLabel(
              logoPosition
            )}...`
          : "⏳ جاري تجهيز المعاينة..."
      );

      try {
        const nextFile =
          await prepareImage(
            fileForPreview,
            supportsLogoOverlay &&
              addSiteLogo,
            logoPosition
          );

        if (cancelled) {
          return;
        }

        generatedUrl =
          URL.createObjectURL(
            nextFile
          );

        setPreparedFile(
          nextFile
        );

        setPreviewUrl(
          (currentUrl) => {
            if (currentUrl) {
              URL.revokeObjectURL(
                currentUrl
              );
            }

            return generatedUrl;
          }
        );

        setStatus("ready");

        setMessage(
          supportsLogoOverlay &&
            addSiteLogo
            ? `✅ المعاينة جاهزة — الشعار ${logoPositionLabel(
                logoPosition
              )}. يمكن تغيير المكان حتى اختيار الأنسب، ثم الضغط على «رفع الصورة».`
            : "✅ المعاينة جاهزة بدون شعار. يمكن الضغط على «رفع الصورة» إذا كان الشكل مناسبًا."
        );
      } catch (error) {
        if (cancelled) {
          return;
        }

        console.error(
          "TRADE IMAGE PREVIEW ERROR:",
          error
        );

        setPreparedFile(
          null
        );

        setStatus("error");

        setMessage(
          error instanceof Error
            ? error.message
            : `تعذر تجهيز معاينة ${itemName}.`
        );
      }
    }

    void refreshPreview();

    return () => {
      cancelled = true;

      if (generatedUrl) {
        /*
          لا نسحب رابط المعاينة الحالي هنا؛
          تنظيف الرابط السابق يتم داخل setPreviewUrl.
        */
      }
    };
  }, [
    selectedFile,
    addSiteLogo,
    logoPosition,
    supportsLogoOverlay,
    itemName,
  ]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(
          previewUrl
        );
      }
    };
  }, [previewUrl]);

  function handleFile(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file =
      event.target.files?.[0];

    if (!file) {
      return;
    }

    setMessage("");

    if (
      !ALLOWED_TYPES.has(
        file.type
      )
    ) {
      setStatus("error");

      setMessage(
        "نوع الملف غير مسموح. الصيغ المسموحة: PNG أو JPG أو WEBP."
      );

      event.target.value = "";
      return;
    }

    if (
      file.size >
      MAX_FILE_SIZE
    ) {
      setStatus("error");

      setMessage(
        "حجم الصورة أكبر من 15 MB."
      );

      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    setPreparedFile(null);

    /*
      إذا اختارت صورة جديدة،
      لا نستخدم مسار الصورة القديمة عند الحفظ
      إلا بعد رفع المعاينة الجديدة واعتمادها.
    */
    setStatus("preparing");

    setMessage(
      "⏳ جاري تجهيز المعاينة..."
    );
  }

  async function uploadPreparedImage() {
    if (
      !selectedFile ||
      !preparedFile
    ) {
      setStatus("error");

      setMessage(
        "يُرجى اختيار الصورة أولًا وانتظار ظهور المعاينة."
      );

      return;
    }

    setStatus("uploading");

    setMessage(
      supportsLogoOverlay &&
        addSiteLogo
        ? `⏳ جاري رفع ${itemName} بالشعار في ${logoPositionLabel(
            logoPosition
          )}...`
        : `⏳ جاري رفع ${itemName}...`
    );

    const extension =
      extensionFor(
        preparedFile
      );

    const randomPart =
      typeof crypto !==
        "undefined" &&
      "randomUUID" in crypto
        ? crypto.randomUUID()
        : Math.random()
            .toString(36)
            .slice(2);

    const safeFolder =
      folder
        .trim()
        .replace(
          /^\/+|\/+$/g,
          ""
        ) ||
      "uploads";

    const newPath =
      `${userId}/${safeFolder}/${Date.now()}-${randomPart}.${extension}`;

    const { error } =
      await supabase.storage
        .from("trade-charts")
        .upload(
          newPath,
          preparedFile,
          {
            cacheControl:
              "3600",
            contentType:
              preparedFile.type,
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

      return;
    }

    setPath(newPath);
    setStatus("done");

    setMessage(
      supportsLogoOverlay &&
        addSiteLogo
        ? `✅ تم رفع ${itemName} مع شعار الموقع في ${logoPositionLabel(
            logoPosition
          )}، وهي جاهزة للحفظ مع الصفقة.`
        : `✅ تم رفع ${itemName} وهي جاهزة للحفظ مع الصفقة.`
    );
  }

  function clearCurrentImage() {
    if (
      status ===
        "uploading" ||
      status ===
        "preparing"
    ) {
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(
        previewUrl
      );
    }

    setPreviewUrl(null);
    setSelectedFile(null);
    setPreparedFile(null);
    setPath("");
    setStatus("idle");

    setMessage(
      `تمت إزالة ${itemName} من النموذج.`
    );
  }

  return (
    <div className="trade-chart-upload">
      <div className="trade-chart-label">
        <div>
          {label}
        </div>

        {supportsLogoOverlay ? (
          <div className="trade-logo-option">
            <label className="trade-logo-toggle">
              <input
                type="checkbox"
                checked={
                  addSiteLogo
                }
                onChange={(
                  event
                ) =>
                  setAddSiteLogo(
                    event.target
                      .checked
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
                على الصورة
              </span>
            </label>

            {addSiteLogo ? (
              <div className="trade-logo-position-wrap">
                <span className="trade-logo-position-title">
                  مكان ظهور الشعار
                </span>

                <div className="trade-logo-position-grid">
                  <button
                    type="button"
                    className={`trade-logo-position-button ${
                      logoPosition ===
                      "center"
                        ? "active"
                        : ""
                    }`}
                    onClick={() =>
                      setLogoPosition(
                        "center"
                      )
                    }
                    disabled={
                      status ===
                      "uploading"
                    }
                  >
                    الوسط
                  </button>

                  <button
                    type="button"
                    className={`trade-logo-position-button ${
                      logoPosition ===
                      "bottom-center"
                        ? "active"
                        : ""
                    }`}
                    onClick={() =>
                      setLogoPosition(
                        "bottom-center"
                      )
                    }
                    disabled={
                      status ===
                      "uploading"
                    }
                  >
                    أسفل المنتصف
                  </button>

                  <button
                    type="button"
                    className={`trade-logo-position-button ${
                      logoPosition ===
                      "bottom-right"
                        ? "active"
                        : ""
                    }`}
                    onClick={() =>
                      setLogoPosition(
                        "bottom-right"
                      )
                    }
                    disabled={
                      status ===
                      "uploading"
                    }
                  >
                    أسفل اليمين
                  </button>

                  <button
                    type="button"
                    className={`trade-logo-position-button ${
                      logoPosition ===
                      "bottom-left"
                        ? "active"
                        : ""
                    }`}
                    onClick={() =>
                      setLogoPosition(
                        "bottom-left"
                      )
                    }
                    disabled={
                      status ===
                      "uploading"
                    }
                  >
                    أسفل اليسار
                  </button>
                </div>

                <small>
                  بعد اختيار الصورة،
                  يمكن الضغط على أي مكان
                  وستتغير المعاينة فورًا
                  قبل الرفع.
                </small>
              </div>
            ) : (
              <small>
                الصورة ستُرفع بدون
                شعار. يمكن تشغيل
                الخيار في أي وقت قبل
                الرفع.
              </small>
            )}
          </div>
        ) : null}

        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFile}
          disabled={
            status ===
            "uploading"
          }
          className="trade-chart-file"
        />
      </div>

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
        <>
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
                  "uploading" ||
                status ===
                  "preparing"
              }
              title={`إزالة ${itemName}`}
              aria-label={`إزالة ${itemName}`}
            >
              ✕
            </button>

            {status ===
            "preparing" ? (
              <div className="trade-preview-loading">
                ⏳ جاري تحديث
                المعاينة...
              </div>
            ) : null}
          </div>

          <button
            type="button"
            className={`trade-upload-confirm ${
              status ===
              "done"
                ? "done"
                : ""
            }`}
            onClick={
              uploadPreparedImage
            }
            disabled={
              status ===
                "preparing" ||
              status ===
                "uploading" ||
              !preparedFile
            }
          >
            {status ===
            "uploading"
              ? "⏳ جارٍ رفع الصورة..."
              : status ===
                "done"
              ? "✅ تم رفع الصورة — رفع النسخة الحالية مرة أخرى"
              : "⬆️ اعتماد الشكل ورفع الصورة"}
          </button>
        </>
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
          gap: 9px;
          padding: 10px 11px;
          border-radius: 10px;
          border: 1px solid rgba(244,211,94,.22);
          background: rgba(216,170,25,.055);
        }

        .trade-logo-option small {
          color: #aeb3bc;
          font-size: 10px;
          font-weight: 700;
          line-height: 1.7;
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
            0 0 12px rgba(216,170,25,.12);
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

        .trade-logo-position-wrap {
          display: grid;
          gap: 7px;
        }

        .trade-logo-position-title {
          color: #d9dce2;
          font-size: 11px;
          font-weight: 900;
        }

        .trade-logo-position-grid {
          display: grid;
          grid-template-columns:
            repeat(
              2,
              minmax(0,1fr)
            );
          gap: 6px;
        }

        .trade-logo-position-button {
          min-height: 38px;
          padding: 7px 8px;
          border-radius: 8px;
          border: 1px solid #4a3b20;
          background: #0d0f13;
          color: #c9cdd4;
          font-size: 11px;
          font-weight: 900;
          cursor: pointer;
          transition:
            color .18s ease,
            border-color .18s ease,
            background .18s ease,
            box-shadow .18s ease,
            transform .12s ease;
        }

        .trade-logo-position-button:hover:not(:disabled) {
          color: #f4d35e;
          border-color: #d8aa19;
          background: #12151a;
        }

        .trade-logo-position-button:active:not(:disabled) {
          transform: scale(.98);
        }

        .trade-logo-position-button.active {
          color: #111318;
          border-color: #f4d35e;
          background: #f4d35e;
          box-shadow:
            0 0 13px rgba(244,211,94,.15);
        }

        .trade-logo-position-button:disabled {
          opacity: .58;
          cursor: not-allowed;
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
            0 0 14px rgba(216,170,25,.10);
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

        .trade-chart-status.preparing,
        .trade-chart-status.uploading {
          color: #f4d35e;
        }

        .trade-chart-status.ready {
          color: #8fd8ff;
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
          max-height: 300px;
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
          z-index: 3;
        }

        .trade-preview-loading {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 14px;
          background: rgba(5,7,10,.62);
          color: #f4d35e;
          font-size: 12px;
          font-weight: 1000;
          text-align: center;
          z-index: 2;
        }

        .trade-upload-confirm {
          width: 100%;
          min-height: 42px;
          margin-top: 8px;
          padding: 9px 12px;
          border-radius: 9px;
          border: 1px solid #80691f;
          background: rgba(216,170,25,.13);
          color: #f4d35e;
          font-size: 12px;
          font-weight: 1000;
          cursor: pointer;
          transition:
            filter .18s ease,
            transform .12s ease,
            background .18s ease;
        }

        .trade-upload-confirm:hover:not(:disabled) {
          filter: brightness(1.15);
          background: rgba(216,170,25,.20);
        }

        .trade-upload-confirm:active:not(:disabled) {
          transform: scale(.985);
        }

        .trade-upload-confirm.done {
          color: #69e58c;
          border-color: rgba(105,229,140,.34);
          background: rgba(50,150,80,.09);
        }

        .trade-upload-confirm:disabled {
          opacity: .58;
          cursor: not-allowed;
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

        @media (max-width: 520px) {
          .trade-logo-position-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}
