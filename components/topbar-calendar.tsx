"use client";

// أيقونة التقويم في الشريط العلوي: الشهر بالتاريخين الميلادي والهجري،
// مع أيام إغلاق السوق الأمريكي وبداية دورات الأكاديمية.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";

// عطلات السوق الأمريكي (NYSE) والإغلاق المبكر الساعة 1 ظهرًا بتوقيت نيويورك، حسب تقويم NYSE الرسمي.
const US_CLOSED: Record<string, string> = {
  "2026-12-25": "عيد الميلاد",
  "2027-01-01": "رأس السنة الميلادية",
  "2027-01-18": "يوم مارتن لوثر كينغ",
  "2027-02-15": "يوم الرؤساء",
  "2027-03-26": "الجمعة العظيمة",
  "2027-05-31": "يوم الذكرى",
  "2027-06-18": "عيد جونتينث",
  "2027-07-05": "عيد الاستقلال",
  "2027-09-06": "عيد العمال",
  "2027-11-25": "عيد الشكر",
  "2027-12-24": "عيد الميلاد",
};
const US_EARLY: Record<string, string> = {
  "2026-12-24": "قبل عيد الميلاد",
  "2027-11-26": "بعد عيد الشكر",
};

type Course = { title: string; start: string; schedule: string };

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = (s: string) => new Date(s + "T12:00:00");
const HN = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric" });
const HF = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "long", year: "numeric" });
const HM = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn", { month: "long" });
const HY = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { year: "numeric" });
const GF = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long", year: "numeric" });
const GM = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { month: "long" });
const WD = new Intl.DateTimeFormat("ar-EG", { weekday: "long" });
const hDay = (d: Date) => parseInt(HN.format(d), 10);
const hFull = (d: Date) => HF.format(d).replace(/\s*هـ\s*$/, "") + " هـ";
const gFull = (d: Date) => GF.format(d) + " م";
const hSpan = (y: number, m: number) => {
  const a = new Date(y, m, 1, 12);
  const b = new Date(y, m + 1, 0, 12);
  return `${[...new Set([HM.format(a), HM.format(b)])].join(" – ")} ${parseInt(HY.format(b), 10)} هـ`;
};
const WEEK = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];

function kindOf(d: Date, s: string) {
  if (US_CLOSED[s]) return "closed";
  if (d.getDay() === 0 || d.getDay() === 6) return "weekend";
  if (US_EARLY[s]) return "early";
  return "open";
}

function CalIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="16.5" rx="3" />
      <path d="M8 2.5v4M16 2.5v4M3 10h18" />
      <path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" />
    </svg>
  );
}

export function TopbarCalendar() {
  const [open, setOpen] = useState(false);
  const [light, setLight] = useState(false);
  const [today, setToday] = useState<Date | null>(null);
  const [month, setMonth] = useState<Date | null>(null);
  const [sel, setSel] = useState("");
  const [courses, setCourses] = useState<Course[] | null>(null);

  function show() {
    const t = new Date();
    t.setHours(12, 0, 0, 0);
    setToday(t);
    setMonth(new Date(t.getFullYear(), t.getMonth(), 1, 12));
    setSel(iso(t));
    setLight(!!document.querySelector(".gt-shell.gt-theme-light"));
    setOpen(true);
    if (courses === null) {
      setCourses([]);
      createClient()
        .from("academy_courses")
        .select("title,course_details,status")
        .eq("status", "published")
        .then(({ data }) =>
          setCourses(
            (data || [])
              .map((c: { title: string; course_details: { start_date?: string | null; schedule?: string | null } | null }) => ({
                title: c.title,
                start: c.course_details?.start_date || "",
                schedule: c.course_details?.schedule || "",
              }))
              .filter((c) => /^\d{4}-\d{2}-\d{2}$/.test(c.start))
          )
        );
    }
  }

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [open]);

  return (
    <>
      <button type="button" className="gt-topcal-btn" onClick={show} aria-label="التقويم الهجري والميلادي" title="التقويم">
        <CalIcon />
      </button>
      {open && today && month
        ? createPortal(
            <div className={`gt-cal-veil${light ? " light" : ""}`} onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
              <section className="gt-cal" dir="rtl" role="dialog" aria-modal="true" aria-label="التقويم">
                <Pop today={today} month={month} setMonth={setMonth} sel={sel} setSel={setSel} courses={courses || []} close={() => setOpen(false)} />
              </section>
              <style>{CSS}</style>
            </div>,
            document.body
          )
        : null}
    </>
  );
}

function Pop({ today, month, setMonth, sel, setSel, courses, close }: { today: Date; month: Date; setMonth: (d: Date) => void; sel: string; setSel: (s: string) => void; courses: Course[]; close: () => void }) {
  const y = month.getFullYear();
  const m = month.getMonth();
  const off = new Date(y, m, 1).getDay();
  const days = Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => new Date(y, m, i + 1, 12));
  const t = iso(today);
  const sd = at(sel);
  const sk = kindOf(sd, sel);
  const starts = courses.filter((c) => c.start === sel);
  return (
    <>
      <header className="gt-cal-top">
        <b>التقويم</b>
        <button type="button" onClick={close} aria-label="إغلاق">✕</button>
      </header>
      <div className="gt-cal-today">
        <CalIcon />
        <div>
          <b>{WD.format(today)} {gFull(today)}</b>
          <small>{hFull(today)}</small>
        </div>
      </div>
      <div className="gt-cal-nav">
        <button type="button" onClick={() => setMonth(new Date(y, m - 1, 1, 12))} aria-label="الشهر السابق">→</button>
        <div>
          <b>{GM.format(month)} {y}</b>
          <small>{hSpan(y, m)}</small>
        </div>
        <button type="button" onClick={() => setMonth(new Date(y, m + 1, 1, 12))} aria-label="الشهر التالي">←</button>
      </div>
      <div className="gt-cal-grid">
        {WEEK.map((w) => (
          <span key={w} className="w">{w}</span>
        ))}
        {Array.from({ length: off }, (_, i) => (
          <span key={"e" + i} aria-hidden />
        ))}
        {days.map((d) => {
          const s = iso(d);
          const k = kindOf(d, s);
          const course = courses.some((c) => c.start === s);
          return (
            <button
              key={s}
              type="button"
              className={`d ${k}${s === t ? " now" : ""}${s === sel ? " sel" : ""}`}
              onClick={() => setSel(s)}
              aria-pressed={s === sel}
              aria-label={`${WD.format(d)} ${gFull(d)}، ${hFull(d)}${US_CLOSED[s] ? "، السوق الأمريكي مغلق" : ""}${course ? "، بداية دورة" : ""}`}
            >
              <b>{d.getDate()}</b>
              <small>{hDay(d)}</small>
              {course ? <i className="dot" aria-hidden /> : null}
            </button>
          );
        })}
      </div>
      <div className="gt-cal-day">
        <b>{sel === t ? "اليوم" : WD.format(sd)}: {gFull(sd)}، {hFull(sd)}</b>
        <span className={`st ${sk}`}>
          {sk === "closed"
            ? `السوق الأمريكي مغلق: ${US_CLOSED[sel]}`
            : sk === "weekend"
              ? "السوق الأمريكي مغلق: نهاية الأسبوع"
              : sk === "early"
                ? `إغلاق مبكر الساعة 9 مساءً بتوقيت السعودية (${US_EARLY[sel]})`
                : "السوق الأمريكي مفتوح من 5:30 مساءً إلى 12 منتصف الليل بتوقيت السعودية"}
        </span>
        {starts.map((c) => (
          <span key={c.title} className="cs">
            🎓 بداية دورة: {c.title}
            {c.schedule ? <small> ({c.schedule})</small> : null}
          </span>
        ))}
      </div>
      <div className="gt-cal-key">
        <span><b className="g">12</b>ميلادي</span>
        <span><b className="h">12</b>هجري</span>
        <span><i className="closed" />عطلة السوق</span>
        <span><i className="weekend" />نهاية الأسبوع</span>
        <span><i className="early" />إغلاق مبكر</span>
        <span><i className="dotk" />بداية دورة</span>
      </div>
      {courses.length ? (
        <div className="gt-cal-courses">
          {courses
            .filter((c) => c.start >= t)
            .sort((a, b) => a.start.localeCompare(b.start))
            .slice(0, 3)
            .map((c) => (
              <button key={c.title} type="button" onClick={() => { setMonth(new Date(at(c.start).getFullYear(), at(c.start).getMonth(), 1, 12)); setSel(c.start); }}>
                <b>{c.title}</b>
                <small>تبدأ {WD.format(at(c.start))} {hFull(at(c.start))}، {gFull(at(c.start))}</small>
              </button>
            ))}
        </div>
      ) : null}
      <div className="gt-cal-acts">
        <button type="button" onClick={() => { setMonth(new Date(today.getFullYear(), today.getMonth(), 1, 12)); setSel(t); }}>اليوم</button>
      </div>
    </>
  );
}

const CSS = `
.gt-cal-veil{position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:12px;overflow-y:auto;font-family:inherit}
.gt-cal{width:min(430px,100%);max-height:calc(100vh - 24px);overflow:auto;background:#121317;color:#f3ead0;border:1px solid rgba(216,170,25,.35);border-radius:24px;padding:16px;box-shadow:0 24px 70px rgba(0,0,0,.6);display:grid;gap:12px}
.gt-cal-top{display:flex;align-items:center;justify-content:space-between}.gt-cal-top b{font-size:19px;color:#f4d35e}.gt-cal-top button{width:36px;height:36px;border-radius:50%;border:0;background:transparent;color:inherit;font-size:17px;cursor:pointer}
.gt-cal-today{display:flex;gap:12px;align-items:center;padding:11px 14px;border-radius:16px;background:linear-gradient(135deg,rgba(216,170,25,.22),rgba(216,170,25,.05));border:1px solid rgba(216,170,25,.3)}.gt-cal-today svg{width:28px;height:28px;color:#f4d35e;flex:none}.gt-cal-today b{display:block;font-size:17px}.gt-cal-today small{color:#d9b8f5;font-weight:800;font-size:14px}
.gt-cal-nav{display:flex;align-items:center;gap:8px}.gt-cal-nav>div{flex:1;text-align:center}.gt-cal-nav b{display:block;font-size:18px}.gt-cal-nav small{color:#b9ad8c;font-size:13px;font-weight:700}.gt-cal-nav button{width:40px;height:40px;border-radius:12px;border:1px solid rgba(216,170,25,.4);background:rgba(216,170,25,.08);color:#f4d35e;font-size:18px;cursor:pointer}
.gt-cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.gt-cal-grid .w{font-size:12px;font-weight:800;text-align:center;color:#a89f86;padding:2px 0}
.gt-cal-grid .d{position:relative;min-height:46px;border-radius:10px;border:1px solid rgba(255,255,255,.08);background:#1b1d22;color:#f3ead0;padding:4px 6px;text-align:start;display:grid;align-content:start;cursor:pointer;font-family:inherit}
.gt-cal-grid .d b{font-size:16px;line-height:1.2}.gt-cal-grid .d small{font-size:11px;opacity:.75}
.gt-cal-grid .d.weekend{background:#15161a;color:#8f8a7c}.gt-cal-grid .d.closed{background:#5a1d1d;color:#ffd6d6;border-color:#8a2f2f}.gt-cal-grid .d.early{background:#4a3410;color:#ffdca0;border-color:#7a5618}
.gt-cal-grid .d.now{outline:3px solid #f4d35e;outline-offset:-1px}.gt-cal-grid .d.sel{box-shadow:inset 0 0 0 2px #4fbfc3}
.gt-cal-grid .dot{position:absolute;bottom:5px;left:6px;width:8px;height:8px;border-radius:50%;background:#f4d35e;box-shadow:0 0 6px #f4d35e}
.gt-cal-day{display:grid;gap:6px;padding:10px 14px;border-radius:14px;background:#1b1d22;border:1px solid rgba(255,255,255,.08);font-size:14.5px}.gt-cal-day>b{font-size:15px}.gt-cal-day .st{color:#9fd8c9}.gt-cal-day .st.closed,.gt-cal-day .st.weekend{color:#ff9d9d}.gt-cal-day .st.early{color:#ffc56b}.gt-cal-day .cs{color:#f4d35e;font-weight:800}.gt-cal-day .cs small{color:#b9ad8c;font-weight:600}
.gt-cal-key{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:12.5px;color:#c9bf9f}.gt-cal-key span{display:inline-flex;align-items:center;gap:5px}.gt-cal-key b{padding:0 6px;border-radius:5px;font-size:12px}.gt-cal-key b.g{background:#2a2c33;color:#fff}.gt-cal-key b.h{background:#2d2140;color:#d9b8f5}
.gt-cal-key i{width:13px;height:13px;border-radius:4px}.gt-cal-key i.closed{background:#5a1d1d;border:1px solid #8a2f2f}.gt-cal-key i.weekend{background:#15161a;border:1px solid #444}.gt-cal-key i.early{background:#4a3410;border:1px solid #7a5618}.gt-cal-key i.dotk{width:9px;height:9px;border-radius:50%;background:#f4d35e}
.gt-cal-courses{display:grid;gap:6px}.gt-cal-courses button{text-align:start;border:1px solid rgba(216,170,25,.3);background:rgba(216,170,25,.06);color:inherit;border-radius:12px;padding:8px 12px;cursor:pointer;font-family:inherit}.gt-cal-courses b{display:block;font-size:14px;color:#f4d35e}.gt-cal-courses small{font-size:12.5px;color:#c9bf9f}
.gt-cal-acts{display:flex;justify-content:center}.gt-cal-acts button{min-height:40px;padding:0 18px;border-radius:12px;border:1px solid rgba(216,170,25,.45);background:transparent;color:#f4d35e;font-weight:800;cursor:pointer;font-family:inherit}
.gt-cal-veil.light .gt-cal{background:#fff;color:#17343a;border-color:rgba(184,134,11,.35)}.gt-cal-veil.light .gt-cal-top b,.gt-cal-veil.light .gt-cal-nav button,.gt-cal-veil.light .gt-cal-acts button,.gt-cal-veil.light .gt-cal-courses b,.gt-cal-veil.light .gt-cal-day .cs{color:#8a6400}
.gt-cal-veil.light .gt-cal-today{background:linear-gradient(135deg,#f7eed6,#fffaf0)}.gt-cal-veil.light .gt-cal-today svg{color:#b8860b}.gt-cal-veil.light .gt-cal-today small{color:#7a3fa8}.gt-cal-veil.light .gt-cal-nav small,.gt-cal-veil.light .gt-cal-key,.gt-cal-veil.light .gt-cal-courses small{color:#5a6268}
.gt-cal-veil.light .gt-cal-grid .d{background:#f6faf9;color:#17343a;border-color:#dfe9e7}.gt-cal-veil.light .gt-cal-grid .d.weekend{background:#eceff0;color:#6b7a7d}.gt-cal-veil.light .gt-cal-grid .d.closed{background:#fde2e2;color:#9b1c1c;border-color:#f3b5b5}.gt-cal-veil.light .gt-cal-grid .d.early{background:#fff0d6;color:#8a5200;border-color:#f1cf94}.gt-cal-veil.light .gt-cal-grid .dot{background:#b8860b;box-shadow:none}
.gt-cal-veil.light .gt-cal-day{background:#f6faf9;border-color:#dfe9e7}.gt-cal-veil.light .gt-cal-day .st{color:#1f7a52}.gt-cal-veil.light .gt-cal-day .st.closed,.gt-cal-veil.light .gt-cal-day .st.weekend{color:#b42318}.gt-cal-veil.light .gt-cal-day .st.early{color:#a15c00}.gt-cal-veil.light .gt-cal-key b.g{background:#e9eef5;color:#12304f}.gt-cal-veil.light .gt-cal-key b.h{background:#f1eef7;color:#7a3fa8}
@media(max-width:480px){.gt-cal-grid .d{min-height:42px;padding:3px 4px}.gt-cal-grid .d b{font-size:15px}}
`;
