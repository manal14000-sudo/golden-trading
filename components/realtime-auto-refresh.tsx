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

  const secondRefreshTimerRef =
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

    function clearRefreshTimers() {
      if (refreshTimerRef.current) {
        clearTimeout(
          refreshTimerRef.current
        );

        refreshTimerRef.current =
          null;
      }

      if (
        secondRefreshTimerRef.current
      ) {
        clearTimeout(
          secondRefreshTimerRef.current
        );

        secondRefreshTimerRef.current =
          null;
      }
    }

    function scheduleRefresh(
      table: string
    ) {
      if (
        typeof document !== "undefined" &&
        document.visibilityState !==
          "visible"
      ) {
        return;
      }

      /*
        أي حدث جديد يلغي المؤقت السابق.

        بهذه الطريقة إذا وصل أكثر من UPDATE
        متقارب جدًا، لا نعمل Refresh على أول
        تغيير ونفقد التغيير الأخير.

        ننتظر حتى تهدأ الأحداث ثم نحدث الصفحة.
      */
      if (refreshTimerRef.current) {
        clearTimeout(
          refreshTimerRef.current
        );
      }

      refreshTimerRef.current =
        setTimeout(() => {
          router.refresh();

          refreshTimerRef.current =
            null;

          /*
            جدول نخبة الشركات قد يحتوي على
            أكثر من حقل يتغير في نفس عملية
            التعديل.

            نعمل Refresh احتياطي ثاني بعد
            لحظة قصيرة لضمان ظهور آخر نسخة
            من:
            - نشاط الأوبشن
            - التذبذب
            - الملاحظة
            - حالة الظهور
            - الترتيب
            - اللوقو
          */
          if (
            table ===
            "elite_companies"
          ) {
            if (
              secondRefreshTimerRef.current
            ) {
              clearTimeout(
                secondRefreshTimerRef.current
              );
            }

            secondRefreshTimerRef.current =
              setTimeout(() => {
                router.refresh();

                secondRefreshTimerRef.current =
                  null;
              }, 1000);
          }
        }, 650);
    }

    const channels =
      tables.map((table) =>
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
              scheduleRefresh(
                table
              );
            }
          )
          .subscribe()
      );

    /*
      إذا رجعت المتدربة للتبويب
      بعد أن كان في الخلفية،
      نعمل Refresh مباشرة.

      هذا مهم لأن المتصفح قد يوقف
      أو يؤخر بعض أحداث Realtime
      عندما تكون الصفحة غير ظاهرة.
    */
    function handleVisibilityChange() {
      if (
        document.visibilityState ===
        "visible"
      ) {
        router.refresh();
      }
    }

    /*
      كذلك عند الرجوع للنافذة
      أو الضغط عليها مرة أخرى.
    */
    function handleFocus() {
      router.refresh();
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    window.addEventListener(
      "focus",
      handleFocus
    );

    return () => {
      clearRefreshTimers();

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      window.removeEventListener(
        "focus",
        handleFocus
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
    tables.join("|"),
  ]);

  return null;
}
