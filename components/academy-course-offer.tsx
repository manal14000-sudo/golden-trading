"use client";

import {
  durationLabel,
  hasPricing,
  hoursLabel,
  startDateLabel,
  type CourseOfferFields,
} from "@/lib/academy/course-offer";

function PackageBox({
  name,
  note,
  before,
  now,
  gold,
}: {
  name: string;
  note: string;
  before: number | null | undefined;
  now: number | null | undefined;
  gold?: boolean;
}) {
  if (now == null && before == null) return null;

  return (
    <div className={`aco-package ${gold ? "gold" : ""}`}>
      <strong>{name}</strong>
      <small>{note}</small>
      {before != null && now != null && before > now ? (
        <s>{before} ريال</s>
      ) : null}
      <b>
        {now ?? before} <small>ريال</small>
      </b>
    </div>
  );
}

// بطاقة السعر والتفاصيل والمحاور للدورة، تظهر للأعضاء وللإدارة.
export function AcademyCourseOffer({
  course,
  compact = false,
}: {
  course: CourseOfferFields;
  compact?: boolean;
}) {
  const details = course.course_details || {};
  const syllabus = details.syllabus || [];
  const startLabel = startDateLabel(details.start_date);
  const showOfferHeading =
    !course.is_free &&
    ((course.price_basic_before != null &&
      course.price_basic != null &&
      course.price_basic_before > course.price_basic) ||
      (course.price_gold_before != null &&
        course.price_gold != null &&
        course.price_gold_before > course.price_gold));

  return (
    <div className="aco">
      {startLabel ? (
        <div className="aco-start">
          <small>📅 تبدأ الدورة</small>
          <b>{startLabel}</b>
          {details.schedule ? <span>{details.schedule}</span> : null}
        </div>
      ) : null}

      {details.days || details.requirement ? (
        <div className="aco-facts">
          {details.days ? (
            <span>
              <small>عدد الأيام</small>
              <b>{durationLabel(details.days)}</b>
            </span>
          ) : null}
          {details.hours ? (
            <span>
              <small>الساعات التدريبية</small>
              <b>{hoursLabel(details.hours)}</b>
            </span>
          ) : null}
          {details.requirement ? (
            <span className="wide">
              <small>المتطلب</small>
              <b>{details.requirement}</b>
            </span>
          ) : null}
        </div>
      ) : null}

      {hasPricing(course) ? (
        course.is_free ? (
          <div className="aco-free">مجانية</div>
        ) : (
          <>
            {showOfferHeading ? (
              <div className="aco-offer-title">
                <strong>عرض الافتتاح</strong>
                <small>لفترة محدودة</small>
              </div>
            ) : null}
            <div className="aco-packages">
              <PackageBox
                name="الباقة الأساسية"
                note="بدون الحقيبة التدريبية"
                before={course.price_basic_before}
                now={course.price_basic}
              />
              <PackageBox
                name="الباقة الذهبية"
                note="مع الحقيبة التدريبية"
                before={course.price_gold_before}
                now={course.price_gold}
                gold
              />
            </div>
          </>
        )
      ) : null}

      {!compact &&
      (syllabus.length > 0 || details.outcome || details.goal) ? (
        <details className="aco-syllabus">
          <summary>📋 عرض محاور الدورة</summary>

          {details.goal ? (
            <p className="aco-goal">
              <strong>الهدف العام:</strong> {details.goal}
            </p>
          ) : null}

          {syllabus.map((section, index) => (
            <div className="aco-section" key={`${section.title}-${index}`}>
              <h5>{section.title}</h5>
              <ul>
                {section.points.map((point, pointIndex) => (
                  <li key={pointIndex}>{point}</li>
                ))}
              </ul>
            </div>
          ))}

          {details.outcome ? (
            <p className="aco-outcome">
              <strong>🎯 مخرجات الدورة:</strong> {details.outcome}
            </p>
          ) : null}

          {details.quote ? (
            <p className="aco-quote">«{details.quote}»</p>
          ) : null}
        </details>
      ) : null}

      <style>{`
        .aco{display:flex;flex-direction:column;gap:10px;margin-top:10px;text-align:right}
        .aco-start{display:flex;flex-direction:column;gap:2px;padding:8px 10px;border-radius:10px;background:rgba(216,170,25,.1);border:1px solid rgba(244,211,94,.4)}
        .aco-start small{color:#e7d188;font-size:11px;font-weight:800}
        .aco-start b{color:#f4d35e;font-size:14px;line-height:1.6}
        .aco-start span{color:#d6d8dc;font-size:12px;line-height:1.6}
        .gt-shell.gt-theme-light .aco-start{background:#fbf3d8;border-color:#e2c766}
        .gt-shell.gt-theme-light .aco-start b{color:#7a5a00}
        .gt-shell.gt-theme-light .aco-start span{color:#4a4436}
        .aco-facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
        .aco-facts span{display:flex;flex-direction:column;gap:2px;padding:7px 9px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(244,211,94,.14)}
        .aco-facts span.wide{grid-column:1/-1}
        .aco-facts small{color:#9a9ea7;font-size:11px}
        .aco-facts b{color:#f1f1f1;font-size:13px;line-height:1.6}
        .aco-offer-title{display:flex;align-items:baseline;gap:8px}
        .aco-offer-title strong{color:#f4d35e;font-size:14px}
        .aco-offer-title small{color:#c9a96a;font-size:11px}
        .aco-packages{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
        .aco-package{display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 8px;border-radius:12px;border:1px solid #3c3c42;background:#121419;text-align:center}
        .aco-package.gold{border-color:rgba(244,211,94,.55);background:linear-gradient(160deg,rgba(216,170,25,.14),rgba(18,20,25,.9))}
        .aco-package strong{color:#f3f3f3;font-size:13px}
        .aco-package.gold strong{color:#f4d35e}
        .aco-package small{color:#9a9ea7;font-size:11px}
        .aco-package s{color:#8d8f96;font-size:12px}
        .aco-package b{color:#fff;font-size:22px;line-height:1.2}
        .aco-package.gold b{color:#f4d35e}
        .aco-package b small{font-size:12px;color:inherit}
        .aco-free{align-self:flex-start;padding:6px 14px;border-radius:999px;background:rgba(60,180,90,.12);border:1px solid rgba(80,210,115,.35);color:#85eba0;font-weight:800}
        .aco-syllabus{border:1px solid rgba(244,211,94,.18);border-radius:12px;padding:8px 10px;background:rgba(255,255,255,.02)}
        .aco-syllabus summary{cursor:pointer;color:#f4d35e;font-weight:800;font-size:13px;list-style:none}
        .aco-syllabus summary::-webkit-details-marker{display:none}
        .aco-syllabus[open] summary{margin-bottom:8px}
        .aco-section h5{margin:10px 0 4px;color:#e7d188;font-size:13px}
        .aco-section ul{margin:0;padding-inline-start:18px;color:#cfd1d6;font-size:12.5px;line-height:1.85}
        .aco-goal,.aco-outcome{margin:8px 0 0;color:#cfd1d6;font-size:12.5px;line-height:1.8}
        .aco-goal strong,.aco-outcome strong{color:#f4d35e}
        .aco-quote{margin:10px 0 2px;color:#e7d188;font-style:italic;font-size:12.5px}
        .gt-shell.gt-theme-light .aco-facts span{background:#faf7ef;border-color:#eadfbf}
        .gt-shell.gt-theme-light .aco-facts b,.gt-shell.gt-theme-light .aco-package strong{color:#2a2416}
        .gt-shell.gt-theme-light .aco-package{background:#fff;border-color:#e3dccb}
        .gt-shell.gt-theme-light .aco-package.gold{background:linear-gradient(160deg,#fff6d8,#fff);border-color:#d8b24a}
        .gt-shell.gt-theme-light .aco-package b{color:#2a2416}
        .gt-shell.gt-theme-light .aco-package.gold b,.gt-shell.gt-theme-light .aco-package.gold strong,.gt-shell.gt-theme-light .aco-offer-title strong,.gt-shell.gt-theme-light .aco-syllabus summary{color:#9a7412}
        .gt-shell.gt-theme-light .aco-section ul,.gt-shell.gt-theme-light .aco-goal,.gt-shell.gt-theme-light .aco-outcome{color:#3b3527}
        .gt-shell.gt-theme-light .aco-section h5{color:#8a6a10}
      `}</style>
    </div>
  );
}
