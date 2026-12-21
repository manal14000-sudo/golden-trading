"use client";

import { useEffect, useState } from "react";

/*
  بطاقة «ثبّتي التطبيق»:
  - تظهر في المتصفح فقط، وتختفي داخل التطبيق المثبّت.
  - أندرويد وكروم وإيدج: زر تثبيت بنقرة واحدة (beforeinstallprompt).
  - آيفون وآيباد: خطوات Safari القصيرة، لأن iOS لا يسمح بالتثبيت بنقرة.
  - بعد التثبيت تظهر بطاقة تفعيل التنبيهات الموجودة داخل التطبيق.
*/

const DISMISS_KEY = "gt_install_card_dismissed_at";
const DISMISS_DAYS = 7;

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
  }>;
};

function isStandaloneApp() {
  const navigatorWithStandalone =
    window.navigator as Navigator & {
      standalone?: boolean;
    };

  return (
    (typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)")
        .matches) ||
    navigatorWithStandalone.standalone === true
  );
}

function isIosDevice() {
  const ua = window.navigator.userAgent;

  return (
    /iphone|ipad|ipod/i.test(ua) ||
    (/macintosh/i.test(ua) &&
      window.navigator.maxTouchPoints > 1)
  );
}

function wasDismissedRecently() {
  try {
    const raw =
      window.localStorage.getItem(DISMISS_KEY);

    if (!raw) return false;

    const at = Number(raw);

    return (
      Number.isFinite(at) &&
      Date.now() - at <
        DISMISS_DAYS * 24 * 60 * 60 * 1000
    );
  } catch {
    return false;
  }
}

function ShareIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{
        verticalAlign: "-2px",
        margin: "0 2px",
      }}
    >
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" />
    </svg>
  );
}

export function InstallAppCard() {
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(false);
  const [ios, setIos] = useState(false);
  const [promptEvent, setPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] =
    useState(false);

  useEffect(() => {
    if (isStandaloneApp() || wasDismissedRecently()) {
      setReady(true);
      return;
    }

    const iosDevice = isIosDevice();
    setIos(iosDevice);

    if (iosDevice) {
      setVisible(true);
    }

    const handlePrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(
        event as BeforeInstallPromptEvent
      );
      setVisible(true);
    };

    const handleInstalled = () => {
      setPromptEvent(null);
      setVisible(false);
    };

    window.addEventListener(
      "beforeinstallprompt",
      handlePrompt
    );
    window.addEventListener(
      "appinstalled",
      handleInstalled
    );

    setReady(true);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handlePrompt
      );
      window.removeEventListener(
        "appinstalled",
        handleInstalled
      );
    };
  }, []);

  function dismiss() {
    try {
      window.localStorage.setItem(
        DISMISS_KEY,
        String(Date.now())
      );
    } catch {
      // التخزين غير متاح: نخفيها لهذه الزيارة فقط
    }

    setVisible(false);
  }

  async function install() {
    if (!promptEvent || installing) return;

    setInstalling(true);

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;

      if (choice.outcome === "accepted") {
        setVisible(false);
      }
    } catch (error) {
      console.error("Install prompt error:", error);
    } finally {
      // الحدث يُستخدم مرة واحدة فقط
      setPromptEvent(null);
      setInstalling(false);
    }
  }

  if (!ready || !visible) return null;
  if (!ios && !promptEvent) return null;

  return (
    <div
      role="dialog"
      aria-label="تثبيت تطبيق التداول الذهبي"
      style={{
        position: "fixed",
        left: 18,
        bottom: 18,
        zIndex: 9998,
        width: "calc(100% - 36px)",
        maxWidth: 340,
        padding: 14,
        borderRadius: 14,
        border: "1px solid rgba(244,211,94,.38)",
        background: "#15171b",
        boxShadow: "0 12px 32px rgba(0,0,0,.35)",
        color: "#fff",
        direction: "rtl",
        boxSizing: "border-box",
      }}
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="إغلاق"
        style={{
          position: "absolute",
          top: 8,
          left: 8,
          width: 28,
          height: 28,
          borderRadius: 8,
          border: "none",
          background: "transparent",
          color: "#9aa0a8",
          fontSize: 16,
          cursor: "pointer",
        }}
      >
        ✕
      </button>

      <div
        style={{
          fontSize: 14,
          fontWeight: 900,
          marginBottom: 8,
          paddingLeft: 26,
        }}
      >
        📲 ثبّتي التداول الذهبي كتطبيق
      </div>

      <div
        style={{
          color: "#c7cbd1",
          fontSize: 12,
          lineHeight: 1.7,
          marginBottom: 10,
        }}
      >
        يفتح من أيقونة على شاشة جوالك، ومن داخله
        تفعّلين التنبيهات ليصلك إشعار الصفقات الجديدة.
      </div>

      {ios ? (
        <ol
          style={{
            margin: "0 0 10px",
            padding: "9px 26px 9px 10px",
            borderRadius: 9,
            background: "rgba(255,255,255,.05)",
            border: "1px solid rgba(255,255,255,.08)",
            color: "#f4d35e",
            fontSize: 12,
            lineHeight: 1.9,
          }}
        >
          <li>
            افتحي الموقع في Safari واضغطي زر المشاركة
            <ShareIcon />
          </li>
          <li>
            اختاري «إضافة إلى الشاشة الرئيسية»
          </li>
          <li>
            افتحي التطبيق من الأيقونة وفعّلي التنبيهات
          </li>
        </ol>
      ) : (
        <button
          type="button"
          onClick={install}
          disabled={installing}
          style={{
            width: "100%",
            minHeight: 42,
            borderRadius: 10,
            border: "1px solid #f4d35e",
            background: "#d8aa19",
            color: "#111",
            fontWeight: 1000,
            cursor: installing
              ? "wait"
              : "pointer",
            marginBottom: 6,
          }}
        >
          {installing
            ? "جارٍ التثبيت..."
            : "📲 تثبيت التطبيق"}
        </button>
      )}

      <button
        type="button"
        onClick={dismiss}
        style={{
          width: "100%",
          minHeight: 32,
          border: "none",
          background: "transparent",
          color: "#9aa0a8",
          fontSize: 12,
          fontWeight: 800,
          cursor: "pointer",
        }}
      >
        لاحقًا
      </button>
    </div>
  );
}
