import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import {
  MembershipCompareTable,
  MembershipPlanCards,
  MEMBERSHIP_PLANS_CSS,
} from "@/components/membership-plans";
import {
  SUBSCRIPTION_SETTING_KEYS,
  isPlanKey,
  mergePlans,
  memberLabel,
  planLabel,
  riyalText,
  usdText,
} from "@/lib/membership/plans";
import { cancelMembershipRequest, reportPayment, requestMembership } from "./actions";
import { ReceiptUploadForm } from "@/components/receipt-upload-form";
import { PaymentNextStep } from "@/components/payment-next-step";

// «عضويتي والاشتراك»: العضوية الحالية، واختيار عضوية، وبيانات السداد والتواصل

function formatDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
    timeZone: "Asia/Riyadh",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function whatsappLink(number: string, text: string) {
  const digits = number.replace(/[^\d]/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export default async function MembershipPage({
  searchParams,
}: {
  searchParams: Promise<{ requested?: string; locked?: string; paid?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [{ data: profile }, { data: planRows }, { data: settingRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "full_name, role, membership_type, membership_status, subscription_start_date, subscription_end_date, requested_membership, membership_requested_at, payment_reported_at, membership_trial"
      )
      .eq("id", user.id)
      .maybeSingle(),
    supabase.from("membership_plans").select("plan_key, price, duration_days, is_active"),
    supabase
      .from("app_settings")
      .select("setting_key, setting_value")
      .in("setting_key", [SUBSCRIPTION_SETTING_KEYS.whatsapp, SUBSCRIPTION_SETTING_KEYS.bank, SUBSCRIPTION_SETTING_KEYS.paymentQr]),
  ]);

  if (!profile) redirect("/login");

  const plans = mergePlans(planRows);
  const settings = new Map((settingRows || []).map((row) => [row.setting_key, row.setting_value]));
  const whatsapp = String(settings.get(SUBSCRIPTION_SETTING_KEYS.whatsapp) || "").trim();
  const bank = String(settings.get(SUBSCRIPTION_SETTING_KEYS.bank) || "").trim();
  const paymentQr = String(settings.get(SUBSCRIPTION_SETTING_KEYS.paymentQr) || "").trim();
  const qrBlock = paymentQr ? (
    <div className="membership-qr">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={paymentQr} alt="باركود السداد" />
      <span>مسح الباركود من تطبيق البنك للتحويل</span>
    </div>
  ) : null;

  const name = profile.full_name || user.email || "عضو";
  const current = profile.membership_type || null;
  const requested = isPlanKey(profile.requested_membership) ? profile.requested_membership : null;
  const requestedPlan = plans.find((plan) => plan.key === requested) || null;
  const endDate = formatDate(profile.subscription_end_date);
  const expired =
    profile.subscription_end_date && new Date(profile.subscription_end_date).getTime() < Date.now();

  const message = requestedPlan
    ? [
        "السلام عليكم،",
        `أنا ${name}، أرغب في الاشتراك في ${requestedPlan.fullName} في منصة التداول الذهبي.`,
        `المبلغ: ${riyalText(requestedPlan.offerPrice)} (${usdText(requestedPlan.offerPrice)}) شهريًا.`,
        `البريد المسجل: ${user.email || ""}`,
        "تم السداد، وأرفقت إيصال التحويل.",
      ].join("\n")
    : "";

  const waLink = requestedPlan && whatsapp ? whatsappLink(whatsapp, message) : null;

  // قبل اختيار العضوية: بيانات السداد ظاهرة دائمًا، مع زر استفسار عبر واتساب
  const inquiryLink = whatsapp
    ? whatsappLink(
        whatsapp,
        [
          "السلام عليكم،",
          `أنا ${name}، عندي استفسار عن السداد في منصة التداول الذهبي.`,
          `البريد المسجل: ${user.email || ""}`,
        ].join("\n")
      )
    : null;

  return (
    <AppShell name={name} role="trainee">
      <style>{MEMBERSHIP_PLANS_CSS}</style>
      <style>{`
        .membership-page { display: grid; gap: 22px; }
        .membership-head h1 { margin: 0 0 6px; font-size: 26px; }
        .membership-head p { margin: 0; color: var(--muted, rgba(243,240,230,.7)); line-height: 1.8; }
        .membership-status {
          display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px;
        }
        .membership-status > div {
          padding: 14px 16px; border-radius: 14px;
          border: 1px solid rgba(216,170,25,.25); background: rgba(216,170,25,.05);
        }
        .membership-status span { display: block; font-size: 13px; opacity: .75; margin-bottom: 4px; }
        .membership-status strong { font-size: 18px; }
        .membership-status .expired { color: #e35d5d; }
        .membership-locked {
          padding: 14px 16px; border-radius: 14px;
          border: 1px solid rgba(227,93,93,.5); background: rgba(227,93,93,.08); font-weight: 800; line-height: 1.8;
        }
        .membership-request {
          padding: 18px; border-radius: 16px;
          border: 1px solid rgba(244,197,66,.55); background: rgba(244,197,66,.06);
          display: grid; gap: 12px; line-height: 1.8;
        }
        .membership-request h2 { margin: 0; font-size: 20px; }
        .membership-steps { margin: 0; padding-inline-start: 20px; }
        .membership-bank {
          white-space: pre-wrap; padding: 12px 14px; border-radius: 12px;
          background: rgba(0,0,0,.25); border: 1px dashed rgba(255,255,255,.2); font-weight: 700;
          direction: rtl; unicode-bidi: plaintext;
        }
        .membership-qr { display: grid; justify-items: start; gap: 6px; }
        .membership-qr img { width: 200px; max-width: 100%; border-radius: 12px; background: #fff; padding: 8px; }
        .membership-qr span { font-size: 13px; opacity: .8; }
        .membership-refund {
          display: flex; gap: 10px; align-items: flex-start;
          padding: 12px 14px; border-radius: 12px;
          border: 1px solid rgba(227,93,93,.55); background: rgba(227,93,93,.09);
          color: #ffb3b3; font-weight: 800; line-height: 1.8;
        }
        .membership-refund b { color: #ff8f8f; }
        .membership-actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
        .wa-button {
          display: inline-flex; align-items: center; gap: 8px;
          padding: 11px 18px; border-radius: 12px; text-decoration: none;
          background: #25d366; color: #fff; font-weight: 900;
        }
        .paid-button {
          padding: 11px 18px; border-radius: 12px; cursor: pointer; font-family: inherit;
          border: 0; background: linear-gradient(135deg, #f4d35e, #d8aa19); color: #111; font-weight: 1000;
        }
        .paid-box {
          display: grid; gap: 8px; padding: 12px 14px; border-radius: 12px;
          border: 1px solid rgba(244,211,94,.55); background: rgba(244,211,94,.07);
        }
        .paid-note {
          padding: 12px 14px; border-radius: 12px; font-weight: 800; line-height: 1.8;
          border: 1px solid rgba(85,205,140,.5); background: rgba(85,205,140,.09); color: #a6f0c6;
        }
        .cancel-request {
          padding: 10px 14px; border-radius: 12px; cursor: pointer; font-family: inherit;
          background: transparent; border: 1px solid rgba(227,93,93,.6); color: #ff8f8f; font-weight: 800;
        }
        .membership-missing { font-size: 13px; opacity: .75; }
        .membership-section-title { margin: 6px 0 0; font-size: 20px; }
        @media (max-width: 720px) { .membership-status { grid-template-columns: 1fr; } }
      `}</style>

      <section className="membership-page">
        <div className="membership-head">
          <h1>💎 عضويتي والاشتراك</h1>
          <p>
            العضوية الحالية، واختيار العضوية المناسبة. بعد السداد والتواصل مع الإدارة تُفعَّل العضوية.
          </p>
        </div>

        {params.locked ? (
          <div className="membership-locked">
            {params.locked === "member" ? (
              <>🔒 هذا القسم متاح للمشتركين. اختيار العضوية المناسبة من الأسفل وسدادها لتفعيل الأقسام.</>
            ) : (
              <>
                🔒 {params.locked === "options" ? "قسم الأوبشن" : "قسم الأسهم"} غير متاح في العضوية الحالية. القسم
                متاح في {params.locked === "options" ? "العضوية الذهبية أو الماسية" : "العضوية الفضية أو الماسية"}.
              </>
            )}
          </div>
        ) : null}

        <div className="membership-status">
          <div>
            <span>العضوية الحالية</span>
            <strong>{memberLabel(current, profile.subscription_end_date, profile.membership_trial)}</strong>
          </div>
          <div>
            <span>تنتهي في</span>
            <strong className={expired ? "expired" : ""}>
              {endDate ? `${endDate}${expired ? " (منتهية)" : ""}` : "—"}
            </strong>
          </div>
          <div>
            <span>طلب العضوية</span>
            <strong>
              {requestedPlan
                ? `${requestedPlan.icon} ${requestedPlan.name} — ${profile.payment_reported_at ? "سدد وبانتظار التأكيد" : "غير مكتمل - بانتظار السداد"}`
                : "لا يوجد"}
            </strong>
          </div>
        </div>

        {requestedPlan && !profile.payment_reported_at ? (
          <PaymentNextStep
            itemName={`${requestedPlan.fullName}`}
            amount={`${riyalText(requestedPlan.offerPrice)} شهريًا`}
            bank={bank}
            qr={paymentQr}
            whatsapp={whatsapp}
            action={reportPayment}
            sessionKey={`gt-pay-membership-${requestedPlan.key}-${profile.membership_requested_at || ""}`}
            forceOpen={!!params.requested}
          />
        ) : null}

        {requestedPlan ? (
          <div className="membership-request">
            <h2>
              {profile.payment_reported_at ? "✅ سدد وبانتظار التأكيد: " : "⏳ التسجيل غير مكتمل - بانتظار السداد: "}
              {requestedPlan.fullName} — {riyalText(requestedPlan.offerPrice)} (<bdi dir="ltr">{usdText(requestedPlan.offerPrice)}</bdi>)
              شهريًا
            </h2>

            <ol className="membership-steps">
              <li>تحويل مبلغ الاشتراك إلى الحساب البنكي الموضح.</li>
              <li>إرسال إيصال التحويل عبر واتساب من الزر بالأسفل.</li>
              <li>إرفاق صورة الإيصال والضغط على «✅ تم السداد»، وتُفعَّل العضوية لمدة {requestedPlan.durationDays} يومًا من تاريخ السداد.</li>
            </ol>

            <div className="membership-refund">
              <span aria-hidden="true">⚠️</span>
              <span>
                <b>رسوم الاشتراك غير قابلة للاسترداد.</b> يُرجى التأكد من اختيار العضوية المناسبة قبل التحويل.
              </span>
            </div>

            {bank ? (
              <div className="membership-bank">{bank}</div>
            ) : (
              <div className="membership-missing">بيانات الحساب البنكي تُضاف قريبًا — للاستفسار: التواصل عبر واتساب.</div>
            )}

            {qrBlock}

            <div className="membership-actions">
              {waLink ? (
                <a className="wa-button" href={waLink} target="_blank" rel="noopener noreferrer">
                  💬 إرسال الإيصال عبر واتساب
                </a>
              ) : (
                <span className="membership-missing">رقم واتساب الإدارة يُضاف قريبًا.</span>
              )}

              <form action={cancelMembershipRequest}>
                <button type="submit" className="cancel-request">
                  إلغاء الطلب
                </button>
              </form>
            </div>

            {profile.payment_reported_at ? null : (
              <div className="paid-box" id="receipt-upload">
                <b>بعد التحويل: إرفاق صورة الإيصال هنا ثم «تم السداد»، فيصل التنبيه للإدارة مباشرة.</b>
                <ReceiptUploadForm action={reportPayment} />
              </div>
            )}

            {profile.payment_reported_at ? (
              <div className="paid-note">
                ✅ {params.paid ? "تم إبلاغ الإدارة بالسداد." : "سبق إبلاغ الإدارة بالسداد."} الإيصال وصل، وتُفعَّل
                العضوية بعد التأكد من التحويل.
              </div>
            ) : null}
          </div>
        ) : (
          <div className="membership-request" id="payment-details">
            <h2>💳 بيانات السداد</h2>

            <ol className="membership-steps">
              <li>اختيار العضوية المناسبة من الأسفل والضغط على طلبها.</li>
              <li>تحويل مبلغ الاشتراك إلى الحساب البنكي الموضح.</li>
              <li>إرسال إيصال التحويل عبر واتساب، وتُفعِّل الإدارة العضوية.</li>
            </ol>

            <div className="membership-refund">
              <span aria-hidden="true">⚠️</span>
              <span>
                <b>رسوم الاشتراك غير قابلة للاسترداد.</b> يُرجى التأكد من اختيار العضوية المناسبة قبل التحويل.
              </span>
            </div>

            {bank ? (
              <div className="membership-bank">{bank}</div>
            ) : (
              <div className="membership-missing">بيانات الحساب البنكي تُضاف قريبًا — للاستفسار: التواصل عبر واتساب.</div>
            )}

            {qrBlock}

            {inquiryLink ? (
              <div className="membership-actions">
                <a className="wa-button" href={inquiryLink} target="_blank" rel="noopener noreferrer">
                  💬 استفسار عن السداد عبر واتساب
                </a>
              </div>
            ) : null}
          </div>
        )}

        <h2 className="membership-section-title">اختيار العضوية</h2>
        <MembershipPlanCards
          plans={plans}
          requestAction={requestMembership}
          currentPlan={current}
          requestedPlan={requested}
        />

        <h2 className="membership-section-title">مقارنة المزايا</h2>
        <MembershipCompareTable highlight={isPlanKey(current) ? current : null} />

        <p className="membership-missing">
          🎓 الدورات التدريبية في الأكاديمية برسوم مستقلة دون اشتراط عضوية شهرية. الأسعار بالدولار تقريبية بسعر 3.75
          ريال للدولار.
        </p>
      </section>
    </AppShell>
  );
}
