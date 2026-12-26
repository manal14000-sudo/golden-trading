"use client";

import { useEffect, useState } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Platform = "ios" | "android" | "desktop";

function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  const iPadOS =
    navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1;
  if (/iPhone|iPad|iPod/i.test(ua) || iPadOS) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: window-controls-overlay)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function InstallAppButton() {
  const [promptEvent, setPromptEvent] =
    useState<InstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [platform, setPlatform] = useState<Platform>("desktop");

  useEffect(() => {
    setPlatform(detectPlatform());
    setHidden(isStandalone());

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };

    const onInstalled = () => {
      setPromptEvent(null);
      setShowHelp(false);
      setHidden(true);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (hidden) return null;

  async function handleClick() {
    if (promptEvent) {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === "accepted") setHidden(true);
      } catch {
        setShowHelp(true);
      }
      setPromptEvent(null);
      return;
    }
    setShowHelp(true);
  }

  return (
    <>
      <button
        type="button"
        className="gt-install-link"
        onClick={handleClick}
      >
        <span className="gt-install-icon" aria-hidden="true">📥</span>
        <span>تثبيت التطبيق على جهازك</span>
      </button>

      {showHelp ? (
        <div
          className="gt-install-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowHelp(false)}
        >
          <div
            className="gt-install-card"
            onClick={(event) => event.stopPropagation()}
          >
            <h3>📥 تثبيت منصة التداول الذهبي</h3>

            {platform === "ios" ? (
              <ol>
                <li>فتح المنصة من متصفح Safari.</li>
                <li>الضغط على زر المشاركة <b>⬆️</b> أسفل الشاشة.</li>
                <li>اختيار <b>«إضافة إلى الشاشة الرئيسية»</b> ثم <b>«إضافة»</b>.</li>
              </ol>
            ) : platform === "android" ? (
              <ol>
                <li>فتح المنصة من متصفح Chrome.</li>
                <li>الضغط على النقاط الثلاث <b>⋮</b> أعلى الشاشة.</li>
                <li>اختيار <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.</li>
              </ol>
            ) : (
              <ol>
                <li>فتح المنصة من متصفح Chrome أو Edge.</li>
                <li>الضغط على أيقونة التثبيت <b>⊕</b> في نهاية شريط العنوان، أو من النقاط الثلاث <b>⋯</b> اختيار <b>«التطبيقات» ← «تثبيت التداول الذهبي»</b>.</li>
                <li>لوضع أيقونة على سطح المكتب في Edge: فتح <b>edge://apps</b> ثم من النقاط الثلاث بجانب التطبيق اختيار <b>«إنشاء اختصار على سطح المكتب»</b>.</li>
              </ol>
            )}

            <p className="gt-install-note">
              إذا كانت المنصة مثبتة مسبقًا على الجهاز، تُفتح من أيقونتها مباشرة.
            </p>

            <button
              type="button"
              className="gt-install-close"
              onClick={() => setShowHelp(false)}
            >
              حسنًا
            </button>
          </div>
        </div>
      ) : null}

      <style>{`
        .gt-install-link {
          margin-top: 8px;
          width: 100%;
          min-height: 43px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 9px 12px;
          box-sizing: border-box;
          border-radius: 11px;
          border: 1px solid rgba(216,170,25,.45);
          background: rgba(216,170,25,.10);
          color: #f4d35e;
          font-family: inherit;
          font-size: 13px;
          font-weight: 900;
          cursor: pointer;
          transition: transform .14s ease, background .18s ease, border-color .18s ease;
        }

        .gt-install-link:hover {
          transform: translateY(-1px);
          background: rgba(216,170,25,.18);
          border-color: rgba(216,170,25,.8);
        }

        .gt-install-icon {
          font-size: 17px;
          line-height: 1;
        }

        .gt-shell.gt-theme-light .gt-install-link {
          border-color: rgba(170,125,10,.45);
          background: rgba(216,170,25,.12);
          color: #8a6400;
        }

        .gt-install-overlay {
          position: fixed;
          inset: 0;
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 18px;
          background: rgba(0,0,0,.62);
        }

        .gt-install-card {
          width: min(440px, 100%);
          direction: rtl;
          text-align: right;
          background: #121214;
          color: #f1f1f1;
          border: 1px solid rgba(216,170,25,.45);
          border-radius: 16px;
          padding: 20px 20px 16px;
          box-shadow: 0 18px 50px rgba(0,0,0,.5);
        }

        .gt-install-card h3 {
          margin: 0 0 12px;
          color: #f4d35e;
          font-size: 17px;
        }

        .gt-install-card ol {
          margin: 0;
          padding-right: 20px;
          display: grid;
          gap: 9px;
          font-size: 14px;
          line-height: 1.7;
        }

        .gt-install-card b {
          color: #f4d35e;
        }

        .gt-install-note {
          margin: 12px 0 0;
          font-size: 12.5px;
          color: #a9adb3;
        }

        .gt-install-close {
          margin-top: 14px;
          width: 100%;
          padding: 10px;
          border: 0;
          border-radius: 10px;
          background: linear-gradient(135deg, #f4d35e, #d8aa19);
          color: #111;
          font-family: inherit;
          font-size: 14px;
          font-weight: 900;
          cursor: pointer;
        }
      `}</style>
    </>
  );
}
