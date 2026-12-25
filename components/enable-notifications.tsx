"use client";

import { useCallback, useEffect, useState } from "react";

function urlBase64ToUint8Array(
  base64String: string
) {
  const padding =
    "=".repeat(
      (4 - (base64String.length % 4)) % 4
    );

  const base64 =
    (base64String + padding)
      .replace(/-/g, "+")
      .replace(/_/g, "/");

  const rawData =
    window.atob(base64);

  return Uint8Array.from(
    [...rawData].map(
      (char) => char.charCodeAt(0)
    )
  );
}

function delay(ms: number) {
  return new Promise<void>(
    (resolve) => window.setTimeout(resolve, ms)
  );
}

function isStandaloneApp() {
  if (typeof window === "undefined") {
    return false;
  }

  const navigatorWithStandalone =
    window.navigator as Navigator & {
      standalone?: boolean;
    };

  const displayModeStandalone =
    typeof window.matchMedia === "function" &&
    window.matchMedia(
      "(display-mode: standalone)"
    ).matches;

  const iosStandalone =
    navigatorWithStandalone.standalone === true;

  const appModeDataset =
    document.documentElement.dataset.appMode ===
    "standalone";

  return (
    displayModeStandalone ||
    iosStandalone ||
    appModeDataset
  );
}

async function getReadyRegistration() {
  /*
    على الأجهزة الجديدة قد يكون Service Worker
    لم يكتمل تسجيله بعد عند أول فتح للتطبيق.
    لذلك نتأكد من وجود التسجيل قبل فحص Push.
  */
  let registration =
    await navigator.serviceWorker.getRegistration(
      "/"
    );

  if (!registration) {
    registration =
      await navigator.serviceWorker.register(
        "/sw.js",
        {
          scope: "/",
        }
      );
  }

  if (
    registration.active
  ) {
    return registration;
  }

  return navigator.serviceWorker.ready;
}

async function saveSubscription(
  subscription: PushSubscription,
  retry = true
) {
  const response = await fetch(
    "/api/push/subscribe",
    {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: {
        "Content-Type":
          "application/json",
      },
      body: JSON.stringify(
        subscription.toJSON()
      ),
    }
  );

  if (response.ok) {
    return;
  }

  const responseText =
    await response.text();

  if (
    retry &&
    (response.status === 401 ||
      response.status === 403)
  ) {
    await delay(900);

    return saveSubscription(
      subscription,
      false
    );
  }

  throw new Error(
    responseText ||
      "Failed to save push subscription"
  );
}

export function EnableNotifications() {
  const [appModeReady, setAppModeReady] =
    useState(false);

  const [standalone, setStandalone] =
    useState(false);

  const [supported, setSupported] =
    useState(false);

  const [permission, setPermission] =
    useState<NotificationPermission>(
      "default"
    );

  const [hasSubscription, setHasSubscription] =
    useState(false);

  const [checking, setChecking] =
    useState(true);

  const [loading, setLoading] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [diagnostic, setDiagnostic] =
    useState("");

  useEffect(() => {
    let cancelled = false;

    const mediaQuery =
      window.matchMedia(
        "(display-mode: standalone)"
      );

    const detectMode = () => {
      if (cancelled) {
        return;
      }

      setStandalone(
        isStandaloneApp()
      );
      setAppModeReady(true);
    };

    detectMode();

    /*
      نعيد الفحص بعد لحظات قصيرة لأن AppMode
      قد يكتب data-app-mode بعد تركيب هذا المكوّن.
      هذا مهم خصوصًا في iPhone عند أول فتح من الأيقونة.
    */
    const timer1 =
      window.setTimeout(detectMode, 250);
    const timer2 =
      window.setTimeout(detectMode, 1000);

    const handleVisibility = () => {
      if (
        document.visibilityState === "visible"
      ) {
        detectMode();
      }
    };

    window.addEventListener(
      "focus",
      detectMode
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    if (
      typeof mediaQuery.addEventListener ===
      "function"
    ) {
      mediaQuery.addEventListener(
        "change",
        detectMode
      );
    }

    return () => {
      cancelled = true;

      window.clearTimeout(timer1);
      window.clearTimeout(timer2);

      window.removeEventListener(
        "focus",
        detectMode
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );

      if (
        typeof mediaQuery.removeEventListener ===
        "function"
      ) {
        mediaQuery.removeEventListener(
          "change",
          detectMode
        );
      }
    };
  }, []);

  const checkPushStatus =
    useCallback(async () => {
      const hasNotification =
        "Notification" in window;

      const hasServiceWorker =
        "serviceWorker" in navigator;

      const hasPushManager =
        "PushManager" in window ||
        (
          typeof ServiceWorkerRegistration !==
            "undefined" &&
          "pushManager" in
            ServiceWorkerRegistration.prototype
        );

      const isSupported =
        hasNotification &&
        hasServiceWorker &&
        hasPushManager;

      setSupported(isSupported);

      if (!isSupported) {
        const missing: string[] = [];

        if (!hasNotification) {
          missing.push("Notification");
        }

        if (!hasServiceWorker) {
          missing.push("Service Worker");
        }

        if (!hasPushManager) {
          missing.push("PushManager");
        }

        setHasSubscription(false);

        setDiagnostic(
          `غير مدعوم حاليًا على هذا الجهاز: ${missing.join(
            " + "
          )}`
        );

        setChecking(false);
        return;
      }

      const currentPermission =
        Notification.permission;

      setPermission(currentPermission);

      try {
        const registration =
          await getReadyRegistration();

        const subscription =
          await registration.pushManager
            .getSubscription();

        /*
          القاعدة الأساسية:
          1) يوجد اشتراك + الإذن granted => الجهاز مفعّل، لا نظهر النافذة.
          2) لا يوجد اشتراك => جهاز جديد، نظهر نافذة التفعيل.
          3) يوجد اشتراك لكن الإذن ليس granted => لا نعتبره مفعلاً.
        */
        if (
          subscription &&
          currentPermission === "granted"
        ) {
          setHasSubscription(true);
          setMessage("");

          setDiagnostic(
            "الإذن: granted — يوجد اشتراك Push على هذا الجهاز"
          );

          setChecking(false);

          /*
            مزامنة صامتة مع السيرفر.
            لو فشلت مؤقتًا لا نزعج المستخدم
            ولا نعيد إظهار نافذة التفعيل.
          */
          try {
            await saveSubscription(
              subscription
            );

            setDiagnostic(
              "الإذن: granted — يوجد اشتراك Push وتمت مزامنته"
            );
          } catch (error) {
            console.error(
              "Background push subscription sync error:",
              error
            );
          }

          return;
        }

        /*
          مهم جدًا للأجهزة الجديدة:
          إذا لم نجد PushSubscription محليًا،
          لا نخفي المكوّن مهما كانت حالة الإذن.
        */
        setHasSubscription(false);
        setMessage("");

        if (!subscription) {
          setDiagnostic(
            currentPermission === "granted"
              ? "الإذن: granted — لا يوجد اشتراك Push على هذا الجهاز الجديد"
              : `الإذن: ${currentPermission} — لا يوجد اشتراك Push`
          );
        } else {
          setDiagnostic(
            `الإذن: ${currentPermission} — يوجد اشتراك Push لكن الإذن غير مكتمل`
          );
        }
      } catch (error) {
        console.error(
          "Push status check error:",
          error
        );

        const errorMessage =
          error instanceof Error
            ? error.message
            : String(error);

        /*
          لا نخفي نافذة التفعيل عند فشل الفحص
          على جهاز جديد.
        */
        setHasSubscription(false);

        setMessage(
          "تعذر فحص حالة التنبيهات حاليًا. يمكنك محاولة تفعيلها من الزر أدناه."
        );

        setDiagnostic(
          `حدث خطأ أثناء فحص Push: ${errorMessage}`
        );
      } finally {
        setChecking(false);
      }
    }, []);

  useEffect(() => {
    let cancelled = false;

    async function runCheck() {
      if (cancelled) {
        return;
      }

      await checkPushStatus();
    }

    runCheck();

    /*
      نعيد الفحص عند الرجوع للتطبيق.
      هذا مهم خصوصًا بعد أول تثبيت أو بعد
      تغيير صلاحية الإشعارات من إعدادات الجهاز.
    */
    const handleFocus = () => {
      runCheck();
    };

    const handleVisibility = () => {
      if (
        document.visibilityState ===
        "visible"
      ) {
        runCheck();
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
      cancelled = true;

      window.removeEventListener(
        "focus",
        handleFocus
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );
    };
  }, [checkPushStatus]);

  async function enableNotifications() {
    if (!supported || loading) {
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      let result =
        Notification.permission;

      if (result === "default") {
        result =
          await Notification.requestPermission();

        setPermission(result);
      }

      if (result !== "granted") {
        setHasSubscription(false);

        if (result === "denied") {
          setMessage(
            "تم رفض التنبيهات من الجهاز."
          );

          setDiagnostic(
            "الإذن الحالي: denied"
          );
        }

        return;
      }

      const registration =
        await getReadyRegistration();

      const publicKey =
        process.env
          .NEXT_PUBLIC_VAPID_PUBLIC_KEY;

      if (!publicKey) {
        throw new Error(
          "VAPID public key is missing"
        );
      }

      let subscription =
        await registration.pushManager
          .getSubscription();

      if (!subscription) {
        subscription =
          await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey:
              urlBase64ToUint8Array(
                publicKey
              ),
          });
      }

      /*
        لا نعتبر العملية مكتملة للمستخدم الجديد
        إلا بعد وجود PushSubscription فعلي.
      */
      if (!subscription) {
        throw new Error(
          "تعذر إنشاء اشتراك Push على هذا الجهاز"
        );
      }

      setPermission(
        Notification.permission
      );

      /*
        نحفظ الاشتراك في السيرفر أولًا.
        إذا نجح الحفظ نغلق نافذة التفعيل.
      */
      await saveSubscription(
        subscription
      );

      setHasSubscription(true);

      setMessage(
        "✅ تم تفعيل التنبيهات على هذا الجهاز"
      );

      setDiagnostic(
        "الإذن: granted — يوجد اشتراك Push وتم حفظه"
      );
    } catch (error) {
      console.error(
        "Enable push notifications error:",
        error
      );

      const errorMessage =
        error instanceof Error
          ? error.message
          : String(error);

      /*
        إذا كان الاشتراك موجودًا بالفعل والجهاز
        سبق تفعيله، لا نعيد إظهار النافذة بسبب
        خطأ مزامنة مؤقت.
      */
      try {
        const registration =
          await getReadyRegistration();

        const existingSubscription =
          await registration.pushManager
            .getSubscription();

        if (
          existingSubscription &&
          Notification.permission ===
            "granted"
        ) {
          setHasSubscription(true);
          setMessage("");

          setDiagnostic(
            "الإذن: granted — اشتراك Push موجود على الجهاز"
          );

          return;
        }
      } catch {
        // نستعمل الخطأ الأصلي أدناه.
      }

      setHasSubscription(false);

      setMessage(
        `تعذر تفعيل التنبيهات: ${errorMessage}`
      );

      setDiagnostic(
        `خطأ التفعيل: ${errorMessage}`
      );
    } finally {
      setLoading(false);
    }
  }

  /*
    مهم:
    - المتصفح العادي: لا نظهر أي زر أو نافذة تنبيهات.
    - التطبيق المثبت من الأيقونة: نظهر التفعيل إذا لم يوجد اشتراك.
    - الجهاز المفعّل سابقًا: نخفي النافذة.
  */
  if (
    !appModeReady ||
    !standalone ||
    checking ||
    hasSubscription
  ) {
    return null;
  }

  return (
    <div
      style={{
        position: "fixed",
        left: 18,
        bottom: 18,
        zIndex: 9999,
        width: "calc(100% - 36px)",
        maxWidth: 340,
        padding: 14,
        borderRadius: 14,
        border:
          "1px solid rgba(244,211,94,.38)",
        background: "#15171b",
        boxShadow:
          "0 12px 32px rgba(0,0,0,.35)",
        color: "#fff",
        direction: "rtl",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          fontSize: 14,
          fontWeight: 900,
          marginBottom: 8,
        }}
      >
        🔔 تنبيهات التداول الذهبي
      </div>

      <div
        style={{
          color: "#c7cbd1",
          fontSize: 12,
          lineHeight: 1.7,
          marginBottom: 10,
        }}
      >
        {message
          ? message
          : supported
            ? permission === "denied"
              ? "التنبيهات مرفوضة على هذا الجهاز."
              : permission === "granted"
                ? "هذا جهاز جديد ولم يكتمل اشتراك التنبيهات بعد. يُرجى الضغط على «إكمال تفعيل التنبيهات»."
                : "عند تفعيل التنبيهات يصلك إشعار عند الصفقات الجديدة وتحقيق الأهداف."
            : "هذا الجهاز لا يوفّر دعم Web Push في الوضع الحالي."}
      </div>

      <div
        style={{
          marginBottom: 10,
          padding: 9,
          borderRadius: 9,
          background:
            "rgba(255,255,255,.05)",
          border:
            "1px solid rgba(255,255,255,.08)",
          color: "#f4d35e",
          fontSize: 11,
          lineHeight: 1.7,
          wordBreak: "break-word",
        }}
      >
        التشخيص: {diagnostic || "غير متوفر"}
      </div>

      {permission !== "denied" ? (
        <button
          type="button"
          onClick={
            supported
              ? enableNotifications
              : checkPushStatus
          }
          disabled={loading}
          style={{
            width: "100%",
            minHeight: 42,
            borderRadius: 10,
            border:
              "1px solid #f4d35e",
            background: "#d8aa19",
            color: "#111",
            fontWeight: 1000,
            cursor: loading
              ? "not-allowed"
              : "pointer",
          }}
        >
          {loading
            ? "جارٍ التفعيل..."
            : !supported
              ? "🔄 إعادة فحص دعم التنبيهات"
              : permission === "granted"
                ? "🔔 إكمال تفعيل التنبيهات"
                : "🔔 تفعيل التنبيهات"}
        </button>
      ) : null}
    </div>
  );
}
