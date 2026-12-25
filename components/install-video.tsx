"use client";

import { useEffect, useState } from "react";

/*
  زر «شاهد طريقة التثبيت»: يفتح فيديو قصير يشرح تثبيت المنصة كتطبيق
  على الآيفون والآيباد والأندرويد واللابتوب، في نافذة فوق الصفحة.
*/

type Props = {
  variant?: "link" | "pill";
  className?: string;
  style?: React.CSSProperties;
};

export function InstallVideoButton({ variant = "link", className, style }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const pillStyle: React.CSSProperties = {
    minHeight: 36,
    padding: "0 12px",
    borderRadius: 999,
    border: "1px solid rgba(244,211,94,.45)",
    background: "transparent",
    color: "#f4d35e",
    fontFamily: "inherit",
    fontSize: 13,
    fontWeight: 800,
    cursor: "pointer",
    whiteSpace: "nowrap",
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={className}
        aria-label="شاهد طريقة تثبيت التطبيق"
        style={variant === "pill" ? { ...pillStyle, ...style } : { cursor: "pointer", font: "inherit", background: "transparent", ...style }}
      >
        {variant === "pill" ? "▶ الشرح" : "▶ شاهد طريقة تثبيت التطبيق"}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="فيديو طريقة تثبيت التطبيق"
          onClick={() => setOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10000,
            background: "rgba(0,0,0,.78)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            direction: "rtl",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "relative",
              width: "min(380px, 100%)",
              maxHeight: "100%",
              display: "flex",
              flexDirection: "column",
              gap: 10,
              padding: 12,
              borderRadius: 18,
              background: "#15171b",
              border: "1px solid rgba(244,211,94,.35)",
              boxShadow: "0 20px 50px rgba(0,0,0,.6)",
              boxSizing: "border-box",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <b style={{ color: "#f4d35e", fontSize: 15 }}>طريقة تثبيت التطبيق</b>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق الفيديو"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  border: "1px solid rgba(244,211,94,.35)",
                  background: "transparent",
                  color: "#e8dcc0",
                  fontSize: 16,
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>
            <video
              src="/install-video.mp4"
              poster="/install-video-poster.jpg"
              controls
              autoPlay
              playsInline
              preload="metadata"
              style={{
                width: "100%",
                maxHeight: "calc(100vh - 120px)",
                aspectRatio: "9 / 16",
                objectFit: "contain",
                borderRadius: 12,
                background: "#000",
              }}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
