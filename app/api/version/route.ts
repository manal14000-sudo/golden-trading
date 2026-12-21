// رقم النسخة المنشورة حاليًا، تقارنه الصفحات المفتوحة بنسختها
// لتعرض «يوجد تحديث للمنصة» عند نشر نسخة جديدة.
export const dynamic = "force-dynamic";

export function GET() {
  const version =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.VERCEL_DEPLOYMENT_ID ||
    "";

  return Response.json(
    { version },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
