"use client";

import { useMemo, useState } from "react";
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
    setMessage(`جاري رفع ${itemName}...`);

    const extension = extensionFor(file);
    const randomPart =
      typeof crypto !== "undefined" &&
      "randomUUID" in crypto
        ? crypto.randomUUID()
        : Math.random().toString(36).slice(2);

    const safeFolder =
      folder
        .trim()
        .replace(/^\/+|\/+$/g, "") ||
      "uploads";

    const newPath =
      `${userId}/${safeFolder}/${Date.now()}-${randomPart}.${extension}`;

    const { error } = await supabase.storage
      .from("trade-charts")
      .upload(newPath, file, {
        cacheControl: "3600",
        contentType: file.type,
        upsert: false,
      });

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

    setPath(newPath);
    setStatus("done");
    setMessage(
      `✅ تم رفع ${itemName} وهي جاهزة للحفظ مع الصفقة.`
    );
  }

  return (
    <div className="trade-chart-upload">
      <label className="trade-chart-label">
        {label}

        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFile}
          disabled={status === "uploading"}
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

        .trade-chart-status.uploading {
          color: #f4d35e;
        }

        .trade-chart-status.done {
          color: #69e58c;
        }

        .trade-chart-status.error {
          color: #ff8a8a;
        }
      `}</style>
    </div>
  );
}
