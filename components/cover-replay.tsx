"use client";

import { useEffect } from "react";

// صور الدورات المتحركة (/academy-covers/*.svg) تتحرك عند ظهورها في الشاشة،
// وتعيد الحركة عند الرجوع لها أو عند تمرير الماوس فوقها.
const SELECTOR = 'img[src*="/academy-covers/"]';
const HOVER_GAP_MS = 4000;

function baseSrc(src: string) {
  return src.split("?")[0];
}

function replay(img: HTMLImageElement) {
  const now = Date.now();
  const last = Number(img.dataset.gtPlayed || 0);
  if (now - last < 1200) return;
  img.dataset.gtPlayed = String(now);
  img.src = `${baseSrc(img.src)}?play=${now}`;
}

export function CoverReplay() {
  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const startedAt = Date.now();
    const watched = new WeakSet<HTMLImageElement>();

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const img = entry.target as HTMLImageElement;
          if (!entry.isIntersecting) {
            img.dataset.gtOut = "1";
            continue;
          }
          const firstLook = !img.dataset.gtSeen;
          img.dataset.gtSeen = "1";
          // الصور الظاهرة من أول تحميل للصفحة تتحرك بنفسها، فلا نعيدها
          if (firstLook && Date.now() - startedAt < 1500) continue;
          if (firstLook || img.dataset.gtOut === "1") {
            img.dataset.gtOut = "";
            replay(img);
          }
        }
      },
      { threshold: 0.35 },
    );

    const onEnter = (event: Event) => {
      const img = event.currentTarget as HTMLImageElement;
      const last = Number(img.dataset.gtPlayed || 0);
      if (Date.now() - last > HOVER_GAP_MS) replay(img);
    };

    const scan = () => {
      document.querySelectorAll<HTMLImageElement>(SELECTOR).forEach((img) => {
        if (watched.has(img)) return;
        watched.add(img);
        io.observe(img);
        img.addEventListener("mouseenter", onEnter);
      });
    };

    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  return null;
}
