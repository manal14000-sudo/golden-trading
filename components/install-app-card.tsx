"use client";

import { useEffect, useState } from "react";
import { InstallVideoButton } from "@/components/install-video";

/*
  زر «تثبيت التطبيق» الذهبي العائم:
  - يظهر في المتصفح فقط، ويختفي داخل التطبيق المثبّت أو بعد التثبيت.
  - الكمبيوتر وأندرويد: نقرة واحدة تفتح سؤال التثبيت (beforeinstallprompt).
    الإشارة تُلتقط من أول لحظة في سكربت داخل <head> في app/layout.tsx،
    لأن Edge يرسلها بدري قبل ما يجهز هذا المكوّن.
  - آيفون وآيباد، أو متصفح لا يسمح: يفتح خطوات قصيرة حسب الجهاز.
  - ✕ يخفي الزر أسبوعًا.
*/

const DISMISS_KEY = "gt_install_card_dismissed_at";
const DISMISS_DAYS = 7;

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type InstallWindow = Window & {
  __gtInstallPrompt?: BeforeInstallPromptEvent | null;
  __gtInstalled?: boolean;
};

type Device = "ios" | "android" | "mac-safari" | "desktop";

function isStandaloneApp() {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    (typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches) ||
    nav.standalone === true
  );
}

function detectDevice(): Device {
  const ua = window.navigator.userAgent;
  const touchMac = /macintosh/i.test(ua) && window.navigator.maxTouchPoints > 1;
  if (/iphone|ipad|ipod/i.test(ua) || touchMac) return "ios";
  if (/android/i.test(ua)) return "android";
  if (/macintosh/i.test(ua) && /safari/i.test(ua) && !/chrome|chromium|edg/i.test(ua)) {
    return "mac-safari";
  }
  return "desktop";
}

/*
  هل الصفحة مفتوحة من داخل تطبيق آخر (تليجرام، إنستقرام…) لا من متصفح؟
  هذه النوافذ لا تسمح بالتثبيت. متصفح تليجرام على بعض الآيفونات يطابق Safari
  تمامًا فلا يمكن تمييزه، ولذلك تذكر خطوات الآيفون نفسها هذه الحالة.
*/
function isInAppBrowser() {
  const ua = window.navigator.userAgent;
  const w = window as Window & { TelegramWebviewProxy?: unknown; TelegramWebview?: unknown };
  const ios = /iphone|ipad|ipod/i.test(ua);
  return (
    Boolean(w.TelegramWebviewProxy || w.TelegramWebview) ||
    /Telegram|Instagram|FBA[NV]|FB_IAB|WhatsApp|Snapchat|TikTok|musical_ly|BytedanceWebview|\bLine\/|Twitter|; wv\)/i.test(ua) ||
    (ios && !/safari\//i.test(ua))
  );
}

function wasDismissedRecently() {
  try {
    const at = Number(window.localStorage.getItem(DISMISS_KEY));
    return Number.isFinite(at) && at > 0 && Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

function ShareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={{ verticalAlign: "-3px", margin: "0 3px" }}>
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" />
    </svg>
  );
}

function PlusSquareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={{ verticalAlign: "-3px", margin: "0 3px" }}>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M12 8v8" />
      <path d="M8 12h8" />
    </svg>
  );
}

function stepsFor(device: Device) {
  switch (device) {
    case "ios":
      return [
        <>فتح المنصة في Safari والضغط على زر المشاركة <ShareIcon /> (من داخل تليجرام: فتح الرابط في Safari أولًا)</>,
        <>اختيار «إضافة إلى الشاشة الرئيسية» <PlusSquareIcon /></>,
        <>فتح التطبيق من الأيقونة وتفعيل التنبيهات 🔔</>,
      ];
    case "android":
      return [
        <>فتح قائمة المتصفح ⋮ أعلى الشاشة</>,
        <>اختيار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»</>,
        <>فتح التطبيق من الأيقونة وتفعيل التنبيهات 🔔</>,
      ];
    case "mac-safari":
      return [
        <>من قائمة «ملف» في Safari اختيار «إضافة إلى Dock»</>,
        <>فتح التطبيق من الـ Dock</>,
      ];
    default:
      return [
        <>الضغط على أيقونة التثبيت في شريط العنوان، أو القائمة ⋯ ← «التطبيقات» ← «تثبيت هذا الموقع كتطبيق»</>,
        <>الضغط على «تثبيت»</>,
        <>لتثبيته في شريط المهام: زر الفأرة الأيمن على أيقونته ← «تثبيت على شريط المهام»</>,
      ];
  }
}

export function InstallAppCard() {
  const [visible, setVisible] = useState(false);
  const [device, setDevice] = useState<Device>("desktop");
  const [, setHasPrompt] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [inApp, setInApp] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const w = window as InstallWindow;

    if (isStandaloneApp() || wasDismissedRecently() || w.__gtInstalled) return;

    setDevice(detectDevice());
    setInApp(isInAppBrowser());
    setHasPrompt(Boolean(w.__gtInstallPrompt));
    setVisible(true);

    // احتياط: لو وصلت الإشارة بعد تركيب المكوّن ولم يلتقطها سكربت الـ head
    const handlePrompt = (event: Event) => {
      event.preventDefault();
      w.__gtInstallPrompt = event as BeforeInstallPromptEvent;
      setHasPrompt(true);
    };
    const handleReady = () => {
      if (w.__gtInstalled) {
        setVisible(false);
        return;
      }
      setHasPrompt(Boolean(w.__gtInstallPrompt));
    };
    const handleInstalled = () => {
      w.__gtInstallPrompt = null;
      w.__gtInstalled = true;
      setVisible(false);
    };

    window.addEventListener("beforeinstallprompt", handlePrompt);
    window.addEventListener("gt-install-ready", handleReady);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handlePrompt);
      window.removeEventListener("gt-install-ready", handleReady);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  function dismiss() {
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // التخزين غير متاح: نخفيه لهذه الزيارة فقط
    }
    setShowSteps(false);
    setVisible(false);
  }

  async function install() {
    const w = window as InstallWindow;
    const promptEvent = w.__gtInstallPrompt;

    if (!promptEvent) {
      setShowSteps(true);
      return;
    }

    setInstalling(true);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") setVisible(false);
    } catch (error) {
      console.error("Install prompt error:", error);
      setShowSteps(true);
    } finally {
      // الإشارة تُستخدم مرة واحدة فقط
      w.__gtInstallPrompt = null;
      setHasPrompt(false);
      setInstalling(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (!visible) return null;

  if (inApp) {
    const browser = device === "ios" ? "Safari" : "Chrome";
    return (
      <div
        role="region"
        aria-label="فتح المنصة في المتصفح"
        data-gt-inapp
        style={{
          position: "fixed",
          left: 16,
          right: 16,
          bottom: "calc(16px + env(safe-area-inset-bottom, 0px))",
          zIndex: 9998,
          maxWidth: 380,
          padding: "12px 14px",
          borderRadius: 16,
          background: "#15171b",
          border: "1px solid rgba(244,211,94,.55)",
          boxShadow: "0 14px 34px rgba(0,0,0,.45)",
          color: "#fff",
          direction: "rtl",
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <b style={{ fontSize: 15, fontWeight: 900, color: "#f4d35e" }}>للتثبيت: فتح الرابط في المتصفح أولًا</b>
          <button type="button" onClick={dismiss} aria-label="إخفاء التنبيه لمدة أسبوع"
            style={{ border: "none", background: "transparent", color: "#9aa0a8", fontSize: 16, cursor: "pointer", width: 40, height: 40 }}>
            ✕
          </button>
        </div>
        <p style={{ margin: "2px 0 10px", fontSize: 13, lineHeight: 1.9 }}>
          المنصة مفتوحة الآن من داخل تطبيق آخر، ولا يمكن التثبيت منه. من قائمة ⋯ أو ⋮ أعلى الشاشة يتم اختيار «فتح في {browser}»، أو نسخ الرابط ولصقه في {browser}.
        </p>
        <button type="button" onClick={copyLink}
          style={{ minHeight: 44, width: "100%", borderRadius: 999, border: "none", background: "linear-gradient(180deg, #f4d35e, #c99a12)", color: "#111", fontFamily: "inherit", fontSize: 14, fontWeight: 900, cursor: "pointer" }}>
          {copied ? "تم نسخ الرابط ✓" : "نسخ الرابط"}
        </button>
      </div>
    );
  }

  return (
    <>
      {showSteps ? (
        <div
          role="dialog"
          aria-label="خطوات تثبيت التطبيق"
          style={{
            position: "fixed",
            left: 16,
            bottom: "calc(78px + env(safe-area-inset-bottom, 0px))",
            zIndex: 9998,
            width: "calc(100% - 32px)",
            maxWidth: 340,
            padding: "14px 14px 10px",
            borderRadius: 16,
            border: "1px solid rgba(244,211,94,.45)",
            background: "#15171b",
            boxShadow: "0 14px 34px rgba(0,0,0,.45)",
            color: "#fff",
            direction: "rtl",
            boxSizing: "border-box",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
            <b style={{ fontSize: 14, fontWeight: 900 }}>📲 تثبيت التداول الذهبي</b>
            <button type="button" onClick={() => setShowSteps(false)} aria-label="إغلاق الخطوات"
              style={{ border: "none", background: "transparent", color: "#9aa0a8", fontSize: 16, cursor: "pointer", width: 32, height: 32 }}>
              ✕
            </button>
          </div>
          <ol style={{ margin: 0, padding: "0 22px 0 0", color: "#f4d35e", fontSize: 13, lineHeight: 2 }}>
            {stepsFor(device).map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>
      ) : null}

      <div
        data-gt-install-bar
        style={{
          position: "fixed",
          left: 16,
          bottom: "calc(16px + env(safe-area-inset-bottom, 0px))",
          zIndex: 9998,
          display: "flex",
          alignItems: "center",
          gap: 4,
          padding: 4,
          borderRadius: 999,
          background: "#15171b",
          border: "1px solid rgba(244,211,94,.55)",
          boxShadow: "0 10px 26px rgba(0,0,0,.4)",
          direction: "rtl",
        }}
      >
        <button
          type="button"
          onClick={install}
          disabled={installing}
          data-gt-install
          style={{
            minHeight: 44,
            padding: "0 18px",
            borderRadius: 999,
            border: "none",
            background: "linear-gradient(180deg, #f4d35e, #c99a12)",
            color: "#111",
            fontFamily: "inherit",
            fontSize: 14,
            fontWeight: 900,
            cursor: installing ? "wait" : "pointer",
            whiteSpace: "nowrap",
          }}
        >
          {installing ? "جارٍ التثبيت..." : "📲 تثبيت التطبيق"}
        </button>
        <InstallVideoButton variant="pill" />
        <button
          type="button"
          onClick={dismiss}
          aria-label="إخفاء زر التثبيت لمدة أسبوع"
          title="إخفاء لمدة أسبوع"
          style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            border: "none",
            background: "transparent",
            color: "#9aa0a8",
            fontSize: 15,
            cursor: "pointer",
          }}
        >
          ✕
        </button>
      </div>
    </>
  );
}
