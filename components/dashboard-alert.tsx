"use client";

import { useState } from "react";

type DashboardAlertProps = {
  title?: string;
  message: string;
};

export function DashboardAlert({
  title = "تنبيه التداول الذهبي",
  message,
}: DashboardAlertProps) {
  const [visible, setVisible] =
    useState(true);

  if (!visible) {
    return null;
  }

  return (
    <div className="academy-alert">
      <span>🔔</span>

      <div style={{ flex: 1 }}>
        <strong>{title}</strong>
        <div
          style={{
            marginTop: 3,
            fontSize: 13,
          }}
        >
          {message}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setVisible(false)}
        aria-label="إغلاق التنبيه"
        title="إغلاق التنبيه"
        style={{
          border: 0,
          background: "transparent",
          color: "#c8ccd3",
          cursor: "pointer",
          fontSize: 18,
          lineHeight: 1,
          padding: 4,
        }}
      >
        ×
      </button>
    </div>
  );
}
