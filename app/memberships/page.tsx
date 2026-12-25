import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import {
  MembershipCompareTable,
  MembershipPlanCards,
  MEMBERSHIP_PLANS_CSS,
} from "@/components/membership-plans";
import { DEFAULT_PLANS } from "@/lib/membership/plans";

export const metadata: Metadata = {
  title: "العضويات والاشتراك — التداول الذهبي",
};

// صفحة عامة: عضويات المنصة وأسعارها وآلية الاشتراك
// السعر بالدولار تحت السعر بالريال (1 دولار = 3.75 ريال)

export default function MembershipsPage() {
  return (
    <main className="plans-page" dir="rtl">
      <style>{MEMBERSHIP_PLANS_CSS}</style>
      <style>{`
        .plans-page {
          min-height: 100vh;
          padding: 34px 18px 60px;
          background:
            radial-gradient(circle at 50% -10%, rgba(216,170,25,.16), transparent 42%),
            linear-gradient(180deg, #0b0c0f, #060709);
          color: #f3f0e6;
        }
        .plans-wrap { max-width: 1080px; margin: 0 auto; }
        .plans-brand { display: flex; align-items: center; justify-content: center; gap: 12px; margin-bottom: 18px; }
        .plans-brand h1 { margin: 0; color: #f4d35e; font-size: 26px; }
        .plans-brand small { color: rgba(243,240,230,.65); }
        .plans-title { text-align: center; margin: 0 0 6px; font-size: 30px; font-weight: 900; }
        .plans-sub { text-align: center; margin: 0 auto 28px; max-width: 640px; color: rgba(243,240,230,.72); line-height: 1.8; }
        .plans-note { text-align: center; margin: 14px auto 0; color: rgba(243,240,230,.6); font-size: 13px; }
        .plans-section-title { margin: 40px 0 14px; font-size: 22px; font-weight: 900; text-align: center; }
        .steps { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
        .step {
          padding: 16px 14px; border-radius: 16px;
          border: 1px solid rgba(216,170,25,.25); background: rgba(216,170,25,.04);
        }
        .step-num {
          width: 32px; height: 32px; border-radius: 50%;
          display: inline-flex; align-items: center; justify-content: center;
          background: #d8aa19; color: #1b1300; font-weight: 900; margin-bottom: 8px;
        }
        .step h3 { margin: 0 0 6px; font-size: 16px; }
        .step p { margin: 0; color: rgba(243,240,230,.72); font-size: 13.5px; line-height: 1.75; }

        .plans-extra { margin-top: 22px; display: grid; gap: 10px; }
        .plans-extra div {
          padding: 12px 14px; border-radius: 12px;
          background: rgba(255,255,255,.03); border: 1px solid rgba(255,255,255,.08);
          line-height: 1.8; font-size: 14px;
        }
        .plans-disclaimer { margin-top: 26px; text-align: center; color: rgba(243,240,230,.5); font-size: 12.5px; }
        .plans-links { margin-top: 18px; display: flex; justify-content: center; gap: 16px; flex-wrap: wrap; }
        .plans-links a { color: #f4d35e; font-weight: 800; text-decoration: none; }

        @media (max-width: 820px) {
          .steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .plans-title { font-size: 24px; }
        }
        @media (max-width: 480px) {
          .steps { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="plans-wrap">
        <div className="plans-brand">
          <span className="gt-tiger" data-tiger>
            <Image src="/tiger-logo.png" alt="شعار التداول الذهبي" width={56} height={56} priority />
          </span>
          <div>
            <h1>التداول الذهبي</h1>
            <small>تعلّم • تداول • احتراف</small>
          </div>
        </div>

        <h2 className="plans-title">عضويات منصة التداول الذهبي</h2>
        <p className="plans-sub">
          ثلاث عضويات حسب نوع التداول. السعر بالدولار تحت السعر بالريال، حتى تسهل مقارنة تكلفة الاشتراك
          بالقيمة المالية للصفقات المتابَعة.
        </p>

        <MembershipPlanCards plans={DEFAULT_PLANS} />

        <p className="plans-note">💎 العضوية الماسية تشمل جميع مزايا العضويتين الفضية والذهبية.</p>

        <h2 className="plans-section-title">مقارنة المزايا</h2>
        <MembershipCompareTable />

        <h2 className="plans-section-title">آلية الاشتراك</h2>
        <div className="steps">
          <div className="step">
            <span className="step-num">1</span>
            <h3>اختيار العضوية</h3>
            <p>الفضية للأسهم، والذهبية للأوبشن، والماسية للاثنين معًا.</p>
          </div>
          <div className="step">
            <span className="step-num">2</span>
            <h3>إنشاء الحساب</h3>
            <p>من «طلب عضوية جديدة» بالاسم والبريد الإلكتروني، ثم تأكيد البريد من الرسالة المرسلة.</p>
          </div>
          <div className="step">
            <span className="step-num">3</span>
            <h3>السداد والتواصل</h3>
            <p>بعد الدخول للمنصة: اختيار العضوية من «عضويتي والاشتراك»، ثم التحويل البنكي وإرسال الإيصال عبر واتساب.</p>
          </div>
          <div className="step">
            <span className="step-num">4</span>
            <h3>تفعيل العضوية</h3>
            <p>بعد اعتماد الإدارة يُفتح محتوى العضوية، وتُرسل دعوة قنوات التليجرام الخاصة بها.</p>
          </div>
        </div>

        <div className="plans-extra">
          <div>
            🎓 <b>الأكاديمية:</b> الدورات التدريبية متاحة برسوم مستقلة دون اشتراط وجود عضوية شهرية.
          </div>
          <div>
            💵 <b>الأسعار بالدولار</b> تقريبية بسعر 3.75 ريال للدولار.
          </div>
        </div>

        <div className="plans-links">
          <Link href="/courses">الدورات التدريبية</Link>
          <Link href="/signup">طلب عضوية جديدة</Link>
          <Link href="/login">تسجيل الدخول للأعضاء</Link>
        </div>

        <p className="plans-disclaimer">
          المحتوى والصفقات المعروضة لأغراض تعليمية وتدريبية وليست توصية شراء أو بيع.
        </p>
      </div>
    </main>
  );
}
