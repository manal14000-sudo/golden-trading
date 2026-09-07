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

  const rawData = window.atob(base64);

  return Uint8Array.from(
    [...rawData].map(
      (char) => char.charCodeAt(0)
    )
  );
}

export function EnableNotifications() {
  const [supported, setSupported] =
    useState(false);

  const [permission, setPermission] =
    useState<NotificationPermission>(
      "default"
    );

  const [loading, setLoading] =
    useState(false);

  const [message, setMessage] =
    useState("");

  useEffect(() => {
    const isSupported =
      "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window;

    setSupported(isSupported);

    if (isSupported) {
      setPermission(
        Notification.permission
      );
    }
  }, []);

  async function enableNotifications() {
    if (!supported || loading) {
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const result =
        await Notification.requestPermission();

      setPermission(result);

      if (result !== "granted") {
        if (result === "denied") {
          setMessage(
            "تم رفض التنبيهات من إعدادات الجهاز."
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
        throw new Error(
          "Failed to save push subscription"
        );
      }

      setMessage(
        "✅ تم تفعيل التنبيهات على هذا الجهاز"
      );
    } catch (error) {
      console.error(
        "Enable push notifications error:",
        error
      );

      setMessage(
        "تعذر تفعيل التنبيهات. حاولي مرة أخرى."
      );
    } finally {
      setLoading(false);
    }
  }

  if (!supported) {
    return null;
  }

  if (
    permission === "granted" &&
    message === ""
  ) {
    return null;
  }

  return (
    <div
      style={{
        position: "fixed",
        left: 18,
        bottom: 18,
        zIndex: 9999,
        maxWidth: 320,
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
        فعّلي التنبيهات ليصلك إشعار عند
        الصفقات الجديدة وتحقيق الأهداف.
      </div>

      <button
        type="button"
        onClick={enableNotifications}
        disabled={loading}
        style={{
          width: "100%",
          minHeight: 42,
          borderRadius: 10,
          border: "1px solid #f4d35e",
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
          : "🔔 تفعيل التنبيهات"}
      </button>

      {message ? (
        <div
          style={{
            marginTop: 8,
            fontSize: 11,
            color: "#d7d9de",
          }}
        >
          {message}
        </div>
      ) : null}
    </div>
  );
}
