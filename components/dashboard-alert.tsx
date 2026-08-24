"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type DashboardAlertProps = {
  alertId: string;
  title?: string | null;
  message: string;
  symbol?: string | null;
  price?: number | null;
  alertTypeLabel?: string | null;
  href: string;
  hrefLabel?: string;
};

export function DashboardAlert({
  alertId,
  title,
  message,
  symbol,
  price,
  alertTypeLabel,
  href,
  hrefLabel = "عرض التنبيهات",
}: DashboardAlertProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const key = `golden-trading-dismissed-alert:${alertId}`;
    const dismissed = window.localStorage.getItem(key) === "1";
    setVisible(!dismissed);
  }, [alertId]);

  function dismiss() {
    const key = `golden-trading-dismissed-alert:${alertId}`;
    window.localStorage.setItem(key, "1");
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="platform-alert-banner" role="alert">
      <div className="platform-alert-icon" aria-hidden="true">
        🔴
      </div>

      <div className="platform-alert-content">
        <div className="platform-alert-heading">
          <strong>
            {title || "تنبيه عاجل"}
          </strong>

          {alertTypeLabel ? (
            <span className="platform-alert-type">
              {alertTypeLabel}
            </span>
          ) : null}
        </div>

        <div className="platform-alert-message">
          {symbol ? (
            <span className="platform-alert-symbol">
              {symbol}
            </span>
          ) : null}

          <span>{message}</span>

          {price !== null &&
          price !== undefined ? (
            <span className="platform-alert-price">
              السعر: {price}
            </span>
          ) : null}
        </div>
      </div>

      <div className="platform-alert-actions">
        <Link
          href={href}
          className="platform-alert-link"
        >
          {hrefLabel}
        </Link>

        <button
          type="button"
          className="platform-alert-close"
          onClick={dismiss}
          aria-label="إغلاق التنبيه"
          title="إغلاق التنبيه"
        >
          ×
        </button>
      </div>

      <style jsx>{`
        .platform-alert-banner {
          display: grid;
          grid-template-columns:
            auto minmax(0, 1fr) auto;
          align-items: center;
          gap: 12px;
          min-height: 64px;
          padding: 12px 14px;
          box-sizing: border-box;
          border-radius: 14px;
          border: 1px solid rgba(255, 92, 92, .55);
          background:
            linear-gradient(
              90deg,
              rgba(91, 24, 29, .96),
              rgba(48, 17, 21, .96)
            );
          box-shadow:
            0 12px 28px rgba(0,0,0,.20),
            inset 0 0 22px rgba(255,75,75,.035);
        }

        .platform-alert-icon {
          font-size: 20px;
          line-height: 1;
        }

        .platform-alert-content {
          min-width: 0;
        }

        .platform-alert-heading {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          margin-bottom: 5px;
        }

        .platform-alert-heading strong {
          color: #ff8b92;
          font-size: 15px;
          font-weight: 1000;
        }

        .platform-alert-type {
          padding: 3px 7px;
          border-radius: 999px;
          color: #ffd9dc;
          background: rgba(255,255,255,.06);
          border: 1px solid rgba(255,255,255,.10);
          font-size: 10px;
          font-weight: 900;
        }

        .platform-alert-message {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          color: #fff2f2;
          font-size: 13px;
          font-weight: 850;
          line-height: 1.7;
        }

        .platform-alert-symbol {
          color: #fff;
          font-weight: 1000;
          direction: ltr;
        }

        .platform-alert-price {
          color: #ffd1d5;
          font-weight: 1000;
        }

        .platform-alert-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .platform-alert-link {
          color: #f4d35e;
          text-decoration: none;
          font-size: 11px;
          font-weight: 1000;
          white-space: nowrap;
          padding: 7px 10px;
          border-radius: 8px;
          border: 1px solid rgba(244,211,94,.30);
          background: rgba(216,170,25,.065);
          transition:
            background .18s ease,
            border-color .18s ease,
            transform .12s ease;
        }

        .platform-alert-link:hover {
          background: rgba(216,170,25,.13);
          border-color: rgba(244,211,94,.62);
          transform: translateY(-1px);
        }

        .platform-alert-close {
          width: 34px;
          height: 34px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 9px;
          border: 1px solid rgba(255,130,137,.36);
          background: rgba(255,255,255,.04);
          color: #ffb0b5;
          font-size: 22px;
          line-height: 1;
          cursor: pointer;
          transition:
            background .18s ease,
            color .18s ease,
            transform .12s ease;
        }

        .platform-alert-close:hover {
          background: rgba(255,100,110,.12);
          color: #fff;
        }

        .platform-alert-close:active {
          transform: scale(.94);
        }

        @media (max-width: 700px) {
          .platform-alert-banner {
            grid-template-columns:
              auto minmax(0, 1fr);
            align-items: start;
          }

          .platform-alert-actions {
            grid-column: 1 / -1;
            width: 100%;
            justify-content: space-between;
          }
        }
      `}</style>
    </div>
  );
}
