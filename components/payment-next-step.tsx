"use client";

// نافذة تظهر مباشرة بعد طلب العضوية: «الخطوة التالية: السداد».
// توضح المبلغ والحساب البنكي، وزر ينقل إلى مكان رفع الإيصال.
import { useEffect, useState } from "react";

export function PaymentNextStep({
  planName,
  amount,
  bank,
  qr,
  title = "تم استلام طلب الاشتراك",
  activates = "العضوية",
  targetId = "receipt-upload",
}: {
  planName: string;
  amount: string;
  bank: string;
  qr: string;
  title?: string;
  activates?: string;
  targetId?: string;
}) {
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // نحذف ?requested=1 من الرابط حتى لا تعود النافذة عند تحديث الصفحة
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("requested")) {
        url.searchParams.delete("requested");
        window.history.replaceState(null, "", url.pathname + (url.search ? url.search : "") + url.hash);
      }
    } catch {
      // لا شيء
    }
  }, []);

  if (!open) return null;

  const goUpload = () => {
    setOpen(false);
    window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  };

  // الآيبان فقط (بدون مسافات) لِلصقه مباشرة في تطبيق البنك
  const ibanMatch = bank.toUpperCase().match(/SA\s*\d{2}(?:[\s-]*[0-9A-Z]){20}/);
  const iban = ibanMatch ? ibanMatch[0].replace(/[\s-]/g, "") : "";

  const copyBank = async () => {
    try {
      await navigator.clipboard.writeText(iban || bank);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // النسخ غير متاح
    }
  };

  return (
    <div className="gt-pns-backdrop" role="presentation" onClick={() => setOpen(false)}>
      <div className="gt-pns" role="dialog" aria-modal="true" aria-labelledby="gt-pns-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="gt-pns-x" onClick={() => setOpen(false)} aria-label="إغلاق">
          ✕
        </button>
        <div className="gt-pns-icon">✅</div>
        <h2 id="gt-pns-title">{title}</h2>
        <p className="gt-pns-plan">
          {planName}
          {amount ? (
            <>
              {" — "}
              <b>{amount}</b>
            </>
          ) : null}
        </p>

        <div className="gt-pns-next">
          <span className="gt-pns-badge">الخطوة التالية</span>
          <b>السداد ورفع الإيصال لتفعيل {activates}</b>
          <small>الطلب وحده لا يفعّل {activates}؛ يتم التفعيل بعد التأكد من التحويل.</small>
        </div>

        <ol className="gt-pns-steps">
          <li>
            <span>1</span>تحويل المبلغ إلى الحساب البنكي التالي.
          </li>
          <li>
            <span>2</span>رفع صورة إيصال التحويل والضغط على «✅ تم السداد».
          </li>
        </ol>

        {bank ? (
          <div className="gt-pns-bank">
            <pre>{bank}</pre>
            {iban ? (
              <div className="gt-pns-iban">
                <span>الآيبان</span>
                <bdi dir="ltr">{iban.replace(/(.{4})/g, "$1 ").trim()}</bdi>
              </div>
            ) : null}
            <button type="button" onClick={copyBank}>
              {copied ? "✅ تم نسخ الآيبان" : iban ? "📋 نسخ الآيبان" : "📋 نسخ بيانات الحساب"}
            </button>
          </div>
        ) : (
          <div className="gt-pns-missing">بيانات الحساب البنكي تُضاف قريبًا — للاستفسار: التواصل عبر واتساب.</div>
        )}

        {qr ? (
          <div className="gt-pns-qr">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="باركود السداد" />
            <span>أو مسح الباركود من تطبيق البنك</span>
          </div>
        ) : null}

        <p className="gt-pns-refund">⚠️ الرسوم غير قابلة للاسترداد.</p>

        <button type="button" className="gt-pns-go" onClick={goUpload}>
          📎 رفع إيصال السداد
        </button>
        <button type="button" className="gt-pns-later" onClick={() => setOpen(false)}>
          سأسدد لاحقًا
        </button>
      </div>
      <style>{`
.gt-pns-backdrop{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;padding:16px;direction:rtl}
.gt-pns{position:relative;width:min(460px,100%);max-height:90vh;overflow:auto;text-align:center;padding:24px 20px 16px;border-radius:20px;background:radial-gradient(120% 90% at 50% 0%,rgba(46,196,140,.16),transparent 60%),#111113;border:1px solid rgba(244,211,94,.5);color:#f3f0e6;box-shadow:0 24px 70px rgba(0,0,0,.6);font-family:inherit}
.gt-pns-x{position:absolute;top:12px;left:12px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#f3f0e6;font-size:15px;cursor:pointer}
.gt-pns-icon{font-size:40px;line-height:1;margin-bottom:6px}
.gt-pns h2{margin:0 0 4px;font-size:21px;color:#6ee7a1}
.gt-pns-plan{margin:0 0 12px;color:#ddd;font-size:14.5px}
.gt-pns-plan b{color:#f4d35e}
.gt-pns-next{display:flex;flex-direction:column;gap:4px;align-items:center;padding:12px;border-radius:14px;border:1.5px solid rgba(244,211,94,.6);background:rgba(244,211,94,.07);margin-bottom:12px}
.gt-pns-badge{font-size:11.5px;font-weight:900;color:#171208;background:#f4d35e;border-radius:999px;padding:2px 10px}
.gt-pns-next b{font-size:16px;color:#fff}
.gt-pns-next small{font-size:12px;color:#bbb}
.gt-pns-steps{list-style:none;margin:0 0 10px;padding:0;display:grid;gap:6px;text-align:right}
.gt-pns-steps li{display:flex;gap:8px;align-items:center;font-size:13.5px;color:#e5e5e5}
.gt-pns-steps li span{flex:0 0 auto;width:22px;height:22px;border-radius:50%;background:#f4d35e;color:#111;font-weight:1000;font-size:12px;display:inline-flex;align-items:center;justify-content:center}
.gt-pns-bank{border:1px solid #33353b;background:#16171b;border-radius:12px;padding:10px;margin-bottom:10px}
.gt-pns-bank pre{margin:0 0 8px;white-space:pre-wrap;font-family:inherit;font-size:13.5px;line-height:1.8;text-align:right;direction:rtl;color:#fff}
.gt-pns-iban{display:flex;flex-direction:column;gap:2px;align-items:center;margin:0 0 8px;padding:8px;border-radius:10px;background:rgba(244,211,94,.08);border:1px dashed rgba(244,211,94,.5)}
.gt-pns-iban span{font-size:11.5px;color:#d9c27a;font-weight:900}
.gt-pns-iban bdi{font-size:15px;font-weight:900;letter-spacing:.5px;color:#fff}
body:has(.gt-theme-light) .gt-pns-iban bdi{color:#111}
.gt-pns-bank button{border:1px solid rgba(244,211,94,.5);background:#1f1a0c;color:#f4d35e;border-radius:10px;padding:6px 12px;font-family:inherit;font-weight:900;cursor:pointer}
.gt-pns-missing{color:#ffb4b4;font-size:13px;margin-bottom:10px}
.gt-pns-qr{display:flex;flex-direction:column;align-items:center;gap:4px;margin-bottom:10px}
.gt-pns-qr img{width:150px;height:150px;object-fit:contain;background:#fff;border-radius:10px;padding:6px}
.gt-pns-qr span{font-size:12px;color:#aaa}
.gt-pns-refund{margin:0 0 12px;font-size:12.5px;color:#ffb4b4;font-weight:700}
.gt-pns-go{display:block;width:100%;padding:12px 14px;border-radius:14px;border:0;background:linear-gradient(135deg,#f4d35e,#d8aa19);color:#111;font-size:15.5px;font-weight:1000;font-family:inherit;cursor:pointer}
.gt-pns-later{margin-top:8px;background:none;border:0;color:#a9adb3;font-family:inherit;font-size:13px;cursor:pointer}
body:has(.gt-theme-light) .gt-pns{background:#fffdf6;color:#222}
body:has(.gt-theme-light) .gt-pns-plan,body:has(.gt-theme-light) .gt-pns-steps li{color:#333}
body:has(.gt-theme-light) .gt-pns-next b{color:#111}
body:has(.gt-theme-light) .gt-pns-bank{background:#fff;border-color:#e5e5e5}
body:has(.gt-theme-light) .gt-pns-bank pre{color:#111}
body:has(.gt-theme-light) .gt-pns h2{color:#1f8f4e}
      `}</style>
    </div>
  );
}
