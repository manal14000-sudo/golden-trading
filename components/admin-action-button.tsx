"use client";

import type { CSSProperties, ReactNode } from "react";
import { useFormStatus } from "react-dom";

type ButtonVariant =
  | "success"
  | "danger"
  | "warning"
  | "gold";

type AdminActionButtonProps = {
  children: ReactNode;
  pendingText: string;
  variant?: ButtonVariant;
  fullWidth?: boolean;
  style?: CSSProperties;
};

const variantStyles: Record<ButtonVariant, CSSProperties> = {
  success: {
    background: "#10271d",
    color: "#8fd8ad",
    border: "1px solid #285b42",
    boxShadow: "inset 0 0 0 1px rgba(143,216,173,.03)",
  },

  danger: {
    background: "#2a1518",
    color: "#e9a2a8",
    border: "1px solid #66343a",
    boxShadow: "inset 0 0 0 1px rgba(233,162,168,.025)",
  },

  warning: {
    background: "#282015",
    color: "#c9ad73",
    border: "1px solid #5c4a2a",
    boxShadow: "inset 0 0 0 1px rgba(201,173,115,.025)",
  },

  gold: {
    background: "#2b2415",
    color: "#d7bc72",
    border: "1px solid #6b582e",
    boxShadow: "inset 0 0 0 1px rgba(215,188,114,.03)",
  },
};

export function AdminActionButton({
  children,
  pendingText,
  variant = "gold",
  fullWidth = false,
  style,
}: AdminActionButtonProps) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className={`admin-action-button${pending ? " is-pending" : ""}`}
      style={{
        ...variantStyles[variant],
        width: fullWidth ? "100%" : undefined,
        borderRadius: 8,
        padding: "7px 11px",
        fontWeight: 700,
        cursor: pending ? "not-allowed" : "pointer",
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {pending ? pendingText : children}
    </button>
  );
}
