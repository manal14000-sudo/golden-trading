"use client";

import { useEffect, useState } from "react";

export function EnableNotifications() {
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] =
    useState<NotificationPermission>("default");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const isSupported =
      "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window;

    setSupported(isSupported);

    if (isSupported) {
      setPermission(Notification.permission);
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

      if (result === "granted") {
        setMessage("✅ تم السماح بالتنبيهات");
      } else if (result === "denied") {
        setMessage(
          "تم رفض التنبيهات من إعدادات الجهاز."
        );
      }
    } catch (error) {
      console.error(
        "Notification permission error:",
        error
      );

      setMessage(
        "تعذر تفعيل التنبيهات على هذا الجهاز."
      );
    } finally {
      setLoading(false);
    }
  }

  if (!supported) {
    return null;
  }

  if (permission === "granted") {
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
        border: "1px solid rgba(244,211,94,.38)",
        background: "#15171b",
        boxShadow: "0 12px 32px rgba(0,0,0,.35)",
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
