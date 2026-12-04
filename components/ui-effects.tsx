"use client";

/*
 * المؤثرات العامة للمنصة:
 * - صوت نقرة خفيف على الأزرار والروابط (يمكن إيقافه من الإعدادات).
 * - صوت ومؤثر بصري عند وصول تنبيه تحقق هدف.
 * - انتقال ناعم عند تغيير الصفحة.
 * كل شيء يحترم إعداد "تقليل الحركة" في الجهاز، ولا يغيّر أي بيانات.
 */

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  playSound,
  soundForAlertType,
  type SoundName,
} from "@/lib/ui/sound";

export const GT_ALERT_EVENT = "gt:alert";

export type GtAlertEventDetail = {
  alertType: string | null;
  title?: string | null;
};

export function emitPlatformAlert(
  detail: GtAlertEventDetail
) {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(
    new CustomEvent(GT_ALERT_EVENT, { detail })
  );
}

const CLICKABLE =
  'button, a[href], [role="button"], input[type="submit"], input[type="checkbox"], input[type="radio"], summary';

type Burst = {
  id: number;
  kind: SoundName;
  title: string | null;
};

export function UiEffects() {
  const pathname = usePathname();
  const firstPath = useRef(true);
  const [burst, setBurst] = useState<Burst | null>(null);

  // صوت النقر
  useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = event.target as Element | null;

      if (!target || !(target instanceof Element)) {
        return;
      }

      const el = target.closest(CLICKABLE);

      if (!el) {
        return;
      }

      if (
        el.closest("[data-no-sound]") ||
        (el as HTMLButtonElement).disabled ||
        el.getAttribute("aria-disabled") === "true"
      ) {
        return;
      }

      playSound("click");
    }

    document.addEventListener("click", onClick, {
      capture: true,
      passive: true,
    });

    return () => {
      document.removeEventListener("click", onClick, {
        capture: true,
      });
    };
  }, []);

  // تنبيهات الأهداف
  useEffect(() => {
    let hideTimer: number | undefined;

    function onAlert(event: Event) {
      const detail = (event as CustomEvent<GtAlertEventDetail>)
        .detail;

      const kind = soundForAlertType(
        detail?.alertType,
        detail?.title
      );

      playSound(kind);

      if (kind === "target" || kind === "allTargets") {
        window.clearTimeout(hideTimer);

        setBurst({
          id: Date.now(),
          kind,
          title: detail?.title || null,
        });

        hideTimer = window.setTimeout(
          () => setBurst(null),
          kind === "allTargets" ? 2600 : 1500
        );
      }
    }

    window.addEventListener(GT_ALERT_EVENT, onAlert);

    return () => {
      window.clearTimeout(hideTimer);
      window.removeEventListener(GT_ALERT_EVENT, onAlert);
    };
  }, []);

  // انتقال الصفحات
  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false;
      return;
    }

    const root = document.documentElement;

    root.classList.remove("gt-route-enter");
    // إعادة تشغيل الحركة
    void root.offsetWidth;
    root.classList.add("gt-route-enter");

    const timer = window.setTimeout(
      () => root.classList.remove("gt-route-enter"),
      600
    );

    return () => window.clearTimeout(timer);
  }, [pathname]);

  if (!burst) {
    return null;
  }

  return (
    <div
      key={burst.id}
      className={`gt-fx-burst gt-fx-${burst.kind}`}
      aria-hidden="true"
    >
      <div className="gt-fx-ring" />
      <div className="gt-fx-ring gt-fx-ring-2" />

      {burst.kind === "allTargets" ? (
        <>
          {Array.from({ length: 14 }).map((_, i) => (
            <span
              key={i}
              className="gt-fx-spark"
              style={
                {
                  "--gt-angle": `${(360 / 14) * i}deg`,
                  "--gt-delay": `${(i % 3) * 60}ms`,
                } as React.CSSProperties
              }
            />
          ))}
          <div className="gt-fx-badge">🏆</div>
        </>
      ) : (
        <div className="gt-fx-badge">✓</div>
      )}
    </div>
  );
}
