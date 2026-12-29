"use client";

// نافذة «باقي خطوة واحدة لإتمام التسجيل»: تظهر بعد طلب العضوية أو الدورة،
// وتظهر أيضًا لأصحاب الطلبات القديمة التي لم تُسدَّد (مرة في كل جلسة لكل طلب).
// فيها: المبلغ وبيانات الحساب البنكي مع نسخ الآيبان، وإرفاق الإيصال، وزر «تم السداد».
import { useEffect, useState } from "react";
import { ReceiptUploadForm } from "@/components/receipt-upload-form";

// نافذة واحدة فقط تفتح تلقائيًا في الصفحة حتى لو كان هناك أكثر من طلب
let autoOpened = false;

export function extractIban(bank: string) {
  const m = bank.toUpperCase().match(/SA\s*\d{2}(?:[\s-]*[0-9A-Z]){20}/);
  return m ? m[0].replace(/[\s-]/g, "") : "";
}

export function PaymentNextStep({
  itemName,
  amount,
  bank,
  qr,
  whatsapp = "",
  action,
  hidden,
  sessionKey,
  forceOpen = false,
  autoOpen = true,
  openSignal,
}: {
  itemName: string;
  amount: string;
  bank: string;
  qr: string;
  whatsapp?: string;
  action: (formData: FormData) => void | Promise<void>;
  hidden?: Record<string, string>;
  sessionKey: string;
  forceOpen?: boolean;
  autoOpen?: boolean;
  openSignal?: number;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const iban = extractIban(bank);

  useEffect(() => {
    if (!autoOpen && !forceOpen) return;
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(sessionKey) === "1";
    } catch {
      seen = false;
    }
    if ((forceOpen || !seen) && !autoOpened) {
      autoOpened = true;
      setOpen(true);
    }
    // نحذف ?requested من الرابط حتى لا تعود النافذة كأنه طلب جديد عند التحديث
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("requested")) {
        url.searchParams.delete("requested");
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      }
    } catch {
      // لا شيء
    }
  }, [sessionKey, forceOpen, autoOpen]);

  useEffect(() => {
    if (openSignal) setOpen(true);
  }, [openSignal]);

  if (!open) return null;

  const close = () => {
    try {
      window.sessionStorage.setItem(sessionKey, "1");
    } catch {
      // لا شيء
    }
    setOpen(false);
  };

  const copyIban = async () => {
    try {
      await navigator.clipboard.writeText(iban || bank);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // النسخ غير متاح
    }
  };

  const wa = whatsapp.replace(/\D/g, "");

  return (
    <div className="gt-pns-backdrop" role="presentation" onClick={close}>
      <div className="gt-pns" role="dialog" aria-modal="true" aria-labelledby="gt-pns-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="gt-pns-x" onClick={close} aria-label="إغلاق">
          ✕
        </button>
        <div className="gt-pns-icon">⏳</div>
        <h2 id="gt-pns-title">باقي خطوة واحدة لإتمام التسجيل</h2>
        <span className="gt-pns-status">غير مكتمل - بانتظار السداد</span>
        <p className="gt-pns-plan">{itemName}</p>

        <section className="gt-pns-step">
          <h3>
            <span>1</span> المبلغ المطلوب وبيانات التحويل
          </h3>
          {amount ? <div className="gt-pns-amount">{amount}</div> : null}
          {bank ? (
            <div className="gt-pns-bank">
              <pre>{bank}</pre>
              {iban ? (
                <div className="gt-pns-iban">
                  <span>الآيبان</span>
                  <bdi dir="ltr">{iban.replace(/(.{4})/g, "$1 ").trim()}</bdi>
                </div>
              ) : null}
              <button type="button" onClick={copyIban}>
                {copied ? "✅ تم نسخ الآيبان" : iban ? "📋 نسخ رقم الآيبان" : "📋 نسخ بيانات الحساب"}
              </button>
            </div>
          ) : (
            <div className="gt-pns-missing">
              ⚠️ بيانات الحساب البنكي غير متوفرة حاليًا. يرجى التواصل مع الإدارة لمعرفة طريقة السداد.
              {wa ? (
                <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">
                  💬 تواصل عبر واتساب
                </a>
              ) : null}
            </div>
          )}
          {qr ? (
            <div className="gt-pns-qr">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="باركود السداد" />
              <span>أو مسح الباركود من تطبيق البنك</span>
            </div>
          ) : null}
        </section>

        <section className="gt-pns-step">
          <h3>
            <span>2</span> إرفاق صورة الإيصال ثم «تم السداد»
          </h3>
          <ReceiptUploadForm action={action} hidden={hidden} />
        </section>

        <p className="gt-pns-refund">⚠️ الرسوم غير قابلة للاسترداد. يتم التفعيل بعد التأكد من التحويل.</p>
        <button type="button" className="gt-pns-later" onClick={close}>
          سأسدد لاحقًا
        </button>
      </div>
      <style>{`
.gt-pns-backdrop{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;padding:14px;direction:rtl}
.gt-pns{position:relative;width:min(500px,100%);max-height:92vh;overflow:auto;text-align:center;padding:22px 18px 14px;border-radius:20px;background:radial-gradient(120% 90% at 50% 0%,rgba(244,211,94,.14),transparent 60%),#111113;border:1px solid rgba(244,211,94,.55);color:#f3f0e6;box-shadow:0 24px 70px rgba(0,0,0,.6);font-family:inherit}
.gt-pns-x{position:absolute;top:12px;left:12px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#f3f0e6;font-size:15px;cursor:pointer}
.gt-pns-icon{font-size:38px;line-height:1;margin-bottom:6px}
.gt-pns h2{margin:0 0 6px;font-size:20px !important;line-height:1.4 !important;color:#f4d35e}
.gt-pns-status{display:inline-block;font-size:12px;font-weight:900;color:#ffd0a0;background:rgba(245,158,11,.14);border:1px solid rgba(245,158,11,.55);border-radius:999px;padding:3px 12px;margin-bottom:6px}
.gt-pns-plan{margin:0 0 12px;color:#ddd;font-size:14px}
.gt-pns-step{text-align:right;border:1px solid #2c2e34;background:#15161a;border-radius:14px;padding:12px;margin-bottom:10px}
.gt-pns-step h3{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-size:15px !important;line-height:1.5 !important;color:#fff}
.gt-pns-step h3 span{flex:0 0 auto;width:24px;height:24px;border-radius:50%;background:#f4d35e;color:#111;font-weight:1000;font-size:13px;display:inline-flex;align-items:center;justify-content:center}
.gt-pns-amount{font-size:22px;font-weight:1000;color:#f4d35e;text-align:center;margin-bottom:8px}
.gt-pns-bank pre{margin:0 0 8px;white-space:pre-wrap;font-family:inherit;font-size:13px;line-height:1.8;direction:rtl;color:#ddd}
.gt-pns-iban{display:flex;flex-direction:column;gap:2px;align-items:center;margin:0 0 8px;padding:8px;border-radius:10px;background:rgba(244,211,94,.08);border:1px dashed rgba(244,211,94,.5)}
.gt-pns-iban span{font-size:11.5px;color:#d9c27a;font-weight:900}
.gt-pns-iban bdi{font-size:15px;font-weight:900;letter-spacing:.5px;color:#fff}
.gt-pns-bank button{display:block;margin:0 auto;border:1px solid rgba(244,211,94,.5);background:#1f1a0c;color:#f4d35e;border-radius:10px;padding:7px 14px;font-family:inherit;font-weight:900;cursor:pointer}
.gt-pns-missing{color:#ffb4b4;font-size:13px;line-height:1.8;display:flex;flex-direction:column;gap:6px;align-items:center;text-align:center}
.gt-pns-missing a{color:#7fe3a8;font-weight:900;text-decoration:none}
.gt-pns-qr{display:flex;flex-direction:column;align-items:center;gap:4px;margin-top:10px}
.gt-pns-qr img{width:140px;height:140px;object-fit:contain;background:#fff;border-radius:10px;padding:6px}
.gt-pns-qr span{font-size:12px;color:#aaa}
.gt-pns-refund{margin:4px 0 8px;font-size:12px;color:#ffb4b4;font-weight:700}
.gt-pns-later{background:none;border:0;color:#a9adb3;font-family:inherit;font-size:13px;cursor:pointer}
body:has(.gt-theme-light) .gt-pns{background:#fffdf6;color:#222}
body:has(.gt-theme-light) .gt-pns-step{background:#fff;border-color:#e8e3d3}
body:has(.gt-theme-light) .gt-pns-step h3,body:has(.gt-theme-light) .gt-pns-iban bdi{color:#111}
body:has(.gt-theme-light) .gt-pns-bank pre,body:has(.gt-theme-light) .gt-pns-plan{color:#333}
body:has(.gt-theme-light) .gt-pns h2,body:has(.gt-theme-light) .gt-pns-amount{color:#8a6d16}
      `}</style>
    </div>
  );
}
