"use client";

import { useState } from "react";

export function TestPushButton() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function sendTest() {
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(
        "/api/push/test",
        {
          method: "POST",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setMessage(
          `❌ ${data.error || "فشل إرسال التنبيه"}`
        );
        return;
      }

      setMessage(
        `✅ تم الإرسال — نجح: ${
          data.sent || 0
        }، فشل: ${data.failed || 0}`
      );
    } catch {
      setMessage("❌ تعذر إرسال التنبيه");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        right: 18,
        bottom: 18,
        zIndex: 9999,
      }}
    >
      <button
        type="button"
        onClick={sendTest}
        disabled={loading}
        style={{
          padding: "12px 18px",
          borderRadius: 10,
          border: "1px solid #f4d35e",
          background: "#d8aa19",
          color: "#111",
          fontWeight: 900,
          cursor: loading
            ? "not-allowed"
            : "pointer",
        }}
      >
        {loading
          ? "جارٍ الإرسال..."
          : "🔔 اختبار التنبيه"}
      </button>

      {message ? (
        <div
          style={{
            marginTop: 8,
            padding: 8,
            borderRadius: 8,
            background: "#15171b",
            color: "#fff",
            fontSize: 12,
          }}
        >
          {message}
        </div>
      ) : null}
    </div>
  );
}
