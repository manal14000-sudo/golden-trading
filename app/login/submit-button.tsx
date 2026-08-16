"use client";

import { useFormStatus } from "react-dom";

export default function LoginSubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="btn login-submit-button"
      type="submit"
      disabled={pending}
      aria-disabled={pending}
    >
      {pending ? "جاري تسجيل الدخول..." : "دخول المنصة"}
    </button>
  );
}
