"use client";

import { useEffect } from "react";

export function AppMode() {
  useEffect(() => {
    const isStandalone =
      window.matchMedia(
        "(display-mode: standalone)"
      ).matches ||
      (
        window.navigator as Navigator & {
          standalone?: boolean;
        }
      ).standalone === true;

    document.documentElement.dataset.appMode =
      isStandalone
        ? "standalone"
        : "browser";
  }, []);

  return null;
}
