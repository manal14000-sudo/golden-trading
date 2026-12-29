// شريط «التسجيل غير مكتمل» في الرئيسية + نافذة إتمام السداد للطلبات التي لم تُسدَّد.
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SUBSCRIPTION_SETTING_KEYS, isPlanKey, mergePlans, riyalText } from "@/lib/membership/plans";
import { cancelMembershipRequest, reportPayment } from "@/app/dashboard/membership/actions";
import { cancelCourseRequest, reportCoursePayment } from "@/app/dashboard/academy/actions";
import { IncompleteBannerShell } from "@/components/incomplete-banner-shell";
import { PaymentNextStep } from "@/components/payment-next-step";

type CourseReq = {
  id: string;
  course_id: string;
  package: string | null;
  academy_courses: { title: string | null; is_free: boolean | null; price_basic: number | null; price_gold: number | null } | null;
};

export async function IncompleteRegistration({ userId }: { userId: string }) {
  const supabase = await createClient();
  const [{ data: profile }, { data: reqRows }, { data: settingRows }, { data: planRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("requested_membership, membership_requested_at, payment_reported_at")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("academy_course_requests")
      .select("id, course_id, package, academy_courses(title, is_free, price_basic, price_gold)")
      .eq("user_id", userId)
      .eq("status", "pending")
      .is("payment_reported_at", null),
    supabase
      .from("app_settings")
      .select("setting_key, setting_value")
      .in("setting_key", [SUBSCRIPTION_SETTING_KEYS.whatsapp, SUBSCRIPTION_SETTING_KEYS.bank, SUBSCRIPTION_SETTING_KEYS.paymentQr]),
    supabase.from("membership_plans").select("plan_key, price, duration_days, is_active"),
  ]);

  const settings = new Map((settingRows || []).map((r: { setting_key: string; setting_value: string | null }) => [r.setting_key, r.setting_value]));
  const bank = String(settings.get(SUBSCRIPTION_SETTING_KEYS.bank) || "").trim();
  const qr = String(settings.get(SUBSCRIPTION_SETTING_KEYS.paymentQr) || "").trim();
  const whatsapp = String(settings.get(SUBSCRIPTION_SETTING_KEYS.whatsapp) || "").trim();

  const plans = mergePlans(planRows || []);
  const plan =
    profile && isPlanKey(profile.requested_membership) && !profile.payment_reported_at
      ? plans.find((p) => p.key === profile.requested_membership) || null
      : null;
  const courses = ((reqRows || []) as unknown as CourseReq[]).filter((r) => r.academy_courses && !r.academy_courses.is_free);

  if (!plan && !courses.length) return null;

  const items: { key: string; label: string; href: string }[] = [];
  if (plan) items.push({ key: "m", label: `${plan.icon} ${plan.name}`, href: "/dashboard/membership" });
  for (const c of courses) items.push({ key: c.id, label: `📚 ${c.academy_courses?.title || "دورة"}`, href: `/dashboard/academy#course-${c.course_id}` });

  // نافذة واحدة: العضوية أولًا ثم أول دورة
  const first = courses[0];
  const coursePrice =
    first && first.academy_courses
      ? first.package === "gold"
        ? first.academy_courses.price_gold
        : first.package === "basic"
          ? first.academy_courses.price_basic
          : null
      : null;

  return (
    <>
      <IncompleteBannerShell
        storageKey={`gt-incomplete-hide-${items.map((i) => i.key).join("-")}`}
        cancels={[
          ...(plan ? [{ key: "m", label: plan.name, action: cancelMembershipRequest }] : []),
          ...courses.map((c) => ({ key: c.id, label: c.academy_courses?.title || "الدورة", action: cancelCourseRequest, hidden: { request_id: c.id } })),
        ]}
      >
        <span className="gt-incomplete-icon" aria-hidden="true">⚠️</span>
        <div className="gt-incomplete-text">
          <b>التسجيل غير مكتمل — بانتظار السداد</b>
          <span>باقي خطوة السداد ورفع الإيصال لإتمام: {items.map((i) => i.label).join("، ")}</span>
        </div>
        <div className="gt-incomplete-links">
          {items.map((i) => (
            <Link key={i.key} href={i.href}>
              إتمام التسجيل ←
            </Link>
          ))}
        </div>
      </IncompleteBannerShell>

      {plan ? (
        <PaymentNextStep
          itemName={plan.fullName}
          amount={`${riyalText(plan.offerPrice)} شهريًا`}
          bank={bank}
          qr={qr}
          whatsapp={whatsapp}
          action={reportPayment}
          sessionKey={`gt-pay-membership-${plan.key}-${profile?.membership_requested_at || ""}`}
        />
      ) : first ? (
        <PaymentNextStep
          itemName={`📚 ${first.academy_courses?.title || "دورة"}`}
          amount={coursePrice != null ? `${coursePrice} ريال` : ""}
          bank={bank}
          qr={qr}
          whatsapp={whatsapp}
          action={reportCoursePayment}
          hidden={{ request_id: first.id }}
          sessionKey={`gt-pay-course-${first.id}`}
        />
      ) : null}

      <style>{`
.gt-incomplete{position:relative;padding-left:48px !important;display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 14px;margin-bottom:12px;border-radius:14px;border:1px solid rgba(245,158,11,.6);background:linear-gradient(135deg,rgba(120,70,10,.45),rgba(60,35,5,.55));color:#fff;direction:rtl}
.gt-incomplete-icon{font-size:24px}
.gt-incomplete-x{position:absolute;top:8px;left:8px;width:30px;height:30px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.25);color:#fff;font-size:13px;cursor:pointer}
.gt-incomplete-cancels{display:flex;gap:6px;flex-wrap:wrap;flex-basis:100%;justify-content:flex-end}
.gt-incomplete-cancel{background:none;border:1px solid rgba(255,140,140,.55);color:#ffc4c4;border-radius:9px;padding:5px 10px;font-family:inherit;font-size:12.5px;font-weight:700;cursor:pointer}
.gt-incomplete-confirm{display:flex;gap:6px;align-items:center;font-size:12.5px;color:#ffd0d0}
.gt-incomplete-cancel-yes{border:0;border-radius:9px;padding:5px 10px;background:#e11d48;color:#fff;font-weight:900;font-family:inherit;cursor:pointer}
.gt-incomplete-cancel-no{border:1px solid rgba(255,255,255,.3);background:none;color:#fff;border-radius:9px;padding:5px 10px;font-family:inherit;cursor:pointer}
.gt-incomplete-text{flex:1 1 260px;display:flex;flex-direction:column;gap:2px}
.gt-incomplete-text b{font-size:15.5px;color:#ffd38a}
.gt-incomplete-text span{font-size:13px;color:#eee;line-height:1.7}
.gt-incomplete-links{display:flex;gap:8px;flex-wrap:wrap}
.gt-incomplete-links a{padding:8px 14px;border-radius:10px;background:linear-gradient(135deg,#f4d35e,#d8aa19);color:#111;font-weight:1000;font-size:13.5px;text-decoration:none;white-space:nowrap}
body:has(.gt-theme-light) .gt-incomplete{background:#fff6e5;color:#222}
body:has(.gt-theme-light) .gt-incomplete-text b{color:#9a5b00}
body:has(.gt-theme-light) .gt-incomplete-text span{color:#444}
      `}</style>
    </>
  );
}
