import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // مكتبة رسم بطاقات التليجرام في الخادم (ملفات تشغيل أصلية، لا تُجمَّع)
  serverExternalPackages: ["@napi-rs/canvas"],
  // رفع إيصالات السداد (تُصغَّر الصور في المتصفح قبل الرفع)
  experimental: {
    serverActions: { bodySizeLimit: "5mb" },
  },
};

export default nextConfig;
