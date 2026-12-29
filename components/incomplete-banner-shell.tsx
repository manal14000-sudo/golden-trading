"use client";

// غلاف شريط «التسجيل غير مكتمل»: زر ✕ يخفيه لبقية اليوم (لا يلغي الطلب)،
// وزر «إلغاء التسجيل» يلغي الطلب بعد تأكيد داخل الشريط.
import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

function riyadhDay() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(new Date());
}

function CancelSubmit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="gt-incomplete-cancel-yes" disabled={pending}>
      {pending ? "⏳" : "نعم، إلغاء"}
    </button>
  );
}

export function IncompleteBannerShell({
  storageKey,
  children,
  cancels,
}: {
  storageKey: string;
  children: React.ReactNode;
  cancels: { key: string; label: string; action: (fd: FormData) => void | Promise<void>; hidden?: Record<string, string> }[];
}) {
  const [hidden, setHidden] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const key = `${storageKey}-${riyadhDay()}`;

  useEffect(() => {
    try {
      setHidden(window.localStorage.getItem(key) === "1");
    } catch {
      setHidden(false);
    }
  }, [key]);

  if (hidden) return null;

  return (
    <div className="gt-incomplete" role="status">
      <button
        type="button"
        className="gt-incomplete-x"
        aria-label="إخفاء التنبيه"
        title="إخفاء التنبيه لليوم (الطلب يبقى، ويمكن السداد لاحقًا)"
        onClick={() => {
          try {
            window.localStorage.setItem(key, "1");
          } catch {
            // لا شيء
          }
          setHidden(true);
        }}
      >
        ✕
      </button>
      {children}
      <div className="gt-incomplete-cancels">
        {cancels.map((c) =>
          confirm === c.key ? (
            <form key={c.key} action={c.action} className="gt-incomplete-confirm">
              {Object.entries(c.hidden || {}).map(([k, v]) => (
                <input key={k} type="hidden" name={k} value={v} />
              ))}
              <span>إلغاء تسجيل {c.label}؟</span>
              <CancelSubmit />
              <button type="button" className="gt-incomplete-cancel-no" onClick={() => setConfirm(null)}>
                لا
              </button>
            </form>
          ) : (
            <button key={c.key} type="button" className="gt-incomplete-cancel" onClick={() => setConfirm(c.key)}>
              إلغاء التسجيل{cancels.length > 1 ? ` (${c.label})` : ""}
            </button>
          )
        )}
      </div>
    </div>
  );
}
