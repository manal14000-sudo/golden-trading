import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // مكتبة رسم بطاقات التليجرام في الخادم (ملفات تشغيل أصلية، لا تُجمَّع)
  serverExternalPackages: ["@napi-rs/canvas"],
};

export default nextConfig;
