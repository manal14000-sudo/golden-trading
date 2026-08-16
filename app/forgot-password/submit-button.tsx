"use client";

import { useFormStatus } from "react-dom";

export default function ForgotPasswordSubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="btn forgot-submit-button"
      type="submit"
      disabled={pending}
      aria-disabled={pending}
    >
      {pending
        ? "جاري إرسال الرابط..."
        : "إرسال رابط الاستعادة"}
    </button>
  );
}
