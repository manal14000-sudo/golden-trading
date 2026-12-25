// تفاصيل الدورة وأسعارها في أكاديمية التدريب.
// الأسعار في أعمدة مستقلة، والتفاصيل (المحاور والمدة والمتطلب...) في course_details.

export type SyllabusSection = {
  title: string;
  points: string[];
};

export type CourseDetails = {
  tag?: string | null;
  days?: number | null;
  hours?: number | null;
  requirement?: string | null;
  goal?: string | null;
  outcome?: string | null;
  quote?: string | null;
  syllabus?: SyllabusSection[];
};

export type CourseOfferFields = {
  price_basic?: number | null;
  price_basic_before?: number | null;
  price_gold?: number | null;
  price_gold_before?: number | null;
  is_free?: boolean | null;
  course_details?: CourseDetails | null;
};

export const COURSE_OFFER_COLUMNS =
  "price_basic,price_basic_before,price_gold,price_gold_before,is_free,course_details";

export function hasPricing(course: CourseOfferFields) {
  return Boolean(
    course.is_free ||
      course.price_basic != null ||
      course.price_gold != null
  );
}

export function hasOffer(course: CourseOfferFields) {
  const details = course.course_details || {};

  return Boolean(
    hasPricing(course) ||
      details.days ||
      details.requirement ||
      details.syllabus?.length
  );
}

export function durationLabel(days: number) {
  if (days === 1) return "يوم واحد";
  if (days === 2) return "يومان";
  if (days >= 3 && days <= 10) return `${days} أيام`;
  return `${days} يومًا`;
}

export function hoursLabel(hours: number) {
  if (hours === 1) return "ساعة واحدة";
  if (hours === 2) return "ساعتان";
  if (hours >= 3 && hours <= 10) return `${hours} ساعات`;
  return `${hours} ساعة`;
}

// "# عنوان المحور" ثم سطر لكل نقطة.
export function syllabusToText(
  syllabus: SyllabusSection[] | undefined | null
) {
  return (syllabus || [])
    .map((section) =>
      [`# ${section.title}`, ...section.points].join("\n")
    )
    .join("\n\n");
}

export function textToSyllabus(text: string): SyllabusSection[] {
  const sections: SyllabusSection[] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith("#")) {
      const title = line.replace(/^#+\s*/, "").trim();
      if (title) sections.push({ title, points: [] });
      continue;
    }

    const point = line.replace(/^[-•*]\s*/, "").trim();
    if (!point) continue;

    if (sections.length === 0) {
      sections.push({ title: "محاور الدورة", points: [] });
    }

    sections[sections.length - 1].points.push(point);
  }

  return sections;
}

function numberOrNull(value: FormDataEntryValue | null) {
  const text = String(value ?? "")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .trim();

  if (!text) return null;

  const parsed = Number(text);
  return Number.isFinite(parsed) && parsed >= 0
    ? Math.round(parsed)
    : null;
}

function textOrNull(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text || null;
}

// يقرأ حقول السعر والتفاصيل من النموذج. prefix = "" للإضافة و "edit_" للتعديل.
export function readCourseOfferForm(
  form: FormData,
  prefix: string
) {
  const isFree = form.get(`${prefix}offer_is_free`) === "on";
  const days = numberOrNull(form.get(`${prefix}offer_days`));
  const hours =
    numberOrNull(form.get(`${prefix}offer_hours`)) ??
    (days ? days * 3 : null);

  const details: CourseDetails = {
    tag: textOrNull(form.get(`${prefix}offer_tag`)),
    days,
    hours,
    requirement: textOrNull(form.get(`${prefix}offer_requirement`)),
    goal: textOrNull(form.get(`${prefix}offer_goal`)),
    outcome: textOrNull(form.get(`${prefix}offer_outcome`)),
    quote: textOrNull(form.get(`${prefix}offer_quote`)),
    syllabus: textToSyllabus(
      String(form.get(`${prefix}offer_syllabus`) || "")
    ),
  };

  return {
    is_free: isFree,
    price_basic: isFree
      ? null
      : numberOrNull(form.get(`${prefix}offer_price_basic`)),
    price_basic_before: isFree
      ? null
      : numberOrNull(form.get(`${prefix}offer_price_basic_before`)),
    price_gold: isFree
      ? null
      : numberOrNull(form.get(`${prefix}offer_price_gold`)),
    price_gold_before: isFree
      ? null
      : numberOrNull(form.get(`${prefix}offer_price_gold_before`)),
    course_details: details,
  };
}
