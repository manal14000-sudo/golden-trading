"use client";

import { useEffect, useState } from "react";

function urlBase64ToUint8Array(
  base64String: string
) {
  const padding =
    "=".repeat(
      (4 - (base64String.length % 4)) % 4
    );

  const base64 =
    (base64String + padding)
      .replace(/-/g, "+")
      .replace(/_/g, "/");

  const rawData =
    window.atob(base64);

  return Uint8Array.from(
    [...rawData].map(
      (char) => char.charCodeAt(0)
    )
  );
}

async function saveSubscription(
  subscription: PushSubscription
) {
  const response = await fetch(
    "/api/push/subscribe",
    {
      method: "POST",
      headers: {
        "Content-Type":
          "application/json",
      },
      body: JSON.stringify(
        subscription.toJSON()
      ),
    }
  );

  if (!response.ok) {
    const responseText =
      await response.text();

    throw new Error(
      responseText ||
        "Failed to save push subscription"
    );
  }
}

export function EnableNotifications() {
  const [supported, setSupported] =
    useState(false);

  const [permission, setPermission] =
    useState<NotificationPermission>(
      "default"
    );

  const [hasSubscription, setHasSubscription] =
    useState(false);

  const [checking, setChecking] =
    useState(true);

  const [loading, setLoading] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [diagnostic, setDiagnostic] =
    useState("");

  useEffect(() => {
    async function checkPushStatus() {
      const hasNotification =
        "Notification" in window;

      const hasServiceWorker =
        "serviceWorker" in navigator;

      const hasPushManager =
        "PushManager" in window;

      const isSupported =
        hasNotification &&
        hasServiceWorker &&
        hasPushManager;

      setSupported(isSupported);

      if (!isSupported) {
        const missing: string[] = [];

        if (!hasNotification) {
          missing.push("Notification");
        }

        if (!hasServiceWorker) {
          missing.push("Service Worker");
        }

        if (!hasPushManager) {
          missing.push("PushManager");
        }

        setDiagnostic(
          `غير مدعوم حاليًا على هذا الجهاز: ${missing.join(
            " + "
          )}`
        );

        setChecking(false);
        return;
      }

      const currentPermission =
        Notification.permission;

      setPermission(currentPermission);

      try {
        const registration =
          await navigator.serviceWorker.ready;

        const subscription =
          await registration.pushManager
            .getSubscription();

        if (subscription) {
          setDiagnostic(
            `الإذن: ${currentPermission} — يوجد اشتراك Push`
          );
        } else {
          setDiagnostic(
            `الإذن: ${currentPermission} — لا يوجد اشتراك Push`
          );
        }

        if (
          subscription &&
          currentPermission === "granted"
        ) {
          await saveSubscription(
            subscription
          );

          setHasSubscription(true);
        } else {
          setHasSubscription(false);
        }
      } catch (error) {
        console.error(
          "Push status check error:",
          error
        );

        const errorMessage =
          error instanceof Error
            ? error.message
            : String(error);

        setMessage(
          `تعذر ربط التنبيهات: ${errorMessage}`
        );

        setDiagnostic(
          `حدث خطأ أثناء فحص Push: ${errorMessage}`
        );

        setHasSubscription(false);
      } finally {
        setChecking(false);
      }
    }

    checkPushStatus();
  }, []);

  async function enableNotifications() {
    if (!supported || loading) {
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      let result =
        Notification.permission;

      if (result === "default") {
        result =
          await Notification.requestPermission();

        setPermission(result);
      }

      if (result !== "granted") {
        if (result === "denied") {
          setMessage(
            "تم رفض التنبيهات من الجهاز."
          );

          setDiagnostic(
            "الإذن الحالي: denied"
          );
        }

        return;
      }

      const registration =
        await navigator.serviceWorker.ready;

      const publicKey =
        process.env
          .NEXT_PUBLIC_VAPID_PUBLIC_KEY;

      if (!publicKey) {
        throw new Error(
          "VAPID public key is missing"
        );
      }

      let subscription =
        await registration.pushManager
          .getSubscription();

      if (!subscription) {
        subscription =
          await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey:
              urlBase64ToUint8Array(
                publicKey
              ),
          });
      }

      await saveSubscription(
        subscription
      );

      setHasSubscription(true);

      setPermission(
        Notification.permission
      );

      setMessage(
        "✅ تم تفعيل التنبيهات على هذا الجهاز"
      );

      setDiagnostic(
        "الإذن: granted — يوجد اشتراك Push وتم حفظه"
      );
    } catch (error) {
      console.error(
        "Enable push notifications error:",
        error
      );

      const errorMessage =
        error instanceof Error
          ? error.message
          : String(error);

      setMessage(
        `تعذر تفعيل التنبيهات: ${errorMessage}`
      );

      setDiagnostic(
        `خطأ التفعيل: ${errorMessage}`
      );
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return null;
  }

  if (hasSubscription) {
    return null;
  }

  return (
    <div
      style={{
        position: "fixed",
        left: 18,
        bottom: 18,
        zIndex: 9999,
        maxWidth: 340,
        padding: 14,
        borderRadius: 14,
        border:
          "1px solid rgba(244,211,94,.38)",
        background: "#15171b",
        boxShadow:
          "0 12px 32px rgba(0,0,0,.35)",
        color: "#fff",
        direction: "rtl",
      }}
    >
      <div
        style={{
          fontSize: 14,
          fontWeight: 900,
          marginBottom: 8,
        }}
      >
        🔔 تنبيهات التداول الذهبي
      </div>

      <div
        style={{
          color: "#c7cbd1",
          fontSize: 12,
          lineHeight: 1.7,
          marginBottom: 10,
        }}
      >
        {message
          ? message
          : supported
            ? permission === "denied"
              ? "التنبيهات مرفوضة على هذا الجهاز."
              : permission === "granted"
                ? "الإذن موجود، لكن اشتراك Push غير مكتمل."
                : "فعّلي التنبيهات ليصلك إشعار عند الصفقات الجديدة وتحقيق الأهداف."
            : "هذا الجهاز لا يوفّر دعم Web Push في الوضع الحالي."}
      </div>

      <div
        style={{
          marginBottom: 10,
          padding: 9,
          borderRadius: 9,
          background:
            "rgba(255,255,255,.05)",
          border:
            "1px solid rgba(255,255,255,.08)",
          color: "#f4d35e",
          fontSize: 11,
          lineHeight: 1.7,
          wordBreak: "break-word",
        }}
      >
        التشخيص: {diagnostic || "غير متوفر"}
      </div>

      {supported &&
      permission !== "denied" ? (
        <button
          type="button"
          onClick={enableNotifications}
          disabled={loading}
          style={{
            width: "100%",
            minHeight: 42,
            borderRadius: 10,
            border:
              "1px solid #f4d35e",
            background: "#d8aa19",
            color: "#111",
            fontWeight: 1000,
            cursor: loading
              ? "not-allowed"
              : "pointer",
          }}
        >
          {loading
            ? "جارٍ التفعيل..."
            : permission === "granted"
              ? "🔔 إكمال تفعيل التنبيهات"
              : "🔔 تفعيل التنبيهات"}
        </button>
      ) : null}
    </div>
  );
}
