"use client";

import { useEffect, useState } from "react";

// نافذة لمرة واحدة (لكل جهاز) تدعو العضو للانضمام لقناة التنبيهات.
const SEEN_KEY = "gt_telegram_join_popup_v1";

export function TelegramJoinPopup({
  link,
  endLabel,
}: {
  link: string;
  endLabel?: string | null;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(SEEN_KEY) !== "1") {
        setOpen(true);
      }
    } catch {
      setOpen(true);
    }
  }, []);

  function close() {
    try {
      window.localStorage.setItem(SEEN_KEY, "1");
    } catch {
      // التخزين غير متاح: نغلق للزيارة الحالية فقط
    }
    setOpen(false);
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tg-popup-title"
      onClick={close}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(0,0,0,.65)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        dir="rtl"
        style={{
          width: "min(92vw, 420px)",
          borderRadius: 22,
          border: "1px solid rgba(64,170,230,.6)",
          background: "linear-gradient(160deg, #0f1c26, #0b0d11 70%)",
          boxShadow: "0 0 40px rgba(42,171,238,.25)",
          padding: "26px 22px 20px",
          textAlign: "center",
          color: "#e5e7eb",
        }}
      >
        <div style={{ fontSize: 52, lineHeight: 1 }}>📲</div>
        <h2
          id="tg-popup-title"
          style={{ margin: "12px 0 8px", fontSize: 21, color: "#9fdcff" }}
        >
          لا تفوّت العقود والتنبيهات!
        </h2>
        <p style={{ margin: "0 0 18px", fontSize: 15, lineHeight: 1.9, opacity: 0.9 }}>
          قناة التنبيهات على تليجرام تصلك فيها العقود والتحديثات أولًا بأول.
          رابطك الخاص جاهز للانضمام الآن
          {endLabel ? ` (صلاحية القناة مرتبطة باشتراكك، وتنتهي مع انتهائه في ${endLabel})` : ""}.
        </p>
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          onClick={close}
          style={{
            display: "block",
            padding: "13px 16px",
            borderRadius: 14,
            background: "#2aabee",
            color: "#fff",
            fontWeight: 900,
            fontSize: 17,
            textDecoration: "none",
          }}
        >
          الانضمام الآن ←
        </a>
        <button
          type="button"
          onClick={close}
          style={{
            marginTop: 10,
            background: "none",
            border: "none",
            color: "#9a9a9a",
            fontSize: 14,
            cursor: "pointer",
            padding: 6,
          }}
        >
          لاحقًا — الرابط موجود دائمًا في الصفحة الرئيسية
        </button>
      </div>
    </div>
  );
}
