"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// جرس تنبيهات المدربة في الشريط العلوي: عدد الطلبات الجديدة (تسجيل دورة، طلب عضوية، حساب جديد)،
// ويتحدث فورًا عند وصول طلب.

function BellIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

export function AdminNotificationsBell() {
  const pathname = usePathname();
  const [count, setCount] = useState(0);
  const [ring, setRing] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    const load = async () => {
      const { count: unread, error } = await supabase
        .from("admin_notifications")
        .select("id", { count: "exact", head: true })
        .is("read_at", null);
      if (active && !error) setCount(unread || 0);
    };

    load();

    const channel = supabase
      .channel("gt-admin-notifications")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "admin_notifications" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setRing(true);
            window.setTimeout(() => setRing(false), 6000);
          }
          load();
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [pathname]);

  const label = count > 0 ? `التنبيهات: ${count} جديد` : "التنبيهات";

  return (
    <Link
      href="/admin/notifications"
      className={`gt-topcal-btn gt-bell${ring ? " ring" : ""}`}
      aria-label={label}
      title={label}
    >
      <BellIcon />
      {count > 0 ? <span className="gt-bell-count">{count > 99 ? "99+" : count}</span> : null}
      <style>{`
        .gt-bell { position: relative; overflow: visible; }
        .gt-bell-count {
          position: absolute; top: -6px; left: -6px; min-width: 20px; height: 20px; padding: 0 5px;
          border-radius: 999px; background: #e5484d; color: #fff; font-size: 11px; font-weight: 900;
          display: inline-flex; align-items: center; justify-content: center; line-height: 1;
          box-shadow: 0 0 0 2px rgba(10,11,14,.9);
        }
        .gt-bell.ring svg { animation: gtBellRing 1s ease-in-out 3; transform-origin: 50% 10%; }
        @keyframes gtBellRing {
          0%, 100% { transform: rotate(0); }
          20% { transform: rotate(14deg); }
          40% { transform: rotate(-12deg); }
          60% { transform: rotate(8deg); }
          80% { transform: rotate(-5deg); }
        }
        @media (prefers-reduced-motion: reduce) { .gt-bell.ring svg { animation: none; } }
      `}</style>
    </Link>
  );
}
