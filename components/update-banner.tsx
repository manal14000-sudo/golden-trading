"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// الصفحات العامة خارج المنصة: يظهر فيها «يوجد تحديث» فقط
const PUBLIC_PATHS = ["/login", "/signup", "/forgot-password", "/reset-password", "/memberships", "/courses"];

/*
  شريط «يوجد تحديث للمنصة»:
  الصفحة تعرف نسختها وقت فتحها، وتسأل /api/version كل
  بضع دقائق وعند الرجوع للتبويب أو التطبيق.
  إذا نُشرت نسخة أحدث يظهر الشريط، والنقر يحدّث الصفحة.
*/

const CHECK_EVERY_MS = 3 * 60 * 1000;

export function UpdateBanner({
  currentVersion,
}: {
  currentVersion: string;
}) {
  const [hasUpdate, setHasUpdate] = useState(false);
  const [reloading, setReloading] = useState(false);
  const pathname = usePathname() || "";
  const isPublicPage = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));

  useEffect(() => {
    if (!currentVersion) return;

    let stopped = false;

    async function check() {
      if (stopped || document.visibilityState === "hidden") {
        return;
      }

      try {
        const response = await fetch("/api/version", {
          cache: "no-store",
        });

        if (!response.ok) return;

        const data = (await response.json()) as {
          version?: string;
        };

        if (
          !stopped &&
          data.version &&
          data.version !== currentVersion
        ) {
          setHasUpdate(true);
        }
      } catch {
        // انقطاع مؤقت: نعيد المحاولة في الفحص القادم
      }
    }

    const timer = window.setInterval(check, CHECK_EVERY_MS);

    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);

    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
    };
  }, [currentVersion]);

  if (!hasUpdate) return null;

  return (
    <button
      type="button"
      onClick={() => {
        setReloading(true);
        window.location.reload();
      }}
      disabled={reloading}
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        top: "calc(12px + env(safe-area-inset-top, 0px))",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 10000,
        display: "flex",
        alignItems: "center",
        gap: 10,
        maxWidth: "calc(100% - 24px)",
        padding: "9px 10px 9px 16px",
        borderRadius: 999,
        border: "1px solid #f4d35e",
        background: "#15171b",
        boxShadow: "0 10px 28px rgba(0,0,0,.4)",
        color: "#fff",
        direction: "rtl",
        fontFamily: "inherit",
        fontSize: 13,
        fontWeight: 800,
        cursor: reloading ? "wait" : "pointer",
      }}
    >
      <span>{isPublicPage ? "✨ يوجد تحديث" : "✨ يوجد تحديث للمنصة"}</span>
      <span
        style={{
          padding: "6px 12px",
          borderRadius: 999,
          background: "#d8aa19",
          color: "#111",
          fontWeight: 900,
          whiteSpace: "nowrap",
        }}
      >
        {reloading ? "جارٍ التحديث..." : "تحديث الآن"}
      </span>
    </button>
  );
}
