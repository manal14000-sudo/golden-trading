"use client";

import { useState } from "react";
import {
  syllabusToText,
  type CourseOfferFields,
} from "@/lib/academy/course-offer";

// حقول السعر والمحاور في نموذج إضافة الدورة وتعديلها.
// prefix = "" في الإضافة و "edit_" في التعديل.
export function AcademyCourseOfferFields({
  prefix,
  course,
}: {
  prefix: string;
  course?: CourseOfferFields | null;
}) {
  const details = course?.course_details || {};
  const [isFree, setIsFree] = useState(
    Boolean(course?.is_free)
  );

  const name = (key: string) => `${prefix}offer_${key}`;

  return (
    <div className="academy-field full academy-offer-fields">
      <div className="academy-offer-head">
        <strong>💰 السعر والمحاور</strong>
        <small>
          تظهر للأعضاء في بطاقة الدورة، حتى لو كانت الدورة مقفلة.
        </small>
      </div>

      <label className="academy-offer-free">
        <input
          type="checkbox"
          name={name("is_free")}
          checked={isFree}
          onChange={(event) =>
            setIsFree(event.target.checked)
          }
        />
        <span>دورة مجانية</span>
      </label>

      {!isFree ? (
        <div className="academy-offer-prices">
          <fieldset>
            <legend>الباقة الأساسية (بدون الحقيبة)</legend>
            <label>
              <span>السعر قبل العرض</span>
              <input
                className="academy-input"
                name={name("price_basic_before")}
                inputMode="numeric"
                defaultValue={course?.price_basic_before ?? ""}
                placeholder="مثال: 500"
              />
            </label>
            <label>
              <span>السعر الحالي</span>
              <input
                className="academy-input"
                name={name("price_basic")}
                inputMode="numeric"
                defaultValue={course?.price_basic ?? ""}
                placeholder="مثال: 300"
              />
            </label>
          </fieldset>

          <fieldset className="gold">
            <legend>الباقة الذهبية (مع الحقيبة)</legend>
            <label>
              <span>السعر قبل العرض</span>
              <input
                className="academy-input"
                name={name("price_gold_before")}
                inputMode="numeric"
                defaultValue={course?.price_gold_before ?? ""}
                placeholder="مثال: 700"
              />
            </label>
            <label>
              <span>السعر الحالي</span>
              <input
                className="academy-input"
                name={name("price_gold")}
                inputMode="numeric"
                defaultValue={course?.price_gold ?? ""}
                placeholder="مثال: 500"
              />
            </label>
          </fieldset>
        </div>
      ) : null}

      <div className="academy-offer-grid">
        <label className="academy-field">
          <span>التصنيف</span>
          <input
            className="academy-input"
            name={name("tag")}
            defaultValue={details.tag || ""}
            placeholder="مثال: المستوى الأول"
          />
        </label>

        <label className="academy-field">
          <span>تاريخ بداية الدورة — اختياري</span>
          <input
            className="academy-input"
            type="date"
            name={name("start_date")}
            defaultValue={details.start_date || ""}
          />
        </label>

        <label className="academy-field">
          <span>المواعيد — اختياري</span>
          <input
            className="academy-input"
            name={name("schedule")}
            defaultValue={details.schedule || ""}
            placeholder="مثال: الأحد والاثنين والثلاثاء، 7 إلى 10 مساءً"
          />
        </label>

        <label className="academy-field">
          <span>عدد الأيام</span>
          <input
            className="academy-input"
            name={name("days")}
            inputMode="numeric"
            defaultValue={details.days ?? ""}
          />
        </label>

        <label className="academy-field">
          <span>الساعات التدريبية</span>
          <input
            className="academy-input"
            name={name("hours")}
            inputMode="numeric"
            defaultValue={details.hours ?? ""}
            placeholder="تُحسب 5 ساعات لكل يوم إذا تُركت فارغة"
          />
        </label>

        <label className="academy-field">
          <span>المتطلب</span>
          <input
            className="academy-input"
            name={name("requirement")}
            defaultValue={details.requirement || ""}
            placeholder="مثال: لا يوجد"
          />
        </label>

        <label className="academy-field full">
          <span>الهدف العام — اختياري</span>
          <textarea
            className="academy-textarea"
            name={name("goal")}
            rows={2}
            defaultValue={details.goal || ""}
          />
        </label>

        <label className="academy-field full">
          <span>محاور الدورة</span>
          <textarea
            className="academy-textarea"
            name={name("syllabus")}
            rows={8}
            defaultValue={syllabusToText(details.syllabus)}
            placeholder={"# اسم المحور الأول\nالنقطة الأولى\nالنقطة الثانية\n\n# اسم المحور الثاني\nالنقطة الأولى"}
          />
          <p className="academy-inline-note">
            يبدأ اسم المحور بعلامة # ، وتحته كل نقطة في سطر.
          </p>
        </label>

        <label className="academy-field full">
          <span>مخرجات الدورة</span>
          <textarea
            className="academy-textarea"
            name={name("outcome")}
            rows={2}
            defaultValue={details.outcome || ""}
          />
        </label>

        <label className="academy-field full">
          <span>عبارة ملهمة — اختياري</span>
          <input
            className="academy-input"
            name={name("quote")}
            defaultValue={details.quote || ""}
          />
        </label>
      </div>

      <style>{`
        .academy-offer-fields{border:1px solid rgba(244,211,94,.22);border-radius:14px;padding:14px;background:rgba(216,170,25,.035)}
        .academy-offer-head{display:flex;flex-direction:column;gap:3px;margin-bottom:10px}
        .academy-offer-head strong{color:#f4d35e;font-size:15px}
        .academy-offer-head small{color:#aeb1b9;font-size:12px}
        .academy-offer-free{display:inline-flex;align-items:center;gap:8px;margin-bottom:12px;font-weight:800;cursor:pointer}
        .academy-offer-free input{width:18px;height:18px;accent-color:#d8aa19}
        .academy-offer-prices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:12px}
        .academy-offer-prices fieldset{border:1px solid #3a3020;border-radius:12px;padding:10px;margin:0;display:grid;grid-template-columns:1fr 1fr;gap:8px}
        .academy-offer-prices fieldset.gold{border-color:rgba(244,211,94,.45)}
        .academy-offer-prices legend{padding:0 6px;color:#e7d188;font-weight:800;font-size:13px}
        .academy-offer-prices label span{display:block;margin-bottom:5px;color:#aeb1b9;font-size:12px;font-weight:700}
        .academy-offer-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}
        @media (max-width:700px){.academy-offer-prices,.academy-offer-grid{grid-template-columns:1fr}}
      `}</style>
    </div>
  );
}
