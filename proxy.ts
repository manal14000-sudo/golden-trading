import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
      لا نمرر ملفات الـ PWA والملفات العامة عبر حماية الجلسة.
      هذا مهم حتى يستطيع iPhone قراءة الـ manifest و Service Worker
      عند إضافة المنصة إلى الشاشة الرئيسية.
    */
    "/((?!api/|_next/static|_next/image|favicon\.ico|manifest\.webmanifest|sw\.js|apple-touch-icon\.png|icon-192\.png|icon-512\.png|icon-maskable-512\.png|favicon-16x16\.png|favicon-32x32\.png|favicon-48x48\.png|.*\.(?:svg|png|jpg|jpeg|gif|webp|mp4|webm)$).*)",
  ],
};
