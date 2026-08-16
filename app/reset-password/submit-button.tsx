"use client";

import { useFormStatus } from "react-dom";

export default function ResetPasswordSubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="btn reset-submit-button"
      type="submit"
      disabled={pending}
      aria-disabled={pending}
    >
      {pending
        ? "جاري تحديث كلمة المرور..."
        : "حفظ كلمة المرور الجديدة"}
    </button>
  );
}
