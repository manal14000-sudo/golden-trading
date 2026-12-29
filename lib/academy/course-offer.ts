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
  // تاريخ بداية الدورة بصيغة YYYY-MM-DD، وملاحظة المواعيد (الأيام والوقت).
  start_date?: string | null;
  schedule?: string | null;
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
      details.start_date ||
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

// يكتب تاريخ البداية بالهجري (أم القرى) والميلادي:
// "الأحد 9 شعبان 1448هـ (17 يناير 2027م)".
export function startDateLabel(isoDate: string | null | undefined) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;

  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;

  try {
    const weekday = new Intl.DateTimeFormat("ar-SA", {
      weekday: "long",
      timeZone: "UTC",
    }).format(date);
    const hijri = new Intl.DateTimeFormat(
      "ar-SA-u-ca-islamic-umalqura-nu-latn",
      { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }
    )
      .format(date)
      .replace(/\s*هـ\s*$/, "")
      .trim();
    const gregorian = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    })
      .format(date)
      .replace(/\s*م\s*$/, "")
      .trim();

    return `${weekday} ${hijri}هـ (${gregorian}م)`;
  } catch {
    return isoDate;
  }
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
    (days ? days * 5 : null);

  const details: CourseDetails = {
    tag: textOrNull(form.get(`${prefix}offer_tag`)),
    days,
    hours,
    requirement: textOrNull(form.get(`${prefix}offer_requirement`)),
    goal: textOrNull(form.get(`${prefix}offer_goal`)),
    outcome: textOrNull(form.get(`${prefix}offer_outcome`)),
    quote: textOrNull(form.get(`${prefix}offer_quote`)),
    start_date: textOrNull(form.get(`${prefix}offer_start_date`)),
    schedule: textOrNull(form.get(`${prefix}offer_schedule`)),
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

// الدورة القادمة: لها تاريخ بداية اليوم أو بعده (بتوقيت الرياض).
export function riyadhTodayISO() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
  }).format(new Date());
}

export function isUpcomingCourse(
  course: CourseOfferFields,
  today = riyadhTodayISO()
) {
  const start = course.course_details?.start_date || "";
  return /^\d{4}-\d{2}-\d{2}$/.test(start) && start >= today;
}

// الدورة القادمة التي تبدأ خلال 3 أيام أو أقل (إطارها أحمر بدل الأخضر)
export function isStartingSoon(course: CourseOfferFields, today = riyadhTodayISO(), days = 3) {
  if (!isUpcomingCourse(course, today)) return false;
  const start = String(course.course_details?.start_date);
  const diff = Math.round((Date.parse(start + "T12:00:00Z") - Date.parse(today + "T12:00:00Z")) / 864e5);
  return diff <= days;
}

// الدورات القادمة أولًا (الأقرب فالأقرب)، ثم البقية بترتيبها.
export function upcomingFirst<T extends CourseOfferFields>(courses: T[]) {
  const today = riyadhTodayISO();
  const upcoming = courses
    .filter((c) => isUpcomingCourse(c, today))
    .sort((a, b) =>
      String(a.course_details?.start_date).localeCompare(
        String(b.course_details?.start_date)
      )
    );
  return [...upcoming, ...courses.filter((c) => !isUpcomingCourse(c, today))];
}
