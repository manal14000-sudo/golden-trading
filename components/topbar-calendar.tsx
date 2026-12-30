"use client";

// أيقونة التقويم في الشريط العلوي: الشهر بالتاريخين الميلادي والهجري،
// مع أيام إغلاق السوق الأمريكي وبداية دورات الأكاديمية.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import { US_CLOSED, US_EARLY, OFFICIAL_EVENTS, DEFAULT_EARNINGS, KIND_NAME, marketHours, earlyClose, earningsTime, earningsBefore, tickerOf, type MarketEvent } from "@/lib/market-calendar";

let shone = false; // أربع لمعات كلما فُتحت المنصة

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

type Row = { id: string; event_date: string; kind: MarketEvent["kind"]; title: string; detail: string | null; time_note: string | null; expected: boolean | null; stars: number | null };

export function TopbarCalendar({ isAdmin = false }: { isAdmin?: boolean }) {
  const [open, setOpen] = useState(false);
  const [light, setLight] = useState(false);
  const [shine, setShine] = useState(false);
  const [today, setToday] = useState<Date | null>(null);
  const [month, setMonth] = useState<Date | null>(null);
  const [sel, setSel] = useState("");
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [dbOk, setDbOk] = useState(false);

  useEffect(() => {
    if (shone) return;
    shone = true;
    setShine(true);
    const t = setTimeout(() => setShine(false), 7600);
    return () => clearTimeout(t);
  }, []);

  function loadRows() {
    createClient()
      .from("market_calendar_events")
      .select("id,event_date,kind,title,detail,time_note,expected,stars")
      .order("event_date")
      .then(({ data, error }) => {
        setDbOk(!error);
        setRows(error ? [] : ((data || []) as Row[]));
      });
  }

  function show() {
    const t = new Date();
    t.setHours(12, 0, 0, 0);
    setToday(t);
    setMonth(new Date(t.getFullYear(), t.getMonth(), 1, 12));
    setSel(iso(t));
    setLight(!!document.querySelector(".gt-shell.gt-theme-light"));
    setOpen(true);
    if (rows === null) loadRows();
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

  // فتح التقويم من نافذة «أهم الأخبار» على يوم الخبر
  const showRef = useRef(show);
  showRef.current = show;
  useEffect(() => {
    const h = (e: Event) => {
      showRef.current();
      const d = (e as CustomEvent<{ date?: string }>).detail?.date;
      if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
        const t = at(d);
        setMonth(new Date(t.getFullYear(), t.getMonth(), 1, 12));
        setSel(d);
      }
    };
    addEventListener("gt-open-calendar", h);
    return () => removeEventListener("gt-open-calendar", h);
  }, []);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [open]);

  // مواعيد النتائج من الجدول إذا أُضيفت فيه، وإلا القائمة المتوقعة
  const dbEvents: MarketEvent[] = (rows || []).map((r) => ({ id: r.id, date: r.event_date, kind: r.kind, title: r.title, detail: r.detail, time: r.time_note, expected: !!r.expected, stars: r.stars, db: true }));
  // الموعد الذي تضيفه المدربة لشركة يحل محل موعدها المتوقع القريب منه (خلال 40 يومًا)
  const near = (a: string, b: string) => Math.abs(new Date(a).getTime() - new Date(b).getTime()) <= 40 * 864e5;
  const dbEarn = dbEvents.filter((e) => e.kind === "earnings");
  // بعد نقل المواعيد إلى الجدول تصير المدربة تتحكم فيها كلها (إضافة وتعديل وحذف)، والقائمة المتوقعة احتياط فقط
  const defaults = dbEarn.length ? [] : DEFAULT_EARNINGS.filter((d) => !dbEarn.some((e) => tickerOf(e.title) && tickerOf(e.title) === tickerOf(d.title) && near(e.date, d.date)));
  const events: MarketEvent[] = [...OFFICIAL_EVENTS, ...defaults, ...dbEvents];

  return (
    <>
      <button type="button" className={`gt-topcal-btn${shine ? " shine" : ""}`} onClick={show} aria-label="التقويم الهجري والميلادي" title="التقويم">
        <CalIcon />
      </button>
      {open && today && month
        ? createPortal(
            <div className={`gt-cal-veil${light ? " light" : ""}`} onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
              <section className="gt-cal" dir="rtl" role="dialog" aria-modal="true" aria-label="التقويم">
                <Pop today={today} month={month} setMonth={setMonth} sel={sel} setSel={setSel} courses={courses || []} events={events} admin={isAdmin && dbOk} reload={loadRows} close={() => setOpen(false)} />
              </section>
              <style>{CSS}</style>
            </div>,
            document.body
          )
        : null}
    </>
  );
}

function Pop({ today, month, setMonth, sel, setSel, courses, events, admin, reload, close }: { today: Date; month: Date; setMonth: (d: Date) => void; sel: string; setSel: (s: string) => void; courses: Course[]; events: MarketEvent[]; admin: boolean; reload: () => void; close: () => void }) {
  const y = month.getFullYear();
  const m = month.getMonth();
  const off = new Date(y, m, 1).getDay();
  const days = Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => new Date(y, m, i + 1, 12));
  const t = iso(today);
  const sd = at(sel);
  const sk = kindOf(sd, sel);
  const starts = courses.filter((c) => c.start === sel);
  const dayEv = events.filter((e) => e.date === sel).sort((a, b) => (b.stars || 0) - (a.stars || 0));
  const [form, setForm] = useState(false);
  const [edit, setEdit] = useState<MarketEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function save(f: HTMLFormElement) {
    if (!edit?.id) return;
    const v = new FormData(f);
    const title = String(v.get("title") || "").trim();
    const date = String(v.get("date") || "");
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return setMsg("الاسم والتاريخ مطلوبان");
    setBusy(true);
    const { error } = await createClient().from("market_calendar_events").update({ event_date: date, title, detail: String(v.get("detail") || "").trim() || null, time_note: String(v.get("time") || "").trim() || null, expected: v.get("expected") === "on", stars: Number(v.get("stars")) || null }).eq("id", edit.id);
    setBusy(false);
    if (error) return setMsg("تعذّر الحفظ، حاولي مرة ثانية");
    setEdit(null);
    setMsg(date !== sel ? "حُفظ التعديل، والموعد انتقل إلى يومه الجديد" : "حُفظ التعديل");
    reload();
  }
  async function add(f: HTMLFormElement) {
    const v = new FormData(f);
    const title = String(v.get("title") || "").trim();
    if (!title) return setMsg("اسم الموعد مطلوب");
    const kind = String(v.get("kind")) as MarketEvent["kind"];
    const timing = String(v.get("timing") || "");
    const time = kind === "earnings" && timing === "amc" ? earningsTime(sel) : kind === "earnings" && timing === "bmo" ? earningsBefore(sel) : String(v.get("time") || "").trim() || null;
    setBusy(true);
    const { error } = await createClient().from("market_calendar_events").insert({ event_date: sel, kind, title, detail: String(v.get("detail") || "").trim() || null, time_note: time, expected: v.get("expected") === "on", stars: Number(v.get("stars")) || null });
    setBusy(false);
    if (error) return setMsg("تعذّر الحفظ، حاولي مرة ثانية");
    setMsg("أُضيف الموعد");
    setForm(false);
    reload();
  }
  async function del(id: string) {
    setBusy(true);
    await createClient().from("market_calendar_events").delete().eq("id", id);
    setBusy(false);
    reload();
  }
  async function confirm(id: string) {
    setBusy(true);
    await createClient().from("market_calendar_events").update({ expected: false }).eq("id", id);
    setBusy(false);
    reload();
  }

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
          const ev = events.filter((e) => e.date === s);
          const news = ev.some((e) => e.kind === "news" || e.kind === "fed" || e.kind === "other");
          const big = ev.some((e) => e.kind !== "earnings" && (e.stars || 0) >= 3);
          const earn = ev.some((e) => e.kind === "earnings");
          const course = courses.some((c) => c.start === s);
          return (
            <button
              key={s}
              type="button"
              className={`d ${k}${k === "open" && big ? " news" : ""}${k === "open" && earn && !big ? " earn" : ""}${s === t ? " now" : ""}${s === sel ? " sel" : ""}`}
              onClick={() => { setSel(s); setForm(false); setEdit(null); setMsg(""); }}
              aria-pressed={s === sel}
              aria-label={`${WD.format(d)} ${gFull(d)}، ${hFull(d)}${US_CLOSED[s] ? "، السوق الأمريكي مغلق" : US_EARLY[s] ? "، إغلاق مبكر" : ""}${ev.length ? "، " + ev.map((e) => e.title).join("، ") : ""}${course ? "، بداية دورة" : ""}`}
            >
              <b>{d.getDate()}</b>
              <small>{hDay(d)}</small>
              <span className="dots" aria-hidden>
                {news ? <i className="n" /> : null}
                {earn ? <i className="e" /> : null}
                {course ? <i className="c" /> : null}
              </span>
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
                ? `إغلاق مبكر للسوق الأمريكي (${US_EARLY[sel]}): ${earlyClose(sel)}`
                : `السوق الأمريكي مفتوح ${marketHours(sel)}`}
        </span>
        {starts.map((c) => (
          <span key={c.title} className="cs">
            🎓 دورة: {c.title} <small>(بداية الدورة{c.schedule ? `، ${c.schedule}` : ""})</small>
          </span>
        ))}
        {dayEv.map((e, i) => (
          <span key={(e.id || "o") + i} className={`ev ${e.kind}`}>
            <span>
              {e.kind === "earnings" ? "📊 " : e.kind === "fed" ? "🏦 " : "📰 "}
              <b>{e.title}</b>
              {e.stars ? <em className={`stars s${e.stars}`} title={e.stars >= 3 ? "بالغ الأهمية" : "متوسط الأهمية"} aria-label={e.stars >= 3 ? "بالغ الأهمية" : "متوسط الأهمية"}>{"★".repeat(Math.min(3, e.stars))}</em> : null}
              {e.expected ? <em className="exp">متوقع</em> : null}
            </span>
            {e.detail ? <small>{e.detail}</small> : null}
            {e.time ? <small>🕒 {e.time}</small> : null}
            {admin && e.db ? (
              <span className="adm">
                {e.expected ? <button type="button" disabled={busy} onClick={() => confirm(e.id!)}>تأكيد الموعد</button> : null}
                <button type="button" disabled={busy} onClick={() => { setEdit(e); setForm(false); setMsg(""); }}>تعديل</button>
                <button type="button" disabled={busy} onClick={() => del(e.id!)}>حذف</button>
              </span>
            ) : null}
          </span>
        ))}
        {admin && edit ? (
          <form className="gt-cal-form" key={edit.id} onSubmit={(ev) => { ev.preventDefault(); save(ev.currentTarget); }}>
            <b>تعديل: {edit.title}</b>
            <label>التاريخ <input type="date" name="date" defaultValue={edit.date} /></label>
            <input name="title" defaultValue={edit.title} maxLength={80} aria-label="اسم الموعد" />
            <input name="detail" defaultValue={edit.detail || ""} placeholder="تفاصيل (اختياري)" maxLength={120} aria-label="التفاصيل" />
            <input name="time" defaultValue={edit.time || ""} placeholder="الوقت بتوقيت السعودية" maxLength={80} aria-label="الوقت" />
            <select name="stars" defaultValue={edit.stars ? String(edit.stars) : ""} aria-label="الأهمية">
              <option value="">بدون نجوم</option>
              <option value="3">★★★ بالغ الأهمية</option>
              <option value="2">★★ متوسط الأهمية</option>
            </select>
            <label><input type="checkbox" name="expected" defaultChecked={!!edit.expected} /> موعد متوقع لم تعلنه الشركة بعد</label>
            <div className="row">
              <button type="submit" disabled={busy}>حفظ التعديل</button>
              <button type="button" onClick={() => setEdit(null)}>إلغاء</button>
            </div>
          </form>
        ) : null}
        {admin && !edit ? (
          form ? (
            <form className="gt-cal-form" onSubmit={(ev) => { ev.preventDefault(); add(ev.currentTarget); }}>
              <select name="kind" defaultValue="earnings" aria-label="نوع الموعد">
                <option value="earnings">نتائج شركة</option>
                <option value="news">خبر اقتصادي</option>
                <option value="fed">الفيدرالي</option>
                <option value="other">موعد آخر</option>
              </select>
              <input name="title" placeholder="مثال: نتائج إنفيديا NVDA" maxLength={80} aria-label="اسم الموعد" />
              <input name="detail" placeholder="تفاصيل (اختياري)" maxLength={120} aria-label="التفاصيل" />
              <select name="timing" defaultValue="amc" aria-label="توقيت النتائج">
                <option value="amc">النتائج بعد إغلاق السوق</option>
                <option value="bmo">النتائج قبل افتتاح السوق</option>
                <option value="">وقت آخر أكتبه</option>
              </select>
              <select name="stars" defaultValue="" aria-label="الأهمية">
                <option value="">بدون نجوم</option>
                <option value="3">★★★ بالغ الأهمية</option>
                <option value="2">★★ متوسط الأهمية</option>
              </select>
              <input name="time" placeholder="الوقت بتوقيت السعودية (اختياري)" maxLength={60} aria-label="الوقت" />
              <label><input type="checkbox" name="expected" /> موعد متوقع لم تعلنه الشركة بعد</label>
              <div className="row">
                <button type="submit" disabled={busy}>حفظ في هذا اليوم</button>
                <button type="button" onClick={() => setForm(false)}>إلغاء</button>
              </div>
            </form>
          ) : (
            <button type="button" className="addb" onClick={() => { setForm(true); setMsg(""); }}>+ إضافة موعد في هذا اليوم</button>
          )
        ) : null}
        {msg ? <small className="msg">{msg}</small> : null}
      </div>
      <div className="gt-cal-key">
        <span><b className="g">12</b>ميلادي</span>
        <span><b className="h">12</b>هجري</span>
        <span><i className="closed" />عطلة السوق</span>
        <span><i className="early" />إغلاق مبكر</span>
        <span><i className="weekend" />نهاية الأسبوع</span>
        <span><i className="dn" />خبر اقتصادي (اليوم الملوّن فيه خبر بالغ الأهمية)</span>
        <span><i className="de" />نتائج شركة</span>
        <span><i className="dotk" />دورة</span>
        <span><b className="st3">★★★</b>بالغ الأهمية</span>
        <span><b className="st2">★★</b>متوسط الأهمية</span>
      </div>
      {courses.length ? (
        <div className="gt-cal-courses">
          {courses
            .filter((c) => c.start >= t)
            .sort((a, b) => a.start.localeCompare(b.start))
            .slice(0, 3)
            .map((c) => (
              <button key={c.title} type="button" onClick={() => { setMonth(new Date(at(c.start).getFullYear(), at(c.start).getMonth(), 1, 12)); setSel(c.start); }}>
                <b>دورة: {c.title}</b>
                <small>تبدأ {WD.format(at(c.start))} {hFull(at(c.start))}، {gFull(at(c.start))}</small>
              </button>
            ))}
        </div>
      ) : null}
      <p className="gt-cal-src">مواعيد الأخبار من الجداول الرسمية للفيدرالي ووزارة العمل ومكتب إحصاءات العمل ومكتب التحليل الاقتصادي الأمريكي، وقد تتغير من مصدرها. النجوم تبيّن أهمية الخبر. مواعيد النتائج المكتوب عليها «متوقع» لم تعلنها الشركة بعد.</p>
      {sel !== t || month.getFullYear() !== today.getFullYear() || month.getMonth() !== today.getMonth() ? (
        <div className="gt-cal-acts">
          <button type="button" onClick={() => { setMonth(new Date(today.getFullYear(), today.getMonth(), 1, 12)); setSel(t); }}>↩︎ العودة إلى اليوم</button>
        </div>
      ) : null}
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
.gt-cal-day{display:grid;gap:6px;padding:10px 14px;border-radius:14px;background:#1b1d22;border:1px solid rgba(255,255,255,.08);font-size:14.5px}.gt-cal-day>b{font-size:15px}.gt-cal-day .st{color:#9fd8c9}.gt-cal-day .st.closed,.gt-cal-day .st.weekend{color:#ff9d9d}.gt-cal-day .st.early{color:#ffc56b}.gt-cal-day .cs{color:#f4d35e;font-weight:800}.gt-cal-day .cs small{color:#b9ad8c;font-weight:600}
.gt-cal-key{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:12.5px;color:#c9bf9f}.gt-cal-key span{display:inline-flex;align-items:center;gap:5px}.gt-cal-key b{padding:0 6px;border-radius:5px;font-size:12px}.gt-cal-key b.g{background:#2a2c33;color:#fff}.gt-cal-key b.h{background:#2d2140;color:#d9b8f5}
.gt-cal-key i{width:13px;height:13px;border-radius:4px}.gt-cal-key i.closed{background:#5a1d1d;border:1px solid #8a2f2f}.gt-cal-key i.weekend{background:#15161a;border:1px solid #444}.gt-cal-key i.early{background:#4a3410;border:1px solid #7a5618}.gt-cal-key i.dotk{width:9px;height:9px;border-radius:50%;background:#f4d35e}
.gt-cal-courses{display:grid;gap:6px}.gt-cal-courses button{text-align:start;border:1px solid rgba(216,170,25,.3);background:rgba(216,170,25,.06);color:inherit;border-radius:12px;padding:8px 12px;cursor:pointer;font-family:inherit}.gt-cal-courses b{display:block;font-size:14px;color:#f4d35e}.gt-cal-courses small{font-size:12.5px;color:#c9bf9f}
.gt-cal-acts{display:flex;justify-content:center}.gt-cal-acts button{min-height:40px;padding:0 18px;border-radius:12px;border:1px solid rgba(216,170,25,.45);background:transparent;color:#f4d35e;font-weight:800;cursor:pointer;font-family:inherit}
.gt-cal-veil.light .gt-cal{background:linear-gradient(180deg,#e2f1ef,#d3e8e6);color:#17343a;border-color:rgba(184,134,11,.45)}.gt-cal-veil.light .gt-cal-top b,.gt-cal-veil.light .gt-cal-nav button,.gt-cal-veil.light .gt-cal-acts button,.gt-cal-veil.light .gt-cal-courses b,.gt-cal-veil.light .gt-cal-day .cs{color:#8a6400}
.gt-cal-veil.light .gt-cal-today{background:linear-gradient(135deg,#f7eed6,#fffaf0)}.gt-cal-veil.light .gt-cal-today svg{color:#b8860b}.gt-cal-veil.light .gt-cal-today small{color:#7a3fa8}.gt-cal-veil.light .gt-cal-nav small,.gt-cal-veil.light .gt-cal-key,.gt-cal-veil.light .gt-cal-courses small{color:#5a6268}
.gt-cal-veil.light .gt-cal-grid .d{background:#fff;color:#17343a;border-color:#c4dcd9;box-shadow:0 1px 3px rgba(15,74,82,.08)}.gt-cal-veil.light .gt-cal-grid .d.weekend{background:#c9dcda;color:#4f6467;box-shadow:none}.gt-cal-veil.light .gt-cal-grid .d.closed{background:#fde2e2;color:#9b1c1c;border-color:#f3b5b5}.gt-cal-veil.light .gt-cal-grid .d.early{background:#fff0d6;color:#8a5200;border-color:#f1cf94}.gt-cal-veil.light .gt-cal-grid .dot{background:#b8860b;box-shadow:none}
.gt-cal-veil.light .gt-cal-day{background:#fff;border-color:#c4dcd9}.gt-cal-veil.light .gt-cal-day .st{color:#1f7a52}.gt-cal-veil.light .gt-cal-day .st.closed,.gt-cal-veil.light .gt-cal-day .st.weekend{color:#b42318}.gt-cal-veil.light .gt-cal-day .st.early{color:#a15c00}.gt-cal-veil.light .gt-cal-key b.g{background:#e9eef5;color:#12304f}.gt-cal-veil.light .gt-cal-key b.h{background:#f1eef7;color:#7a3fa8}
.gt-cal-grid .d.news{background:#13314a;border-color:#2a5d86;color:#d9ecff}.gt-cal-grid .d.earn{background:#2d2140;border-color:#5b3f86;color:#ead9ff}
.gt-cal-grid .dots{position:absolute;bottom:4px;left:5px;display:flex;gap:2px}.gt-cal-grid .dots i{width:7px;height:7px;border-radius:50%}.gt-cal-grid .dots .n{background:#5fb4ff}.gt-cal-grid .dots .e{background:#c08bff}.gt-cal-grid .dots .c{background:#f4d35e;box-shadow:0 0 6px #f4d35e}
.gt-cal-day .ev{display:grid;gap:2px;padding:7px 10px;border-radius:10px;background:rgba(255,255,255,.04);border-inline-start:3px solid #5fb4ff}.gt-cal-day .ev.earnings{border-color:#c08bff}.gt-cal-day .ev.fed{border-color:#f4d35e}.gt-cal-day .ev small{color:#b9ad8c;font-size:12.5px}.gt-cal-day .ev .exp{font-style:normal;font-size:11px;margin-inline-start:6px;padding:1px 6px;border-radius:6px;background:rgba(192,139,255,.18);color:#d9b8f5}
.gt-cal-day .adm{display:flex;gap:6px;margin-top:3px}.gt-cal-day .adm button,.gt-cal-form .row button,.gt-cal-day .addb{font-family:inherit;font-size:12.5px;font-weight:800;border-radius:9px;padding:5px 10px;cursor:pointer;border:1px solid rgba(216,170,25,.45);background:transparent;color:#f4d35e}
.gt-cal-form{display:grid;gap:6px}.gt-cal-form input,.gt-cal-form select{font-family:inherit;font-size:13.5px;padding:7px 9px;border-radius:9px;border:1px solid rgba(255,255,255,.15);background:#121317;color:inherit}.gt-cal-form label{font-size:13px;display:flex;gap:6px;align-items:center}.gt-cal-form .row{display:flex;gap:8px}.gt-cal-day .msg{color:#9fd8c9}
.gt-cal-key i.dn{width:9px;height:9px;border-radius:50%;background:#5fb4ff}.gt-cal-key i.de{width:9px;height:9px;border-radius:50%;background:#c08bff}
.gt-cal-day .ev .stars{font-style:normal;margin-inline-start:6px;letter-spacing:1px;font-size:13px}.gt-cal-day .ev .stars.s3{color:#ff6b6b}.gt-cal-day .ev .stars.s2{color:#ff6b6b}.gt-cal-key b.st3{color:#ff6b6b;background:none;padding:0}.gt-cal-key b.st2{color:#ff6b6b;background:none;padding:0}
.gt-cal-src{margin:0;font-size:11.5px;line-height:1.7;color:#8f8a7c}
.gt-cal-veil.light .gt-cal-grid .d.news{background:#e3f0fc;border-color:#a8cdee;color:#12304f}.gt-cal-veil.light .gt-cal-grid .d.earn{background:#f1eafb;border-color:#d2bdf0;color:#3e2366}.gt-cal-veil.light .gt-cal-grid .dots .n{background:#2f7fc4}.gt-cal-veil.light .gt-cal-grid .dots .e{background:#7a3fa8}.gt-cal-veil.light .gt-cal-grid .dots .c{background:#b8860b;box-shadow:none}
.gt-cal-veil.light .gt-cal-key i.closed{background:#fde2e2;border-color:#f3b5b5}.gt-cal-veil.light .gt-cal-key i.early{background:#fff0d6;border-color:#f1cf94}.gt-cal-veil.light .gt-cal-key i.weekend{background:#c9dcda;border-color:#a9c4c1}.gt-cal-veil.light .gt-cal-key i.dn{background:#2f7fc4}.gt-cal-veil.light .gt-cal-key i.de{background:#7a3fa8}.gt-cal-veil.light .gt-cal-key i.dotk{background:#b8860b}.gt-cal-veil.light .gt-cal-key b.st3,.gt-cal-veil.light .gt-cal-key b.st2,.gt-cal-veil.light .gt-cal-day .ev .stars{color:#c81e3a}
.gt-cal-veil.light .gt-cal-day .ev{background:#fff}.gt-cal-veil.light .gt-cal-day .ev small,.gt-cal-veil.light .gt-cal-src{color:#5a6268}.gt-cal-veil.light .gt-cal-day .ev .exp{color:#7a3fa8}.gt-cal-veil.light .gt-cal-form input,.gt-cal-veil.light .gt-cal-form select{background:#fff;border-color:#cfd8d6}.gt-cal-veil.light .gt-cal-day .adm button,.gt-cal-veil.light .gt-cal-form .row button,.gt-cal-veil.light .gt-cal-day .addb{color:#8a6400}
@media(max-width:480px){.gt-cal-grid .d{min-height:42px;padding:3px 4px}.gt-cal-grid .d b{font-size:15px}}
`;
