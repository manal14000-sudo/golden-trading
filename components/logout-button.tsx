"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function LogoutButton() {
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
