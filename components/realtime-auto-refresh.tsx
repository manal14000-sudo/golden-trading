"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

type Props = {
  tables?: string[];
};

const DEFAULT_TABLES = [
  "trades",
  "watchlist_items",
  "market_zones",
  "elite_companies",
];

export function RealtimeAutoRefresh({
  tables = DEFAULT_TABLES,
}: Props) {
  const router = useRouter();

  const refreshTimerRef =
    useRef<ReturnType<typeof setTimeout> | null>(
      null
    );

  const lastRefreshRef = useRef(0);

  useEffect(() => {
    const supabase =
      createBrowserClient(
        process.env
          .NEXT_PUBLIC_SUPABASE_URL!,
        process.env
          .NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      );

    function scheduleRefresh() {
      if (
        typeof document !== "undefined" &&
        document.visibilityState !== "visible"
      ) {
        return;
      }

      const now = Date.now();

      if (
        now - lastRefreshRef.current <
        1200
      ) {
        return;
      }

      if (refreshTimerRef.current) {
        clearTimeout(
          refreshTimerRef.current
        );
      }

      refreshTimerRef.current =
        setTimeout(() => {
          lastRefreshRef.current =
            Date.now();

          router.refresh();

          refreshTimerRef.current =
            null;
        }, 500);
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

    return () => {
      if (
        refreshTimerRef.current
      ) {
        clearTimeout(
          refreshTimerRef.current
        );
      }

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
    tables.join("|"),
  ]);

  return null;
}
