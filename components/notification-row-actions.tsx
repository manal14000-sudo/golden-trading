"use client";

// أزرار التنبيه في صفحة تنبيهات الإدارة: 📁 أرشفة (أو ↩️ إرجاع) و🗑️ حذف بتأكيد داخل الصفحة.
import { useState } from "react";
import { useFormStatus } from "react-dom";

function Btn({ children, className, title }: { children: React.ReactNode; className: string; title: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} title={title} aria-label={title} disabled={pending}>
      {pending ? "⏳" : children}
    </button>
  );
}

export function NotificationRowActions({
  id,
  archived,
  archiveAction,
  restoreAction,
  deleteAction,
}: {
  id: string;
  archived: boolean;
  archiveAction: (fd: FormData) => Promise<void>;
  restoreAction: (fd: FormData) => Promise<void>;
  deleteAction: (fd: FormData) => Promise<void>;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="an-row-acts" onClick={(e) => e.stopPropagation()}>
      <form action={archived ? restoreAction : archiveAction}>
        <input type="hidden" name="id" value={id} />
        <Btn className="an-act" title={archived ? "إرجاع من الأرشيف" : "أرشفة"}>{archived ? "↩️" : "📁"}</Btn>
      </form>
      {confirm ? (
        <form action={deleteAction} className="an-confirm">
          <input type="hidden" name="id" value={id} />
          <span>حذف نهائي؟</span>
          <Btn className="an-act danger" title="تأكيد الحذف">نعم</Btn>
          <button type="button" className="an-act" onClick={() => setConfirm(false)}>
            لا
          </button>
        </form>
      ) : (
        <button type="button" className="an-act" title="حذف" aria-label="حذف" onClick={() => setConfirm(true)}>
          🗑️
        </button>
      )}
    </div>
  );
}
