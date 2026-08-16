"use client";

import { useFormStatus } from "react-dom";

export default function SignupSubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="btn signup-button"
      type="submit"
      disabled={pending}
      aria-disabled={pending}
    >
      {pending
        ? "جاري إرسال الطلب..."
        : "إرسال طلب العضوية"}
    </button>
  );
}
