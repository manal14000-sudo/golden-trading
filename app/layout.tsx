import "./globals.css";

import { RegisterServiceWorker } from "@/components/register-service-worker";
import { EnableNotifications } from "@/components/enable-notifications";

export const metadata = {
  title: "التداول الذهبي",
  description: "منصة التداول الذهبي",

  manifest: "/manifest.webmanifest",

  appleWebApp: {
    capable: true,
    title: "التداول الذهبي",
    statusBarStyle: "black" as const,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl">
      <body>
        <RegisterServiceWorker />
        <EnableNotifications />

        {children}
      </body>
    </html>
  );
}
