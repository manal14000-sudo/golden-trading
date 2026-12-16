"use client";

// عارض الصور داخل المنصة: أي رابط يحتوي صورة ويفتحها (صور الشارت، الإضاءات، العقود…)
// يُفتح في نافذة كاملة مع زر ✕ للرجوع للمنصة، بدل الانتقال لصفحة مستقلة.

import { useCallback, useEffect, useState } from "react";

const IMAGE_URL = /\.(png|jpe?g|webp|gif|avif)(\?|#|$)/i;

function isImageLink(anchor: HTMLAnchorElement) {
  const href = anchor.getAttribute("href") || "";
  if (!href || href.startsWith("#")) return false;
  if (/\.pdf(\?|#|$)/i.test(href)) return false;

  const img = anchor.querySelector("img");
  if (img && (img.currentSrc === anchor.href || img.getAttribute("src") === href)) return true;

  return Boolean(img) && (IMAGE_URL.test(href) || href.includes("/storage/v1/object/"));
}

export function ImageLightbox() {
  const [image, setImage] = useState<{ src: string; alt: string } | null>(null);

  const close = useCallback(() => {
    setImage(null);
    if (typeof window !== "undefined" && window.history.state?.gtLightbox) {
      window.history.back();
    }
  }, []);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const anchor = (event.target as HTMLElement | null)?.closest?.("a");
      if (!anchor || !isImageLink(anchor as HTMLAnchorElement)) return;

      event.preventDefault();
      const img = anchor.querySelector("img");
      setImage({ src: (anchor as HTMLAnchorElement).href, alt: img?.getAttribute("alt") || "صورة" });

      try {
        window.history.pushState({ ...(window.history.state || {}), gtLightbox: true }, "");
      } catch {
        // تجاهل: الإغلاق بزر ✕ يعمل دائماً
      }
    }

    // زر الرجوع في الجوال يغلق الصورة بدل الخروج من الصفحة
    function onPopState() {
      setImage(null);
    }

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  useEffect(() => {
    if (!image) return;

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [image, close]);

  if (!image) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={image.alt}
      onClick={close}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2147483000,
        background: "rgba(4,5,8,.94)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "calc(env(safe-area-inset-top) + 64px) 12px calc(env(safe-area-inset-bottom) + 20px)",
      }}
    >
      <button
        type="button"
        aria-label="إغلاق الصورة"
        onClick={(event) => {
          event.stopPropagation();
          close();
        }}
        style={{
          position: "fixed",
          top: "calc(env(safe-area-inset-top) + 12px)",
          left: 14,
          width: 48,
          height: 48,
          borderRadius: "50%",
          border: "1.5px solid rgba(244,211,94,.6)",
          background: "rgba(20,20,24,.92)",
          color: "#f4d35e",
          fontSize: 24,
          fontWeight: 900,
          lineHeight: "44px",
          cursor: "pointer",
          boxShadow: "0 6px 20px rgba(0,0,0,.5)",
        }}
      >
        ✕
      </button>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.src}
        alt={image.alt}
        onClick={(event) => event.stopPropagation()}
        style={{
          maxWidth: "100%",
          maxHeight: "100%",
          objectFit: "contain",
          borderRadius: 12,
          boxShadow: "0 10px 40px rgba(0,0,0,.6)",
          touchAction: "pinch-zoom",
        }}
      />
    </div>
  );
}
