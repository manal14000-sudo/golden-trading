"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BAG_NOTE,
  COURSES,
  DAILY_HOURS,
  FAQ,
  GROUPS,
  OFFER_NOTE,
  PLATFORM_FEATURES,
  courseById,
  minPrice,
  type Course,
  type CourseGroup,
} from "@/lib/courses/catalog";
import { CourseArt } from "./course-art";
import { OptionsLab } from "./options-lab";
import { PathQuiz } from "./path-quiz";

type Filter = "all" | CourseGroup;
type Pack = "basic" | "gold";

const riyal = (v: number) => `${v.toLocaleString("en-US")} ريال`;

// صوت نقرة خفيف (مقفل افتراضيًا)
function useClickSound(enabled: boolean) {
  const ctx = useRef<AudioContext | null>(null);
  return useCallback(() => {
    if (!enabled || typeof window === "undefined") return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx.current = ctx.current || new AC();
      const c = ctx.current;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(880, c.currentTime);
      o.frequency.exponentialRampToValueAtTime(1320, c.currentTime + 0.06);
      g.gain.setValueAtTime(0.0001, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.06, c.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.14);
      o.connect(g).connect(c.destination);
      o.start();
      o.stop(c.currentTime + 0.15);
    } catch {
      /* لا شيء */
    }
  }, [enabled]);
}

function PriceBlock({ course, pack, onPick }: { course: Course; pack?: Pack; onPick?: (p: Pack) => void }) {
  if (course.free || !course.price) {
    return (
      <div className="gc-free">
        <b>مجانية</b>
        <span>بدون رسوم تدريبية</span>
      </div>
    );
  }
  const p = course.price;
  const card = (key: Pack, title: string, sub: string, before: number, now: number) => {
    const inner = (
      <>
        <strong>{title}</strong>
        <small>{sub}</small>
        <del>{riyal(before)}</del>
        <span className="gc-now">
          {now.toLocaleString("en-US")} <i>ريال</i>
        </span>
      </>
    );
    const cls = `gc-pack ${key === "gold" ? "gold" : ""} ${pack === key ? "picked" : ""}`;
    if (!onPick) return <div className={cls}>{inner}</div>;
    return (
      <button type="button" className={cls} onClick={() => onPick(key)} aria-pressed={pack === key}>
        {inner}
      </button>
    );
  };
  return (
    <div className="gc-prices">
      <div className="gc-offer-tag">
        <b>عرض الافتتاح</b>
        <span>لفترة محدودة</span>
      </div>
      <div className="gc-packs">
        {card("basic", "الباقة الأساسية", "بدون الحقيبة التدريبية", p.basicBefore, p.basic)}
        {card("gold", "الباقة الذهبية", "مع الحقيبة التدريبية", p.goldBefore, p.gold)}
      </div>
    </div>
  );
}

function CourseCard({ course, onOpen }: { course: Course; onOpen: (id: string) => void }) {
  return (
    <article className="gc-card" data-group={course.group}>
      <button type="button" className="gc-card-hit" onClick={() => onOpen(course.id)} aria-label={`عرض محاور ${course.title}`} />
      <div className="gc-art">
        <CourseArt id={course.id} />
      </div>
      <div className="gc-card-body">
        <span className={`gc-tag ${course.free ? "free" : ""}`}>{course.tag}</span>
        <h3>{course.title}</h3>
        <p>{course.description}</p>
        <div className="gc-facts">
          <div>
            <span>عدد الأيام</span>
            <b>{course.days}</b>
          </div>
          <div>
            <span>الساعات التدريبية</span>
            <b>{course.hours}</b>
          </div>
        </div>
        <p className="gc-req">
          <b>المتطلب:</b> {course.requirement}
        </p>
        <PriceBlock course={course} />
        <div className="gc-card-foot">
          <span className="gc-more">عرض المحاور والتسجيل ＋</span>
        </div>
      </div>
    </article>
  );
}

function CourseModal({
  course,
  onClose,
  onOpen,
  whatsapp,
}: {
  course: Course;
  onClose: () => void;
  onOpen: (id: string) => void;
  whatsapp: string | null;
}) {
  const [pack, setPack] = useState<Pack>("gold");
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const groupTitle = GROUPS.find((g) => g.key === course.group)?.title || "";

  useEffect(() => {
    dialogRef.current?.scrollTo({ top: 0 });
    setPack("gold");
  }, [course.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const packLabel = course.free ? "" : pack === "gold" ? "الباقة الذهبية (مع الحقيبة)" : "الباقة الأساسية (بدون الحقيبة)";
  const waText = course.free
    ? `السلام عليكم، أرغب في حجز مقعد في اللقاء المجاني: ${course.title}`
    : `السلام عليكم، أرغب في التسجيل في دورة: ${course.title} — ${packLabel}`;
  const waLink = whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(waText)}` : null;

  return (
    <div className="gc-modal-back" onClick={onClose}>
      <div
        className="gc-modal"
        role="dialog"
        aria-modal="true"
        aria-label={course.title}
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="gc-modal-top">
          <span className="gc-crumb">
            {groupTitle} · {course.tag}
          </span>
          <button type="button" className="gc-x" onClick={onClose} aria-label="إغلاق التفاصيل">
            ×
          </button>
        </div>

        <div className="gc-modal-hero">
          <div className="gc-modal-art">
            <CourseArt id={course.id} />
          </div>
          <div>
            <h2>{course.title}</h2>
            <p className="gc-by">إعداد وتقديم: أ. منال النمري | التداول الذهبي</p>
            <p>{course.description}</p>
          </div>
        </div>

        {course.goal ? (
          <div className="gc-box">
            <h3>الهدف العام</h3>
            <p>{course.goal}</p>
          </div>
        ) : null}

        <div className="gc-pills">
          <span><b>المتطلب:</b> {course.requirement}</span>
          <span><b>عدد الأيام:</b> {course.days}</span>
          <span><b>الساعات التدريبية:</b> {course.hours}</span>
          <span><b>يوميًا:</b> {DAILY_HOURS}</span>
        </div>

        {course.related?.length ? (
          <div className="gc-box">
            <h3>الدورات المرتبطة بالمتطلب</h3>
            {course.relatedNote ? <p className="gc-muted">{course.relatedNote}</p> : null}
            <div className="gc-related">
              {course.related.map((id) => {
                const r = courseById(id);
                if (!r) return null;
                return (
                  <button key={id} type="button" onClick={() => onOpen(id)}>
                    <small>{r.tag}</small>
                    <strong>{r.title}</strong>
                    <span>{r.free ? "مجانية" : `عرض الافتتاح من ${riyal(minPrice(r))}`}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <h3 className="gc-h3">رسوم الدورة</h3>
        <PriceBlock course={course} pack={course.free ? undefined : pack} onPick={course.free ? undefined : setPack} />
        {!course.free ? (
          <p className="gc-fine">
            {OFFER_NOTE} {course.feeNote || ""} اضغط على الباقة لاختيارها قبل التسجيل.
          </p>
        ) : null}

        {!course.free ? (
          <div className="gc-box">
            <h3>الحقيبة التدريبية</h3>
            <p>{BAG_NOTE}</p>
          </div>
        ) : null}

        <h3 className="gc-h3">محاور الدورة</h3>
        <div className="gc-syllabus">
          {course.syllabus.map((block) => (
            <div key={block.title} className="gc-syl">
              <h4>{block.title}</h4>
              <ul>
                {block.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="gc-box gold">
          <h3>المخرج التدريبي</h3>
          <p>{course.outcome}</p>
        </div>

        {course.quote ? (
          <blockquote className="gc-quote">
            <p>«{course.quote}»</p>
            <cite>أ. منال النمري</cite>
          </blockquote>
        ) : null}

        <div className="gc-register" id="register">
          <h3>{course.free ? "حجز مقعد في اللقاء" : "التسجيل في الدورة"}</h3>
          {!course.free ? <p className="gc-muted">الباقة المختارة: <b>{packLabel}</b></p> : null}
          <div className="gc-register-actions">
            {waLink ? (
              <a className="gc-btn gc-btn-gold" href={waLink} target="_blank" rel="noreferrer">
                {course.free ? "حجز مقعد عبر واتساب" : "طلب التسجيل عبر واتساب"}
              </a>
            ) : null}
            <Link className={`gc-btn ${waLink ? "gc-btn-ghost" : "gc-btn-gold"}`} href="/signup">
              إنشاء حساب في المنصة
            </Link>
            <Link className="gc-btn gc-btn-ghost" href="/dashboard/academy">
              لدي حساب: الأكاديمية
            </Link>
          </div>
          <p className="gc-fine">
            الدورات متاحة في أكاديمية منصة التداول الذهبي برسوم مستقلة، دون اشتراط عضوية شهرية.
          </p>
        </div>

        <div className="gc-modal-end">
          <span>© أ. منال النمري — جميع حقوق المحتوى محفوظة</span>
          <button type="button" className="gc-btn gc-btn-ghost" onClick={onClose}>
            العودة للدورات
          </button>
        </div>
      </div>
    </div>
  );
}

function FaqList({ onOpen }: { onOpen: (id: string) => void }) {
  return (
    <div className="gc-faq-list">
      {FAQ.map((item, index) => (
        <details key={item.id} className="gc-faq" open={index === 1}>
          <summary>
            <span className="gc-faq-ico">{item.icon}</span>
            <h3>{item.q}</h3>
            <span className="gc-faq-pm" aria-hidden="true" />
          </summary>
          <div className="gc-faq-a">
            {item.paras.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {item.video ? (
              <figure className="gc-faq-video">
                <figcaption>▶ {item.video.label}</figcaption>
                <video src={item.video.src} poster={item.video.poster} controls playsInline preload="none" />
              </figure>
            ) : null}
            {item.points?.length ? (
              <div className="gc-faq-points">
                {item.points.map((pt) => (
                  <div key={pt.title}>
                    <strong>{pt.title}</strong>
                    <span>{pt.text}</span>
                  </div>
                ))}
              </div>
            ) : null}
            {item.note ? <div className="gc-faq-note">{item.note}</div> : null}
            {item.courses?.length ? (
              <div className="gc-faq-courses">
                {item.courses.map((id) => {
                  const c = courseById(id);
                  if (!c) return null;
                  return (
                    <button key={id} type="button" onClick={() => onOpen(id)}>
                      <small>{c.tag}</small>
                      <strong>{c.title}</strong>
                    </button>
                  );
                })}
              </div>
            ) : null}
            {item.links?.length ? (
              <p className="gc-faq-links">
                {item.links.map((l) => (
                  <a
                    key={l.href}
                    href={l.href}
                    {...(l.href.startsWith("#") ? {} : { target: "_blank", rel: "noreferrer" })}
                  >
                    {l.label}
                  </a>
                ))}
              </p>
            ) : null}
          </div>
        </details>
      ))}
    </div>
  );
}

// كل قسم في الصفحة يظهر وحده مثل التبويبات
type Tab = "home" | "courses" | "options" | "platform" | "faq";
function tabFromHash(h: string): Tab {
  if (h === "courses") return "courses";
  if (h === "options" || h === "time-decay" || h === "quiz") return "options";
  if (h === "platform") return "platform";
  if (h === "faq") return "faq";
  return "home";
}

export function CoursesPage({ whatsapp }: { whatsapp: string | null }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [motion, setMotion] = useState(true);
  const [sound, setSound] = useState(false);
  const click = useClickSound(sound);
  const [tab, setTab] = useState<Tab>("home");

  useEffect(() => {
    try {
      const m = localStorage.getItem("gc-motion");
      if (m === "off" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) setMotion(false);
      if (localStorage.getItem("gc-sound") === "on") setSound(true);
    } catch {
      /* لا شيء */
    }
    const fromHash = () => {
      const h = decodeURIComponent(window.location.hash.replace("#", ""));
      if (h.startsWith("course-") && courseById(h.slice(7))) {
        setOpenId(h.slice(7));
        setTab("courses");
        return;
      }
      const t = tabFromHash(h);
      setTab(t);
      // بعد عرض القسم: الانتقال لعنصر محدد داخله أو لأعلى الصفحة
      window.setTimeout(() => {
        const target = h && h !== t ? document.getElementById(h) : null;
        if (target) target.scrollIntoView({ block: "start" });
        else window.scrollTo({ top: 0 });
      }, 30);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  // ظهور الأقسام عند التمرير
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(".gc-reveal"));
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.08 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [filter, query, tab]);

  const open = useCallback(
    (id: string) => {
      click();
      setOpenId(id);
      try {
        window.history.replaceState(null, "", `#course-${id}`);
      } catch {
        /* لا شيء */
      }
    },
    [click],
  );

  const close = useCallback(() => {
    setOpenId(null);
    try {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch {
      /* لا شيء */
    }
  }, []);

  const visible = useMemo(() => {
    const q = query.trim();
    return COURSES.filter(
      (c) =>
        (filter === "all" || c.group === filter) &&
        (!q || c.title.includes(q) || c.description.includes(q) || c.syllabus.some((b) => b.items.some((i) => i.includes(q)))),
    );
  }, [filter, query]);

  const openCourse = openId ? courseById(openId) : null;

  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 500);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const toTop = () => {
    setTab("home");
    window.scrollTo({ top: 0, behavior: motion ? "smooth" : "auto" });
    if (window.location.hash) history.replaceState(null, "", window.location.pathname + window.location.search);
  };

  return (
    <div className={`gc-page ${motion ? "" : "gc-still"}`} dir="rtl">
      <header className="gc-header">
        <div className="gc-header-in">
          <Link href="/courses" className="gc-brand" aria-label="دورات التداول الذهبي">
            <span className="gc-tiger gt-tiger" data-tiger>
              <Image src="/tiger-logo.png" alt="شعار التداول الذهبي" width={52} height={52} priority />
            </span>
            <span>
              <strong>التداول الذهبي</strong>
              <small>مع المدربة أ. منال النمري</small>
            </span>
          </Link>
          <nav className="gc-nav" aria-label="أقسام الصفحة">
            <a
              href="#top"
              className={tab === "home" ? "on" : undefined}
              onClick={(e) => {
                e.preventDefault();
                toTop();
              }}
            >
              الرئيسية
            </a>
            <a href="#courses" className={tab === "courses" ? "on" : undefined}>الدورات</a>
            <a href="#options" className={tab === "options" ? "on" : undefined}>الأسهم والأوبشن</a>
            <a href="#platform" className={tab === "platform" ? "on" : undefined}>المنصة</a>
            <a href="#faq" className={tab === "faq" ? "on" : undefined}>الأسئلة الشائعة</a>
          </nav>
          <div className="gc-tools">
            <button
              type="button"
              className={`gc-icon-btn ${sound ? "on" : ""}`}
              aria-pressed={sound}
              aria-label={sound ? "الصوت مفعّل" : "الصوت مقفل"}
              title={sound ? "الصوت مفعّل" : "الصوت مقفل"}
              onClick={() => {
                const v = !sound;
                setSound(v);
                try { localStorage.setItem("gc-sound", v ? "on" : "off"); } catch { /* لا شيء */ }
              }}
            >
              {sound ? "🔊" : "🔇"}
            </button>
            <button
              type="button"
              className={`gc-icon-btn ${motion ? "on" : ""}`}
              aria-pressed={motion}
              aria-label={motion ? "الحركة مفعّلة" : "الحركة متوقفة"}
              title={motion ? "الحركة مفعّلة" : "الحركة متوقفة"}
              onClick={() => {
                const v = !motion;
                setMotion(v);
                try { localStorage.setItem("gc-motion", v ? "on" : "off"); } catch { /* لا شيء */ }
              }}
            >
              ✦
            </button>
            <Link href="/login" className="gc-btn gc-btn-gold gc-btn-sm">
              دخول المنصة
            </Link>
          </div>
        </div>
      </header>

      <main>
        {tab === "home" ? (
        <>
        <section className="gc-hero">
          <div className="gc-hero-text">
            <span className="gc-eyebrow">برنامج تدريبي متكامل</span>
            <h1>
              تعلّم التداول في <em>الأسواق الأمريكية</em>
            </h1>
            <p>
              مسارات تدريبية متدرجة من التأسيس إلى الاحتراف، لكل مستوى دورة مناسبة، مع عرض المحاور والمتطلبات والأسعار قبل
              الالتحاق.
            </p>
            <div className="gc-hero-actions">
              <a href="#courses" className="gc-btn gc-btn-gold">استكشاف الدورات</a>
              <a href="#options" className="gc-btn gc-btn-ghost">ما الفرق بين الأسهم والأوبشن؟</a>
            </div>
          </div>
          <div className="gc-hero-art" aria-hidden="true">
            <div className="gc-hero-card">
              <span className="gc-hero-label">GOLDEN TRADING <i>LEARNING PATH</i></span>
              <svg viewBox="0 0 300 150" className="gc-hero-svg">
                {Array.from({ length: 16 }).map((_, i) => {
                  const base = 120 - i * 5.2 - (i % 3 === 1 ? -8 : 0);
                  const up = i % 3 !== 1;
                  const h = 10 + ((i * 7) % 14);
                  return (
                    <g key={i} className="gc-candle" style={{ animationDelay: `${i * 0.09}s` }}>
                      <line x1={14 + i * 17 + 5} x2={14 + i * 17 + 5} y1={base - h - 6} y2={base + 6} stroke={up ? "#3ecf8e" : "#ff6b6b"} strokeWidth="1.4" />
                      <rect x={14 + i * 17} y={base - h} width="10" height={h} rx="2" fill={up ? "#e8c25a" : "#8a6b2a"} />
                    </g>
                  );
                })}
                <path className="gc-draw" d="M10 128 C 80 118, 150 96, 220 66 S 290 30, 296 24" fill="none" stroke="#f6dc8d" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <div className="gc-hero-badge">
                <small>بداية المسار التدريبي</small>
                <strong>التحليل الفني – المستوى الأول</strong>
                <span>الأساس المشترك لمسارات التداول</span>
              </div>
            </div>
          </div>
        </section>

        <section className="gc-steps gc-reveal" aria-label="مسار التعلم">
          {[
            ["١", "البداية بالتأسيس", "دورة منصة + التحليل الفني – المستوى الأول"],
            ["٢", "تطوير المهارات", "المستويان الثاني والثالث"],
            ["٣", "اختيار التخصص", "الأوبشن والدورات التخصصية"],
          ].map(([n, t, s]) => (
            <div key={t} className="gc-step">
              <span>{n}</span>
              <div>
                <strong>{t}</strong>
                <small>{s}</small>
              </div>
            </div>
          ))}
        </section>
        </>
        ) : null}

        {tab === "courses" ? (
        <section id="courses" className="gc-section">
          <div className="gc-section-head">
            <div>
              <h2>الدورات التدريبية</h2>
              <p>
                بالنقر على أي دورة تظهر المحاور والأسعار والمتطلبات وطريقة التسجيل. المدد المقترحة على أساس 3 ساعات تدريبية
                يوميًا، ودورات المنصات مستقلة برسوم خاصة.
              </p>
            </div>
            <span className="gc-count">{COURSES.length} دورة</span>
          </div>

          <div className="gc-offer gc-reveal">
            <div>
              <strong>عرض افتتاح منصة التداول الذهبي</strong>
              <span>بمناسبة العام الجديد 2027 · أسعار خاصة لفترة محدودة</span>
            </div>
            <b>توفير حتى 200 ريال</b>
          </div>

          <div className="gc-filter-bar">
            <div className="gc-filters" role="group" aria-label="تصفية الدورات">
              <button type="button" className={filter === "all" ? "on" : ""} onClick={() => { click(); setFilter("all"); }}>
                الكل
              </button>
              {GROUPS.map((g) => (
                <button key={g.key} type="button" className={filter === g.key ? "on" : ""} onClick={() => { click(); setFilter(g.key); }}>
                  {g.filter}
                </button>
              ))}
            </div>
            <label className="gc-search">
              <span aria-hidden="true">⌕</span>
              <input type="search" placeholder="بحث عن دورة..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="بحث عن دورة" />
            </label>
          </div>

          {GROUPS.map((g) => {
            const list = visible.filter((c) => c.group === g.key);
            if (!list.length) return null;
            return (
              <div key={g.key} className="gc-group">
                <h3 className="gc-group-title">{g.title}</h3>
                <div className="gc-grid">
                  {list.map((c) => (
                    <div key={c.id} className="gc-reveal">
                      <CourseCard course={c} onOpen={open} />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          {!visible.length ? <p className="gc-empty">لا توجد دورة بهذا الاسم. جرّب كلمة أخرى.</p> : null}
        </section>
        ) : null}

        {tab === "options" ? (
        <section id="options" className="gc-section gc-options">
          <div className="gc-section-head">
            <div>
              <h2>ما الفرق بين الأسهم والأوبشن؟</h2>
              <p>شرح مبسط بالأمثلة والرسوم المتحركة، ثم اختبار قصير يقترح مسار البداية المناسب.</p>
            </div>
            <button type="button" className="gc-btn gc-btn-ghost gc-btn-sm" onClick={() => open("diff")}>
              اللقاء المجاني
            </button>
          </div>
          <div className="gc-reveal">
            <OptionsLab />
          </div>
          <div className="gc-quiz-wrap gc-reveal" id="quiz">
            <div className="gc-section-head small">
              <div>
                <h2>أيهما يناسبني؟</h2>
                <p>أربعة أسئلة سريعة عن رأس المال والوقت والقدرة على تحمل الخسارة والخبرة.</p>
              </div>
            </div>
            <PathQuiz onOpenCourse={open} />
          </div>
        </section>
        ) : null}

        {tab === "platform" ? (
        <section id="platform" className="gc-section gc-platform gc-reveal">
          <div className="gc-platform-in">
            <div className="gc-platform-text">
              <span className="gc-eyebrow">منصة التداول الذهبي</span>
              <h2>بعد الدورة: التطبيق على السوق مع المنصة</h2>
              <p>
                منصة تعليمية لمتابعة التحليلات الفنية للأسهم وعقود الأوبشن في السوق الأمريكي بإشراف أ. منال النمري، تربط ما
                يُتعلَّم في الدورات بحركة السوق من خلال تنبيهات المناطق السعرية المحتملة ومتابعة كل صفقة حتى الإغلاق.
              </p>
              <div className="gc-platform-actions">
                <Link href="/login" className="gc-btn gc-btn-gold">الدخول إلى المنصة</Link>
                <Link href="/memberships" className="gc-btn gc-btn-ghost">العضويات والأسعار</Link>
                <button type="button" className="gc-btn gc-btn-ghost" onClick={() => open("gtintro")}>
                  اللقاء التعريفي المجاني
                </button>
              </div>
            </div>
            <div className="gc-phone" aria-hidden="true">
              <div className="gc-phone-screen">
                <div className="gc-phone-bar">
                  <Image src="/tiger-logo.png" alt="" width={22} height={22} />
                  <span>التداول الذهبي</span>
                </div>
                {[
                  ["🔔", "تنبيه دخول", "NVDA CALL · منطقة الدخول"],
                  ["🎯", "تحقق الهدف الأول", "AMD · الهدف الأول"],
                  ["👀", "شركة تحت المراقبة", "AAPL · ننتظر الاختراق"],
                ].map(([i, t, s], k) => (
                  <div key={t} className="gc-alert" style={{ animationDelay: `${k * 1.2}s` }}>
                    <span>{i}</span>
                    <div>
                      <strong>{t}</strong>
                      <small>{s}</small>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="gc-features">
            {PLATFORM_FEATURES.map((f) => (
              <div key={f.title} className="gc-feature">
                <span>{f.icon}</span>
                <strong>{f.title}</strong>
                <small>{f.text}</small>
              </div>
            ))}
          </div>
          <div className="gc-platform-not">
            <b>ما الذي لا تقوم به المنصة؟</b> لا إيداع أو تحويل أموال من خلالها، ولا تنفيذ لعمليات البيع أو الشراء، وليست
            منصة وساطة ولا تدير أموال المشتركين. التنبيهات تعليمية وتحليلية وليست توصية بيع أو شراء.
          </div>
        </section>
        ) : null}

        {tab === "home" ? (
        <section id="about-trainer" className="gc-section gc-about gc-reveal">
          <div className="gc-about-head">
            <div>
              <span className="gc-eyebrow">عن المدربة</span>
              <h2>أ. منال النمري</h2>
              <p className="gc-gold-t">ماجستير تقنيات التعليم · تخصص الحاسب الآلي</p>
              <p>
                مدربة متخصصة في التعليم والتقنية والتداول، تجمع بين خبرتها الطويلة في التدريب وشغفها بالأسواق المالية والبرمجة
                وتوظيف الذكاء الاصطناعي. تسعى إلى تحويل المفاهيم الفنية المعقدة إلى معرفة واضحة وتطبيقات عملية يمكن فهمها
                وممارستها باستقلالية.
              </p>
            </div>
            <div className="gc-stats">
              <div><strong>+20</strong><span>عامًا في التدريب</span></div>
              <div><strong>+16</strong><span>عامًا من الخبرة في التداول وتقديم الدورات المتخصصة</span></div>
            </div>
          </div>
          <h3 className="gc-h3">ما الذي يميز التدريب معنا؟</h3>
          <div className="gc-why">
            {[
              ["◎", "خبرة تدريبية وأسلوب شرح مميز", "خبرة تتجاوز عشرين عامًا في عرض المحتوى وتقديمه؛ منهج متدرج من التأسيس إلى التطبيق، مع تبسيط المفاهيم وربطها بأمثلة عملية تراعي مستويات المتدربين والمتدربات المختلفة."],
              ["▤", "تصميم المحتوى والحقائب التدريبية", "خبرة في إعداد وتصميم الحقائب التدريبية والعروض التقديمية في مجالات التعليم والتقنية والتداول، وتنظيم المحاور في شروحات قابلة للمتابعة والمراجعة."],
              ["⌘", "مهارات متقدمة في التقنية والبرمجة", "مهارات متقدمة في البرمجة والحاسب الآلي، وتطوير أكواد ومؤشرات فنية خاصة لدراسة الشموع والاتجاهات وإشارات التداول والتنبيهات."],
              ["✦", "دمج الذكاء الاصطناعي بالتداول", "شغف بتوظيف التقنية والذكاء الاصطناعي في تطوير الأدوات والمؤشرات المساعدة على التحليل وتقييم الفرص؛ مع التأكيد أن المعرفة وإدارة المخاطر والقرار المستقل أساس التداول."],
            ].map(([i, t, s]) => (
              <article key={t}>
                <span>{i}</span>
                <h4>{t}</h4>
                <p>{s}</p>
              </article>
            ))}
          </div>
          <div className="gc-about-cta">
            <span>الهدف هو الفهم قبل التطبيق، وتعلّم التحليل واتخاذ القرار بوعي.</span>
            <a href="#courses" className="gc-btn gc-btn-gold">استكشاف المسارات التدريبية</a>
          </div>
        </section>
        ) : null}

        {tab === "faq" ? (
        <section id="faq" className="gc-section">
          <div className="gc-section-head">
            <div>
              <h2>الأسئلة الشائعة</h2>
              <p>إجابات تساعد على اختيار المسار التدريبي وفق الخبرة والهدف والقدرة على تحمل المخاطر.</p>
            </div>
            <span className="gc-count">إعداد: أ. منال النمري</span>
          </div>
          <FaqList onOpen={open} />
          <p className="gc-fine">
            المحتوى من إعداد أ. منال النمري لأغراض التدريب والتثقيف. الأمثلة والآراء التعليمية ليست توصيات استثمارية شخصية،
            ولا تغني عن استشارة مستشار مالي مرخص لدراسة ملاءمة أي قرار للظروف الخاصة.
          </p>
        </section>
        ) : null}

        <section className="gc-band gc-reveal">
          <strong>تعلّمٌ منظم. قرارات أكثر وعيًا.</strong>
          <p>المحتوى تعليمي، والتداول ينطوي على مخاطر. التدريب لا يضمن الأرباح ولا يتضمن تنفيذ صفقات أو إدارة أموال المتدربين والمتدربات.</p>
        </section>
      </main>

      <footer className="gc-footer">
        <div>
          <strong>منصة التداول الذهبي | أ. منال النمري</strong>
          <span>جميع حقوق المحتوى التعليمي والتصميم محفوظة © 2026 أ. منال النمري. يُمنع إعادة نشر المحتوى أو نسبه للغير دون إذن.</span>
        </div>
        <div className="gc-footer-links">
          <Link href="/login">تسجيل الدخول</Link>
          <Link href="/signup">طلب عضوية جديدة</Link>
          <Link href="/memberships">العضويات والأسعار</Link>
        </div>
        <p>تصميم وتطوير: أ. منال محمود النمري</p>
      </footer>

      <button
        type="button"
        className={`gc-totop ${(showTop || tab !== "home") && !openCourse ? "show" : ""}`}
        onClick={toTop}
        aria-label="الرجوع لأعلى الصفحة"
      >
        ⬆ الرئيسية
      </button>

      {openCourse ? <CourseModal course={openCourse} onClose={close} onOpen={open} whatsapp={whatsapp} /> : null}
    </div>
  );
}
