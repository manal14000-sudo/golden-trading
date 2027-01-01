"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { playSoundWhenAllowed } from "@/lib/ui/sound";

// جرس تنبيهات المدربة في الشريط العلوي: عدد الطلبات الجديدة (تسجيل دورة، طلب عضوية، حساب جديد)،
// ويتحدث فورًا عند وصول طلب.
// يلمع باستمرار ما دام فيه طلب جديد لين تُفتح صفحة التنبيهات،
// ويرن «رن رن» عند فتح المنصة وفيه طلب جديد، وعند وصول طلب والمنصة مفتوحة.

let rangOnOpen = false; // رنّة واحدة عند فتح المنصة

// طلبات الاشتراك والسداد: تنبيه صوتي يتكرر لمدة دقيقة حتى تنتبه المدربة
const ALARM_KINDS = new Set(["membership_request", "membership_paid", "course_request", "course_paid"]);
const ALARM_MS = 60_000;
const ALARM_EVERY_MS = 3_000;
const ALARM_TITLES: Record<string, string> = {
  membership_request: "طلب اشتراك جديد",
  membership_paid: "متدرب أبلغ عن السداد",
  course_request: "طلب تسجيل في دورة",
  course_paid: "متدرب أبلغ عن سداد رسوم دورة",
};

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
  const [alarm, setAlarm] = useState<string | null>(null);
  // فيه طلب اشتراك أو سداد لم يُقرأ؟ الجرس يومض بالأحمر
  const [urgent, setUrgent] = useState(false);
  const alarmTimer = useRef<number | null>(null);
  const alarmStop = useRef<number | null>(null);

  const stopAlarm = () => {
    if (alarmTimer.current) window.clearInterval(alarmTimer.current);
    if (alarmStop.current) window.clearTimeout(alarmStop.current);
    alarmTimer.current = null;
    alarmStop.current = null;
    setAlarm(null);
  };

  const startAlarm = (kind: string) => {
    stopAlarm();
    const sound = kind === "membership_paid" || kind === "course_paid" ? "payment" : "bell";
    setAlarm(ALARM_TITLES[kind] || "طلب جديد");
    playSoundWhenAllowed(sound);
    alarmTimer.current = window.setInterval(() => playSoundWhenAllowed(sound), ALARM_EVERY_MS);
    alarmStop.current = window.setTimeout(stopAlarm, ALARM_MS);
  };

  // إيقاف التنبيه عند فتح صفحة التنبيهات أو مغادرة المكوّن
  useEffect(() => {
    if (onInbox) stopAlarm();
  }, [onInbox]);
  useEffect(() => () => stopAlarm(), []);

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
      const { count: urgentCount } = await supabase
        .from("admin_notifications")
        .select("id", { count: "exact", head: true })
        .is("read_at", null)
        .in("kind", [...ALARM_KINDS]);
      if (active) setUrgent((urgentCount || 0) > 0);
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
            if (ALARM_KINDS.has(kind) && pathname !== "/admin/notifications") {
              // طلب اشتراك أو سداد: تنبيه يتكرر لمدة دقيقة
              startAlarm(kind);
            } else {
              // السداد بصوت «كاشير» مميز، والطلبات بجرس «رن رن»
              playSoundWhenAllowed(kind === "membership_paid" || kind === "course_paid" ? "payment" : "bell");
            }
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
    <>
    {alarm ? (
      <div className="gt-bell-alarm" role="alert">
        <span className="gt-bell-alarm-ico">🔔</span>
        <strong>{alarm}</strong>
        <Link href="/admin/notifications" className="gt-bell-alarm-go" onClick={stopAlarm}>
          فتح التنبيهات
        </Link>
        <button type="button" className="gt-bell-alarm-stop" onClick={stopAlarm}>
          🔕 إيقاف التنبيه
        </button>
      </div>
    ) : null}
    <Link
      href="/admin/notifications"
      className={`gt-topcal-btn gt-bell${ring || alarm ? " ring" : ""}${count > 0 && !onInbox ? " glow" : ""}${(urgent || alarm) && !onInbox ? " urgent" : ""}`}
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
        /* طلب اشتراك أو سداد: وميض أحمر واضح */
        .gt-bell.urgent { color: #ff4d5e; border-color: #ff4d5e !important; animation: gtBellRed 1s ease-in-out infinite !important; }
        .gt-bell.urgent::after { background: linear-gradient(110deg, transparent 30%, rgba(255,120,130,.75) 50%, transparent 70%) no-repeat !important; background-size: 250% 100% !important; }
        .gt-bell.urgent .gt-bell-count { background: #ff1f3d; animation: gtBellRedCount 1s ease-in-out infinite; }
        @keyframes gtBellRed {
          0%, 100% { box-shadow: 0 0 0 0 rgba(255,31,61,0); background-color: transparent; }
          50% { box-shadow: 0 0 0 3px rgba(255,31,61,.25), 0 0 20px rgba(255,31,61,.85); background-color: rgba(255,31,61,.14); }
        }
        @keyframes gtBellRedCount { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.18); } }
        @media (prefers-reduced-motion: reduce) { .gt-bell.urgent, .gt-bell.urgent .gt-bell-count { animation: none !important; box-shadow: 0 0 14px rgba(255,31,61,.8); } }
        .gt-bell-alarm {
          position: fixed; top: 14px; left: 50%; transform: translateX(-50%); z-index: 10000;
          display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center;
          padding: 10px 14px; border-radius: 16px; direction: rtl; max-width: calc(100vw - 24px);
          background: #2a0a0f; color: #fff1f2; border: 2px solid #ff4d5e;
          box-shadow: 0 12px 34px rgba(0,0,0,.55); animation: gtAlarmPulse 1.2s ease-in-out infinite;
        }
        .gt-bell-alarm strong { font-size: 15px; }
        .gt-bell-alarm-ico { font-size: 20px; }
        .gt-bell-alarm-go, .gt-bell-alarm-stop {
          padding: 7px 12px; border-radius: 10px; font-weight: 800; font-size: 13px; cursor: pointer;
          font-family: inherit; text-decoration: none;
        }
        .gt-bell-alarm-go { background: linear-gradient(180deg,#e3b72a,#b8901a); color: #1a1404; border: 0; }
        .gt-bell-alarm-stop { background: rgba(255,255,255,.08); color: #fff4cf; border: 1px solid rgba(255,255,255,.25); }
        @keyframes gtAlarmPulse {
          0%, 100% { box-shadow: 0 12px 34px rgba(0,0,0,.55), 0 0 0 0 rgba(255,77,94,.7); }
          50% { box-shadow: 0 12px 34px rgba(0,0,0,.55), 0 0 0 9px rgba(255,77,94,0); }
        }
      `}</style>
    </Link>
    </>
  );
}
