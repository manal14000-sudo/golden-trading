import { createServerClient } from "@supabase/ssr";
import { accessFor, readEnforced } from "@/lib/membership/access";
import {
  NextResponse,
  type NextRequest,
} from "next/server";

export async function updateSession(
  request: NextRequest
) {
  let response = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },

        setAll(items) {
          items.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );

          response = NextResponse.next({
            request,
          });

          items.forEach(
            ({ name, value, options }) =>
              response.cookies.set(
                name,
                value,
                options
              )
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const p = request.nextUrl.pathname;

  // مسارات عامة لا تحتاج تسجيل دخول
  const isPublic =
    p === "/login" ||
    p === "/signup" ||
    p === "/forgot-password" ||
    p === "/reset-password" ||
    p === "/memberships" ||
    p === "/cal-preview" ||
    p === "/courses" ||
    p.startsWith("/auth/confirm") ||
    p.startsWith("/_next/") ||
    p === "/favicon.ico" ||

    // TradingView Webhook
    // يجب أن يكون متاحًا بدون جلسة مستخدم
    // والحماية تتم داخل الـ API باستخدام
    // TRADINGVIEW_WEBHOOK_SECRET
    p === "/api/tradingview/webhook";

  // المستخدم غير المسجل:
  // يسمح له فقط بالصفحات العامة
  if (!user && !isPublic) {
    const url = request.nextUrl.clone();

    url.pathname = "/login";

    return NextResponse.redirect(url);
  }

  // عضوية الدورات فقط: يُسمح لها بالأكاديمية والإعدادات فقط داخل لوحة المتدرب
  if (
    user &&
    p.startsWith("/dashboard") &&
    !p.startsWith("/dashboard/academy") &&
    !p.startsWith("/dashboard/settings") &&
    !p.startsWith("/dashboard/membership")
  ) {
    const { data: memberProfile } = await supabase
      .from("profiles")
      .select("membership_type, role")
      .eq("id", user.id)
      .maybeSingle();

    if (
      memberProfile?.membership_type === "courses" &&
      memberProfile.role !== "admin"
    ) {
      const url = request.nextUrl.clone();

      url.pathname = "/dashboard/academy";
      url.search = p === "/dashboard" ? "" : "?locked=1";

      return NextResponse.redirect(url);
    }

    // صلاحيات العضويات (عند تشغيلها من «إدارة الاشتراكات»):
    // الفضية بدون قسم الأوبشن، والذهبية بدون قسم الأسهم
    const wantsOptions = p.startsWith("/dashboard/trading");
    const wantsStocks = p.startsWith("/dashboard/stocks");

    if (
      (wantsOptions || wantsStocks) &&
      memberProfile?.role !== "admin" &&
      (memberProfile?.membership_type === "silver" ||
        memberProfile?.membership_type === "gold")
    ) {
      const access = accessFor(
        memberProfile.membership_type,
        memberProfile.role,
        await readEnforced(supabase)
      );

      if ((wantsOptions && !access.options) || (wantsStocks && !access.stocks)) {
        const url = request.nextUrl.clone();

        url.pathname = "/dashboard/membership";
        url.search = `?locked=${wantsOptions ? "options" : "stocks"}`;

        return NextResponse.redirect(url);
      }
    }
  }

  // المستخدم المسجل الذي يفتح صفحة الدخول
  if (user && p === "/login") {
    const url = request.nextUrl.clone();

    url.pathname = "/dashboard";

    return NextResponse.redirect(url);
  }

  return response;
}
