"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

type Props = {
  tables?: string[];
  fallbackMs?: number;
};

export function RealtimeAutoRefresh({
  tables = [
    "alerts",
    "trades",
    "watchlist_items",
    "market_zones",
  ],
  fallbackMs = 30000,
}: Props) {
  const router = useRouter();

  const refreshTimerRef =
    useRef<ReturnType<typeof setTimeout> | null>(
      null
    );

  useEffect(() => {
    const supabase =
      createBrowserClient(
        process.env
          .NEXT_PUBLIC_SUPABASE_URL!,
        process.env
          .NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      );

    function scheduleRefresh() {
      if (refreshTimerRef.current) {
        clearTimeout(
          refreshTimerRef.current
        );
      }

      refreshTimerRef.current =
        setTimeout(() => {
          router.refresh();
        }, 250);
    }

    const channels = tables.map(
      (table) =>
        supabase
          .channel(
            `auto-refresh-${table}`
          )
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table,
            },
            () => {
              scheduleRefresh();
            }
          )
          .subscribe()
    );

    const fallbackInterval =
      window.setInterval(() => {
        router.refresh();
      }, fallbackMs);

    const handleFocus = () => {
      router.refresh();
    };

    const handleVisibility = () => {
      if (
        document.visibilityState ===
        "visible"
      ) {
        router.refresh();
      }
    };

    window.addEventListener(
      "focus",
      handleFocus
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    return () => {
      if (
        refreshTimerRef.current
      ) {
        clearTimeout(
          refreshTimerRef.current
        );
      }

      window.clearInterval(
        fallbackInterval
      );

      window.removeEventListener(
        "focus",
        handleFocus
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );

      channels.forEach(
        (channel) => {
          supabase.removeChannel(
            channel
          );
        }
      );
    };
  }, [
    router,
    fallbackMs,
    tables.join("|"),
  ]);

  return null;
}
