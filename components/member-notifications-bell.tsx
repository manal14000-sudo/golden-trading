"use client";

// جرس المتدرب: تنبيهات العضوية والرسوم فقط (تفعيل، تجديد، وصول الإيصال، فتح دورة، رفض، قرب الانتهاء).
// ونافذة «🎉 تم تفعيل العضوية» تظهر لأول تنبيه تفعيل غير مقروء.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";

type Row = { id: string; kind: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string };

const ICONS: Record<string, string> = {
  membership_activated: "✅",
  membership_trial: "🎁",
  membership_rejected: "✕",
  payment_received: "💰",
  course_opened: "🔓",
  course_rejected: "✕",
  expiry: "⏳",
  course_soon: "📅",
};

const TIME_FMT = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { timeZone: "Asia/Riyadh", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });

function riyadhDay(ms: number) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}

/** تذكير قرب الانتهاء (لا يُخزَّن): 5 أيام، يومان، آخر يوم */
function expiryItem(end: string | null, paid: boolean): Row | null {
  if (!end || !paid) return null;
  const endMs = Date.parse(end);
  if (!Number.isFinite(endMs) || new Date(endMs).getUTCFullYear() >= 2099) return null;
  const days = Math.round((Date.parse(riyadhDay(endMs) + "T00:00:00Z") - Date.parse(riyadhDay(Date.now()) + "T00:00:00Z")) / 864e5);
  if (![5, 2, 0].includes(days)) return null;
  return {
    id: `expiry-${riyadhDay(Date.now())}`,
    kind: "expiry",
    title: days === 0 ? "اليوم آخر يوم في العضوية" : days === 2 ? "تبقى يومان على انتهاء العضوية" : "تبقى 5 أيام على انتهاء العضوية",
    body: "يمكن التجديد مبكرًا، ويبدأ التجديد بعد نهاية العضوية الحالية.",
    link: "/dashboard/membership",
    read_at: null,
    created_at: new Date().toISOString(),
  };
}

function virtualRead(id: string) {
  try {
    return window.localStorage.getItem(`gt-vread-${id}`) === "1";
  } catch {
    return false;
  }
}

export function MemberNotificationsBell({ subscriptionEnd, paidActive }: { subscriptionEnd: string | null; paidActive: boolean }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [open, setOpen] = useState(false);
  const [celebrate, setCelebrate] = useState<Row | null>(null);
  const [expiryRead, setExpiryRead] = useState(false);
  const [courseSoon, setCourseSoon] = useState<Row[]>([]);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("member_notifications")
        .select("id, kind, title, body, link, read_at, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30);
      // تذكير: تبقى يومان على بدء دورة مسجّل فيها المتدرب
      try {
        const { data: access } = await supabase
          .from("academy_course_access")
          .select("course_id, academy_courses(title, course_details)")
          .eq("user_id", user.id)
          .eq("is_active", true);
        const target = (() => {
          const d = new Date(riyadhDay(Date.now()) + "T12:00:00Z");
          d.setUTCDate(d.getUTCDate() + 2);
          return d.toISOString().slice(0, 10);
        })();
        const soon: Row[] = [];
        for (const a of (access || []) as unknown as { course_id: string; academy_courses: { title: string | null; course_details: { start_date?: string | null } | null } | null }[]) {
          if (a.academy_courses?.course_details?.start_date === target) {
            soon.push({
              id: `course-soon-${a.course_id}-${target}`,
              kind: "course_soon",
              title: `تبقى يومان على بدء دورة «${a.academy_courses.title || "الدورة"}»`,
              body: "الاستعداد للدورة ومراجعة تفاصيلها في الأكاديمية.",
              link: `/dashboard/academy#course-${a.course_id}`,
              read_at: null,
              created_at: new Date().toISOString(),
            });
          }
        }
        if (alive) setCourseSoon(soon);
      } catch {
        // لا شيء
      }
      if (!alive) return;
      const list = (data || []) as Row[];
      setRows(list);
      const act = list.find((r) => !r.read_at && (r.kind === "membership_activated" || r.kind === "membership_trial"));
      if (act) setCelebrate(act);
    };
    load();
    const t = window.setInterval(load, 120000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);

  const expiry = expiryItem(subscriptionEnd, paidActive);
  const virtual = (mounted ? [...(expiry ? [expiry] : []), ...courseSoon] : []).map((r) => ({ ...r, read_at: virtualRead(r.id) ? "1" : null }));
  const items = [...virtual, ...rows];
  const unread = items.filter((r) => !r.read_at).length;

  const isVirtual = (id: string) => id.startsWith("expiry-") || id.startsWith("course-soon-");
  const markRead = async (ids: string[]) => {
    const real = ids.filter((id) => !isVirtual(id));
    const virt = ids.filter(isVirtual);
    if (virt.length) {
      try {
        virt.forEach((id) => window.localStorage.setItem(`gt-vread-${id}`, "1"));
      } catch {
        // لا شيء
      }
      setExpiryRead((v) => !v);
    }
    if (!real.length) return;
    const now = new Date().toISOString();
    setRows((cur) => cur.map((r) => (real.includes(r.id) ? { ...r, read_at: r.read_at || now } : r)));
    try {
      await createClient().from("member_notifications").update({ read_at: now }).in("id", real);
    } catch {
      // لا شيء
    }
  };

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) markRead(items.filter((r) => !r.read_at).map((r) => r.id));
  };

  const closeCelebrate = () => {
    if (celebrate) markRead([celebrate.id]);
    setCelebrate(null);
  };

  return (
    <div className="gt-mnb" ref={boxRef}>
      <button type="button" className="gt-topcal-btn gt-mnb-btn" onClick={toggle} aria-label="تنبيهات العضوية" title="تنبيهات العضوية والرسوم">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread ? <span className="gt-mnb-badge">{unread}</span> : null}
      </button>

      {open ? (
        <div className="gt-mnb-drop" role="dialog" aria-label="تنبيهات العضوية والرسوم">
          <h4>🔔 تنبيهات العضوية والرسوم</h4>
          {items.length === 0 ? (
            <div className="gt-mnb-empty">لا توجد تنبيهات بعد.</div>
          ) : (
            items.map((r) => {
              const inner = (
                <>
                  <span className="ic">{ICONS[r.kind] || "🔔"}</span>
                  <div>
                    <b>{r.title}</b>
                    {r.body ? <small>{r.body}</small> : null}
                    <i>{TIME_FMT.format(new Date(r.created_at))}</i>
                  </div>
                </>
              );
              return r.link ? (
                <Link key={r.id} href={r.link} className="gt-mnb-item" onClick={() => setOpen(false)}>
                  {inner}
                </Link>
              ) : (
                <div key={r.id} className="gt-mnb-item">
                  {inner}
                </div>
              );
            })
          )}
        </div>
      ) : null}

      {celebrate
        ? createPortal(
            <div className="gt-mnb-backdrop" onClick={closeCelebrate} role="presentation">
              <div className="gt-mnb-pop" role="dialog" aria-modal="true" aria-label={celebrate.title} onClick={(e) => e.stopPropagation()}>
                <button type="button" className="gt-mnb-x" onClick={closeCelebrate} aria-label="إغلاق">
                  ✕
                </button>
                <div className="ic">🎉</div>
                <h2>{celebrate.title}</h2>
                {celebrate.body ? <p>{celebrate.body}</p> : null}
                <p className="welcome">أهلًا بك في منصة التداول الذهبي.</p>
                <button type="button" className="go" onClick={closeCelebrate}>
                  ابدأ الآن
                </button>
              </div>
            </div>,
            document.body
          )
        : null}

      <style>{`
.gt-mnb{position:relative}
.gt-mnb-btn{position:relative}
.gt-mnb-badge{position:absolute;top:-6px;left:-6px;background:#ff4d5e;color:#fff;font-size:11px;font-weight:900;border-radius:999px;min-width:18px;height:18px;display:flex;align-items:center;justify-content:center;padding:0 4px;line-height:1}
.gt-mnb-drop{position:absolute;top:calc(100% + 8px);left:0;z-index:9990;width:min(360px,92vw);max-height:70vh;overflow:auto;border:1px solid rgba(244,211,94,.45);border-radius:14px;background:#111216;padding:10px;box-shadow:0 18px 40px rgba(0,0,0,.5);direction:rtl;text-align:right}
.gt-mnb-drop h4{margin:0 0 8px;color:#f4d35e;font-size:14px}
.gt-mnb-empty{color:#888;font-size:13px;padding:14px 0;text-align:center}
.gt-mnb-item{display:flex;gap:8px;padding:9px;border-radius:10px;border:1px solid #2a2c32;margin-bottom:6px;background:#15161a;color:#eee;text-decoration:none}
.gt-mnb-item .ic{font-size:16px}
.gt-mnb-item b{display:block;font-size:13.5px}
.gt-mnb-item small{display:block;color:#aaa;font-size:12px;line-height:1.6}
.gt-mnb-item i{font-style:normal;color:#888;font-size:11px}
.gt-mnb-backdrop{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px;direction:rtl}
.gt-mnb-pop{position:relative;width:min(420px,100%);text-align:center;padding:26px 20px 18px;border-radius:20px;border:1px solid rgba(85,205,140,.6);background:radial-gradient(120% 90% at 50% 0%,rgba(85,205,140,.18),transparent 60%),#111113;color:#f3f0e6;font-family:inherit}
.gt-mnb-pop .ic{font-size:46px}
.gt-mnb-pop h2{margin:6px 0;color:#7fe3a8;font-size:21px !important;line-height:1.4 !important}
.gt-mnb-pop p{color:#ddd;font-size:14px;line-height:1.8;margin:0 0 8px}
.gt-mnb-pop .welcome{color:#f4d35e;font-weight:700}
.gt-mnb-pop .go{display:block;width:100%;margin-top:8px;padding:11px;border:0;border-radius:12px;background:linear-gradient(135deg,#f4d35e,#d8aa19);color:#111;font-weight:1000;font-size:15px;font-family:inherit;cursor:pointer}
.gt-mnb-x{position:absolute;top:12px;left:12px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#f3f0e6;cursor:pointer}
body:has(.gt-theme-light) .gt-mnb-drop{background:#fff;border-color:#e2c766}
body:has(.gt-theme-light) .gt-mnb-item{background:#fafafa;border-color:#e5e5e5;color:#222}
body:has(.gt-theme-light) .gt-mnb-pop{background:#f6fff9;color:#222}
body:has(.gt-theme-light) .gt-mnb-pop p{color:#333}
      `}</style>
    </div>
  );
}
