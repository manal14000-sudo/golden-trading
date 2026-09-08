"use client";

import { useEffect, useState } from "react";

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

  /*
    بعد تسجيل الدخول قد تكون جلسة Supabase
    وصلت للواجهة قبل أن يصبح طلب الـ API
    قادرًا على قراءتها. نعيد المحاولة مرة واحدة
    فقط عند 401 أو 403.
  */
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
    let mounted = true;

    async function checkPushStatus() {
      const hasNotification =
        "Notification" in window;

      const hasServiceWorker =
        "serviceWorker" in navigator;

      const hasPushManager =
        "PushManager" in window;

      const isSupported =
        hasNotification &&
        hasServiceWorker &&
        hasPushManager;

      if (!mounted) {
        return;
      }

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
          await navigator.serviceWorker.ready;

        const subscription =
          await registration.pushManager
            .getSubscription();

        if (!mounted) {
          return;
        }

        /*
          أهم تعديل:
          إذا الجهاز لديه إذن + اشتراك Push موجود
          فالتنبيهات مفعلة على مستوى الجهاز بالفعل.

          لا نُظهر نافذة "إكمال التفعيل" لمجرد أن
          مزامنة الاشتراك مع السيرفر أعادت خطأ مؤقتًا.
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
            نحاول مزامنة الاشتراك مع السيرفر في الخلفية.
            فشل المزامنة لا يعيد فتح نافذة التفعيل
            للمستخدم الذي سبق تفعيل جهازه.
          */
          try {
            await saveSubscription(
              subscription
            );

            if (mounted) {
              setDiagnostic(
                "الإذن: granted — يوجد اشتراك Push وتمت مزامنته"
              );
            }
          } catch (error) {
            console.error(
              "Background push subscription sync error:",
              error
            );
          }

          return;
        }

        setHasSubscription(false);

        if (subscription) {
          setDiagnostic(
            `الإذن: ${currentPermission} — يوجد اشتراك Push`
          );
        } else {
          setDiagnostic(
            `الإذن: ${currentPermission} — لا يوجد اشتراك Push`
          );
        }
      } catch (error) {
        console.error(
          "Push status check error:",
          error
        );

        if (!mounted) {
          return;
        }

        const errorMessage =
          error instanceof Error
            ? error.message
            : String(error);

        setMessage(
          "تعذر فحص حالة التنبيهات حاليًا."
        );

        setDiagnostic(
          `حدث خطأ أثناء فحص Push: ${errorMessage}`
        );

        setHasSubscription(false);
      } finally {
        if (mounted) {
          setChecking(false);
        }
      }
    }

    checkPushStatus();

    return () => {
      mounted = false;
    };
  }, []);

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
        await navigator.serviceWorker.ready;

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
        بمجرد وجود الاشتراك محليًا نعرف أن الجهاز
        أصبح مشتركًا. بعدها نحفظه في قاعدة البيانات.
      */
      setHasSubscription(true);
      setPermission(
        Notification.permission
      );

      await saveSubscription(
        subscription
      );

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
        لو PushSubscription موجود فعليًا على الجهاز
        لا نعيد إظهار النافذة بسبب فشل API وحده.
      */
      try {
        const registration =
          await navigator.serviceWorker.ready;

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
        // نستخدم رسالة الخطأ الأصلية أدناه.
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

  if (checking) {
    return null;
  }

  if (hasSubscription) {
    return null;
  }

  return (
    <div
      style={{
        position: "fixed",
        left: 18,
        bottom: 18,
        zIndex: 9999,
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
                ? "الإذن موجود، لكن لا يوجد اشتراك Push على هذا الجهاز."
                : "فعّلي التنبيهات ليصلك إشعار عند الصفقات الجديدة وتحقيق الأهداف."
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

      {supported &&
      permission !== "denied" ? (
        <button
          type="button"
          onClick={enableNotifications}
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
            : permission === "granted"
              ? "🔔 إكمال تفعيل التنبيهات"
              : "🔔 تفعيل التنبيهات"}
        </button>
      ) : null}
    </div>
  );
}
