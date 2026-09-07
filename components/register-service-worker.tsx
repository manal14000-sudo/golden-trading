"use client";

import { useEffect } from "react";

export function RegisterServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }

    const registerServiceWorker = async () => {
      try {
        const registration =
          await navigator.serviceWorker.register("/sw.js", {
            scope: "/",
          });

        console.log(
          "Service Worker registered:",
          registration.scope
        );
      } catch (error) {
        console.error(
          "Service Worker registration failed:",
          error
        );
      }
    };

    registerServiceWorker();
  }, []);

  return null;
}
