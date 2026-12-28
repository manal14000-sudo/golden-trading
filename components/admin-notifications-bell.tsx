"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { playSoundWhenAllowed } from "@/lib/ui/sound";

// جرس تنبيهات المدربة في الشريط العلوي: عدد الطلبات الجديدة (تسجيل دورة، طلب عضوية، حساب جديد)،
// ويتحدث فورًا عند وصول طلب.
// يلمع باستمرار ما دام فيه طلب جديد لين تُفتح صفحة التنبيهات،
// ويرن «رن رن» عند فتح المنصة وفيه طلب جديد، وعند وصول طلب والمنصة مفتوحة.

let rangOnOpen = false; // رنّة واحدة عند فتح المنصة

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

  const onInbox = pathname === "/admin/notifications";

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    const load = async (ringIfNew = false) => {
      const { count: unread, error } = await supabase
        .from("admin_notifications")
        .select("id", { count: "exact", head: true })
        .is("read_at", null);
      if (!active || error) return;
      const total = unread || 0;
      setCount(total);
      if (ringIfNew && total > 0 && !rangOnOpen && pathname !== "/admin/notifications") {
        rangOnOpen = true;
        playSoundWhenAllowed("bell");
      }
    };

    load(true);

    const channel = supabase
      .channel("gt-admin-notifications")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "admin_notifications" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setRing(true);
            window.setTimeout(() => setRing(false), 6000);
            const kind = String((payload.new as { kind?: string } | null)?.kind || "");
            // السداد بصوت «كاشير» مميز، والطلبات بجرس «رن رن»
            playSoundWhenAllowed(kind === "membership_paid" || kind === "course_paid" ? "payment" : "bell");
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
      className={`gt-topcal-btn gt-bell${ring ? " ring" : ""}${count > 0 && !onInbox ? " glow" : ""}`}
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
          box-shadow: 0 0 0 2px rgba(10,11,14,.9); z-index: 2;
        }
        .gt-bell.glow { animation: gtBellGlow 1.8s ease-in-out infinite; border-color: rgba(244,211,94,.85); }
        .gt-bell.glow::after {
          content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; z-index: 1;
          background: linear-gradient(110deg, transparent 30%, rgba(255,240,190,.9) 50%, transparent 70%) no-repeat;
          background-size: 250% 100%; animation: gtBellSweep 1.8s ease-in-out infinite;
        }
        @keyframes gtBellGlow {
          0%, 100% { box-shadow: 0 0 0 rgba(244,211,94,0); }
          50% { box-shadow: 0 0 18px rgba(244,211,94,.8); }
        }
        @keyframes gtBellSweep {
          from { background-position: 130% 0; }
          to { background-position: -130% 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .gt-bell.glow, .gt-bell.glow::after { animation: none; }
          .gt-bell.glow { box-shadow: 0 0 12px rgba(244,211,94,.7); }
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
