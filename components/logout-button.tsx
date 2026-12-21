"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type LogoutButtonProps = {
  /*
    text: الزر النصي القديم.
    icon: أيقونة ذهبية (باب وسهم) تظهر تحت الاسم في الشريط العلوي.
  */
  variant?: "text" | "icon";
};

function DoorArrowIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* الباب */}
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      {/* السهم للخارج */}
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

export function LogoutButton({
  variant = "text",
}: LogoutButtonProps) {
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function logout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.signOut();

      if (error) {
        console.error("Logout error:", error);
        setIsLoggingOut(false);
        return;
      }

      window.location.href = "/login";
    } catch (error) {
      console.error("Logout error:", error);
      setIsLoggingOut(false);
    }
  }

  if (variant === "icon") {
    return (
      <button
        className="gt-logout-icon"
        type="button"
        onClick={logout}
        disabled={isLoggingOut}
        aria-busy={isLoggingOut}
        aria-label="تسجيل الخروج"
        title="تسجيل الخروج"
      >
        <span className="gt-logout-icon-circle">
          <DoorArrowIcon />
        </span>
        <span className="gt-logout-icon-label">
          {isLoggingOut ? "جاري الخروج..." : "خروج"}
        </span>
      </button>
    );
  }

  return (
    <button
      className="logout"
      type="button"
      onClick={logout}
      disabled={isLoggingOut}
      aria-busy={isLoggingOut}
      style={{
        cursor: isLoggingOut ? "wait" : "pointer",
        opacity: isLoggingOut ? 0.7 : 1,
        transform: isLoggingOut ? "scale(0.97)" : "scale(1)",
        transition:
          "transform 0.15s ease, opacity 0.15s ease",
      }}
    >
      {isLoggingOut
        ? "جاري تسجيل الخروج..."
        : "تسجيل الخروج"}
    </button>
  );
}
