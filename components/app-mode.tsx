"use client";

import { useEffect, useState } from "react";

export function AppMode() {
  const [isApp, setIsApp] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    setIsApp(standalone);

    document.documentElement.dataset.appMode = standalone
      ? "standalone"
      : "browser";
  }, []);

  return null;
}
