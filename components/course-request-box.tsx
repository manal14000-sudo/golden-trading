"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import {
  cancelCourseRequest,
  reportCoursePayment,
  requestCourseRegistration,
} from "@/app/dashboard/academy/actions";
import { ReceiptUploadForm } from "@/components/receipt-upload-form";
import { PaymentNextStep } from "@/components/payment-next-step";

// طلب التسجيل في دورة مقفلة من داخل الأكاديمية.
// بعد الطلب تظهر بيانات السداد وزر إرسال الإيصال، وتصل للمدربة تنبيه.

export type CourseRequestInfo = {
  id: string;
  status: string;
  package: string | null;
  created_at: string;
  payment_reported_at?: string | null;
};

export type CoursePaymentInfo = {
  whatsapp: string;
  bank: string;
  qr: string;
};

type CourseLite = {
  id: string;
  title: string;
  is_free?: boolean | null;
  price_basic?: number | null;
  price_gold?: number | null;
};

const PACKAGE_LABELS: Record<string, string> = {
  basic: "الباقة الأساسية",
  gold: "الباقة الذهبية",
  free: "مجانية",
};

function SubmitButton({ children, className }: { children: React.ReactNode; className: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? "⏳ جارٍ الإرسال..." : children}
    </button>
  );
}

function whatsappLink(number: string, text: string) {
  const digits = number.replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function CourseRequestBox({
  course,
  request,
  payment,
  memberName,
  justRequested,
}: {
  course: CourseLite;
  request: CourseRequestInfo | null;
  payment: CoursePaymentInfo;
  memberName: string;
  justRequested?: boolean;
}) {
  const hasBasic = course.price_basic != null;
  const hasGold = course.price_gold != null;
  const [pkg, setPkg] = useState<"basic" | "gold">(hasBasic ? "basic" : "gold");

  const pending = request?.status === "pending" ? request : null;

  if (!pending) {
    return (
      <form action={requestCourseRegistration} className="crb">
        <input type="hidden" name="course_id" value={course.id} />
        {!course.is_free && hasBasic && hasGold ? (
          <div className="crb-packages" role="radiogroup" aria-label="اختيار الباقة">
            {(["basic", "gold"] as const).map((key) => (
              <label key={key} className={`crb-pkg${pkg === key ? " on" : ""}`}>
                <input
                  type="radio"
                  name="package"
                  value={key}
                  checked={pkg === key}
                  onChange={() => setPkg(key)}
                />
                {PACKAGE_LABELS[key]} · {key === "basic" ? course.price_basic : course.price_gold} ريال
              </label>
            ))}
          </div>
        ) : (
          <input type="hidden" name="package" value={course.is_free ? "free" : pkg} />
        )}
        <SubmitButton className="crb-btn">
          {course.is_free ? "📝 حجز مقعد في الدورة" : "📝 طلب التسجيل في الدورة"}
        </SubmitButton>
        <style>{styles}</style>
      </form>
    );
  }

  const pkgLabel = pending.package ? PACKAGE_LABELS[pending.package] : null;
  const price =
    pending.package === "gold"
      ? course.price_gold
      : pending.package === "basic"
        ? course.price_basic
        : null;

  const message = [
    "السلام عليكم،",
    `أنا ${memberName}، أرغب في التسجيل في دورة «${course.title}»${pkgLabel ? ` — ${pkgLabel}` : ""}.`,
    price != null ? `المبلغ: ${price} ريال.` : null,
    course.is_free ? null : "تم السداد، وأرفقت إيصال التحويل.",
  ]
    .filter(Boolean)
    .join("\n");

  const waLink = payment.whatsapp ? whatsappLink(payment.whatsapp, message) : null;

  return (
    <div className="crb crb-pending" role="status">
      {!course.is_free && !pending.payment_reported_at ? (
        <PaymentNextStep
          itemName={`📚 ${course.title}${pkgLabel ? ` — ${pkgLabel}` : ""}`}
          amount={price != null ? `${price} ريال` : ""}
          bank={payment.bank}
          qr={payment.qr}
          whatsapp={payment.whatsapp}
          action={reportCoursePayment}
          hidden={{ request_id: pending.id }}
          sessionKey={`gt-pay-course-${pending.id}`}
          forceOpen={!!justRequested}
        />
      ) : null}
      <strong>
        {course.is_free
          ? justRequested
            ? "✅ وصل طلب الحجز للإدارة"
            : "⏳ طلب الحجز قيد المراجعة"
          : pending.payment_reported_at
            ? "✅ سدد وبانتظار التأكيد"
            : "⏳ التسجيل غير مكتمل - بانتظار السداد"}
      </strong>
      <p>
        {course.is_free
          ? "تُفتح الدورة بعد تأكيد الإدارة."
          : `${pkgLabel ? `${pkgLabel}${price != null ? ` · ${price} ريال` : ""}. ` : ""}تُفتح الدورة بعد تأكيد السداد.`}
      </p>

      {!course.is_free && payment.bank ? (
        <pre className="crb-bank">{payment.bank}</pre>
      ) : null}

      {!course.is_free && !payment.bank ? (
        <div className="crb-missing">⚠️ بيانات الحساب البنكي غير متوفرة حاليًا. يرجى التواصل مع الإدارة لمعرفة طريقة السداد.</div>
      ) : null}

      {!course.is_free && payment.qr ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="crb-qr" src={payment.qr} alt="باركود السداد" />
      ) : null}

      {!course.is_free && !pending.payment_reported_at ? (
        <div className="crb-paybox" id={`course-receipt-${pending.id}`}>
          <b>بعد التحويل: إرفاق صورة الإيصال ثم «تم السداد».</b>
          <ReceiptUploadForm action={reportCoursePayment} hidden={{ request_id: pending.id }} />
        </div>
      ) : null}

      {!course.is_free && pending.payment_reported_at ? (
        <div className="crb-paid">✅ وصل الإيصال للإدارة، وتُفتح الدورة بعد التأكد من التحويل.</div>
      ) : null}

      <div className="crb-actions">
        {waLink ? (
          <a className="crb-wa" href={waLink} target="_blank" rel="noopener noreferrer">
            💬 {course.is_free ? "تواصل عبر واتساب" : "إرسال إيصال السداد عبر واتساب"}
          </a>
        ) : null}
        <form action={cancelCourseRequest}>
          <input type="hidden" name="request_id" value={pending.id} />
          <SubmitButton className="crb-cancel">إلغاء الطلب</SubmitButton>
        </form>
      </div>
      <style>{styles}</style>
    </div>
  );
}

const styles = `
  .crb{margin-top:10px;display:grid;gap:8px}
  .crb-packages{display:grid;grid-template-columns:1fr 1fr;gap:6px}
  .crb-pkg{display:flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:6px 8px;border-radius:10px;border:1px solid rgba(216,170,25,.35);background:rgba(216,170,25,.05);color:#f4e7bd;font-weight:800;font-size:.86rem;cursor:pointer;text-align:center}
  .crb-pkg.on{border-color:#f4d35e;background:rgba(216,170,25,.18);color:#f4d35e}
  .crb-pkg input{accent-color:#d8aa19}
  .crb-btn{width:100%;min-height:42px;border-radius:10px;border:1px solid rgba(244,211,94,.7);background:rgba(216,170,25,.12);color:#f4d35e;font-weight:1000;cursor:pointer;transition:transform .12s ease,background .18s ease}
  .crb-btn:hover:not(:disabled){transform:translateY(-1px);background:rgba(216,170,25,.22)}
  .crb-btn:disabled,.crb-cancel:disabled{opacity:.7;cursor:wait}
  .crb-pending{padding:12px;border-radius:12px;border:1px solid rgba(244,211,94,.4);background:linear-gradient(135deg,rgba(70,58,18,.45),rgba(25,22,14,.8))}
  .crb-pending strong{color:#f4d35e;font-weight:1000}
  .crb-pending p{margin:0;color:#e9dfc4;font-size:.9rem;line-height:1.7}
  .crb-bank{margin:0;white-space:pre-wrap;direction:rtl;font-family:inherit;font-size:.86rem;line-height:1.8;padding:9px 10px;border-radius:10px;background:rgba(0,0,0,.25);border:1px dashed rgba(216,170,25,.35);color:#f4e7bd}
  .crb-qr{width:150px;max-width:100%;border-radius:10px;background:#fff;padding:6px;justify-self:center}
  .crb-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .crb-wa{flex:1 1 200px;display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:6px 12px;border-radius:10px;background:#1f9d55;color:#fff;font-weight:900;text-decoration:none}
  .crb-missing{padding:9px 10px;border-radius:10px;border:1px solid rgba(255,120,120,.45);background:rgba(255,80,80,.08);color:#ffc4c4;font-size:.86rem;line-height:1.7}
  .crb-paybox{display:grid;gap:6px;padding:9px 10px;border-radius:10px;border:1px solid rgba(244,211,94,.45);background:rgba(216,170,25,.07);color:#f4e7bd;font-size:.86rem}
  .crb-paid{padding:9px 10px;border-radius:10px;border:1px solid rgba(85,205,140,.5);background:rgba(85,205,140,.09);color:#a6f0c6;font-weight:800;font-size:.88rem}
  .crb-cancel{min-height:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:transparent;color:#d9d2bf;font-weight:800;cursor:pointer}
  .gt-shell.gt-theme-light .crb-pkg{color:#5b4300;background:rgba(184,134,11,.05)}
  .gt-shell.gt-theme-light .crb-pkg.on{color:#8a6400;background:rgba(184,134,11,.14)}
  .gt-shell.gt-theme-light .crb-btn{color:#8a6400;background:rgba(184,134,11,.08);border-color:rgba(184,134,11,.55)}
  .gt-shell.gt-theme-light .crb-pending{background:#fffaf0;border-color:rgba(184,134,11,.4)}
  .gt-shell.gt-theme-light .crb-pending strong{color:#8a6400}
  .gt-shell.gt-theme-light .crb-pending p,.gt-shell.gt-theme-light .crb-bank{color:#3d3220}
  .gt-shell.gt-theme-light .crb-bank{background:#fff}
  .gt-shell.gt-theme-light .crb-cancel{color:#5b4f38;border-color:rgba(0,0,0,.18)}
`;
