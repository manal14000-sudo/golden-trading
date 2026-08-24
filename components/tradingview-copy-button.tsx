"use client";

import { useState } from "react";

type Props = {
  text: string;
  label?: string;
  successLabel?: string;
  disabled?: boolean;
  fullWidth?: boolean;
};

export function TradingViewCopyButton({
  text,
  label = "📋 نسخ",
  successLabel = "✅ تم النسخ",
  disabled = false,
  fullWidth = false,
}: Props) {
  const [state, setState] = useState<
    "idle" | "copied" | "error"
  >("idle");

  async function copyText() {
    if (disabled || !text) return;

    try {
      if (
        navigator.clipboard &&
        window.isSecureContext
      ) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea =
          document.createElement("textarea");

        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        textarea.style.pointerEvents = "none";

        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();

        const ok =
          document.execCommand("copy");

        document.body.removeChild(textarea);

        if (!ok) {
          throw new Error("Copy failed");
        }
      }

      setState("copied");

      window.setTimeout(() => {
        setState("idle");
      }, 1600);
    } catch (error) {
      console.error(
        "TRADINGVIEW COPY ERROR:",
        error
      );

      setState("error");

      window.setTimeout(() => {
        setState("idle");
      }, 1800);
    }
  }

  const buttonText =
    state === "copied"
      ? successLabel
      : state === "error"
        ? "❌ تعذر النسخ"
        : label;

  return (
    <button
      type="button"
      className={
        state === "copied"
          ? "tv-copy-button copied"
          : "tv-copy-button"
      }
      onClick={copyText}
      disabled={disabled}
      style={
        fullWidth
          ? { width: "100%" }
          : undefined
      }
    >
      {buttonText}
    </button>
  );
}
