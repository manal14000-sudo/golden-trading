import "./globals.css";
import { RegisterServiceWorker } from "@/components/register-service-worker";

export const metadata = {
  title: "التداول الذهبي",
  description: "منصة التداول الذهبي",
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
        {children}
      </body>
    </html>
  );
}
