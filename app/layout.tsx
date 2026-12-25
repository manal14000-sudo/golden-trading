import "./globals.css";
import "./effects.css";
import "./light-theme-fixes.css";

import { RegisterServiceWorker } from "@/components/register-service-worker";
import { EnableNotifications } from "@/components/enable-notifications";
import { InstallAppCard } from "@/components/install-app-card";
import { UpdateBanner } from "@/components/update-banner";
import { AppMode } from "@/components/app-mode";
import { UiEffects } from "@/components/ui-effects";

// لون شريط الحالة في الجوال: ذهبي أغمق وأهدأ
export const viewport = { themeColor: "#6f5418" };

export const metadata = {
  title: "التداول الذهبي",
  description: "منصة التداول الذهبي",

  manifest: "/manifest.webmanifest",

  icons: {
    icon: [
      {
        url: "/favicon.ico",
      },
      {
        url: "/favicon-32x32.png",
        sizes: "32x32",
        type: "image/png",
      },
      {
        url: "/favicon-16x16.png",
        sizes: "16x16",
        type: "image/png",
      },
      {
        url: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        url: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],

    apple: [
      {
        url: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },

  appleWebApp: {
    capable: true,
    title: "التداول الذهبي",
    statusBarStyle: "black-translucent" as const,
  },

  other: {
    "apple-mobile-web-app-capable": "yes",
    "apple-mobile-web-app-status-bar-style": "black-translucent",
    "mobile-web-app-capable": "yes",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        {/* التقاط إشارة التثبيت من أول لحظة: Edge يرسلها قبل ما يجهز زر التثبيت */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__gtInstallPrompt=e;window.dispatchEvent(new Event('gt-install-ready'));});window.addEventListener('appinstalled',function(){window.__gtInstallPrompt=null;window.__gtInstalled=true;window.dispatchEvent(new Event('gt-install-ready'));});",
          }}
        />
      </head>
      <body>
        <AppMode />
        <UiEffects />
        <RegisterServiceWorker />
        <EnableNotifications />
        <InstallAppCard />
        <UpdateBanner
          currentVersion={
            process.env.VERCEL_GIT_COMMIT_SHA ||
            process.env.VERCEL_DEPLOYMENT_ID ||
            ""
          }
        />

        {children}
      </body>
    </html>
  );
}
