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
    background: "#15351f",
    color: "#7ff29c",
    border: "1px solid #2c7440",
  },
  danger: {
    background: "#351515",
    color: "#ff8a8a",
    border: "1px solid #733",
  },
  warning: {
    background: "#3b3012",
    color: "#ffd84d",
    border: "1px solid #75601f",
  },
  gold: {
    background: "#d8aa19",
    color: "#111",
    border: "1px solid #e3bd3f",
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
