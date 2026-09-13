"use client";

import { useEffect, useState } from "react";

type DiagnosticData = {
  displayModeStandalone: boolean;
  navigatorStandalone: boolean;
  appMode: "standalone" | "browser";
  notificationAvailable: boolean;
  notificationPermission: string;
  serviceWorkerAvailable: boolean;
  serviceWorkerRegistered: boolean;
  serviceWorkerScope: string;
  pushManagerAvailable: boolean;
  currentUrl: string;
  userAgent: string;
};

export function AppMode() {
  const [diagnostic, setDiagnostic] =
    useState<DiagnosticData | null>(null);

  const [showDiagnostic, setShowDiagnostic] =
    useState(true);

  useEffect(() => {
    let cancelled = false;

    async function detect() {
      const navigatorWithStandalone =
        window.navigator as Navigator & {
          standalone?: boolean;
        };

      const displayModeStandalone =
        window.matchMedia(
          "(display-mode: standalone)"
        ).matches;

      const navigatorStandalone =
        navigatorWithStandalone.standalone === true;

      const isStandalone =
        displayModeStandalone ||
        navigatorStandalone;

      document.documentElement.dataset.appMode =
        isStandalone
          ? "standalone"
          : "browser";

      const notificationAvailable =
        "Notification" in window;

      const notificationPermission =
        notificationAvailable
          ? Notification.permission
          : "غير متوفر";

      const serviceWorkerAvailable =
        "serviceWorker" in navigator;

      let serviceWorkerRegistered = false;
      let serviceWorkerScope = "غير مسجل";

      if (serviceWorkerAvailable) {
        try {
          const registration =
            await navigator.serviceWorker
              .getRegistration("/");

          if (registration) {
            serviceWorkerRegistered = true;
            serviceWorkerScope =
              registration.scope;
          }
        } catch {
          serviceWorkerScope =
            "تعذر فحص التسجيل";
        }
      }

      const pushManagerAvailable =
        "PushManager" in window ||
        (
          typeof ServiceWorkerRegistration !==
            "undefined" &&
          "pushManager" in
            ServiceWorkerRegistration.prototype
        );

      if (cancelled) {
        return;
      }

      setDiagnostic({
        displayModeStandalone,
        navigatorStandalone,
        appMode: isStandalone
          ? "standalone"
          : "browser",
        notificationAvailable,
        notificationPermission,
        serviceWorkerAvailable,
        serviceWorkerRegistered,
        serviceWorkerScope,
        pushManagerAvailable,
        currentUrl: window.location.href,
        userAgent: navigator.userAgent,
      });
    }

    detect();

    const timer =
      window.setTimeout(detect, 700);

    const handleFocus = () => {
      detect();
    };

    const handleVisibility = () => {
      if (
        document.visibilityState === "visible"
      ) {
        detect();
      }
    };

    window.addEventListener(
      "focus",
      handleFocus
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    return () => {
      cancelled = true;

      window.clearTimeout(timer);

      window.removeEventListener(
        "focus",
        handleFocus
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );
    };
  }, []);

  if (
    !showDiagnostic ||
    !diagnostic
  ) {
    return null;
  }

  return (
    <div
      style={{
        position: "fixed",
        top: 12,
        left: 12,
        right: 12,
        zIndex: 99999,
        maxWidth: 520,
        margin: "0 auto",
        padding: 14,
        borderRadius: 14,
        border:
          "1px solid rgba(244,211,94,.55)",
        background: "#111318",
        color: "#fff",
        boxShadow:
          "0 14px 36px rgba(0,0,0,.45)",
        direction: "rtl",
        fontFamily:
          "Arial, sans-serif",
        fontSize: 12,
        lineHeight: 1.8,
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent:
            "space-between",
          gap: 10,
          marginBottom: 10,
        }}
      >
        <strong
          style={{
            color: "#f4d35e",
            fontSize: 14,
          }}
        >
          تشخيص وضع التطبيق
        </strong>

        <button
          type="button"
          onClick={() =>
            setShowDiagnostic(false)
          }
          style={{
            border:
              "1px solid rgba(255,255,255,.2)",
            background: "transparent",
            color: "#fff",
            borderRadius: 8,
            padding: "4px 8px",
            cursor: "pointer",
          }}
        >
          إغلاق
        </button>
      </div>

      <div>
        <strong>
          display-mode: standalone:
        </strong>{" "}
        {diagnostic.displayModeStandalone
          ? "نعم"
          : "لا"}
      </div>

      <div>
        <strong>
          navigator.standalone:
        </strong>{" "}
        {diagnostic.navigatorStandalone
          ? "نعم"
          : "لا"}
      </div>

      <div>
        <strong>
          الوضع النهائي:
        </strong>{" "}
        {diagnostic.appMode}
      </div>

      <hr
        style={{
          border: 0,
          borderTop:
            "1px solid rgba(255,255,255,.12)",
          margin: "9px 0",
        }}
      />

      <div>
        <strong>Notification:</strong>{" "}
        {diagnostic.notificationAvailable
          ? "موجود"
          : "غير موجود"}
      </div>

      <div>
        <strong>إذن التنبيهات:</strong>{" "}
        {diagnostic.notificationPermission}
      </div>

      <div>
        <strong>Service Worker:</strong>{" "}
        {diagnostic.serviceWorkerAvailable
          ? "مدعوم"
          : "غير مدعوم"}
      </div>

      <div>
        <strong>
          Service Worker مسجل:
        </strong>{" "}
        {diagnostic.serviceWorkerRegistered
          ? "نعم"
          : "لا"}
      </div>

      <div
        style={{
          wordBreak: "break-word",
        }}
      >
        <strong>Scope:</strong>{" "}
        {diagnostic.serviceWorkerScope}
      </div>

      <div>
        <strong>PushManager:</strong>{" "}
        {diagnostic.pushManagerAvailable
          ? "موجود"
          : "غير موجود"}
      </div>

      <hr
        style={{
          border: 0,
          borderTop:
            "1px solid rgba(255,255,255,.12)",
          margin: "9px 0",
        }}
      />

      <div
        style={{
          wordBreak: "break-word",
        }}
      >
        <strong>الرابط:</strong>{" "}
        {diagnostic.currentUrl}
      </div>

      <div
        style={{
          marginTop: 8,
          color: "#aeb4bd",
          fontSize: 10,
          wordBreak: "break-word",
        }}
      >
        <strong>User Agent:</strong>{" "}
        {diagnostic.userAgent}
      </div>
    </div>
  );
}
