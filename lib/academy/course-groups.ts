// ترتيب الدورات في صفوف حسب المستوى والنوع (من وسم الدورة course_details.tag).
import { upcomingFirst, type CourseOfferFields } from "@/lib/academy/course-offer";

type GroupableCourse = CourseOfferFields;

export const COURSE_GROUPS: { key: string; title: string }[] = [
  // الدورات المتكاملة (ومنها دورة الأوبشن) أولًا لتكون أول ما يراه المتدرب
  { key: "full", title: "💎 الدورات المتكاملة" },
  { key: "levels", title: "📊 مستويات التحليل الفني: الأول ← الثاني ← الثالث" },
  { key: "special", title: "🎯 الدورات التخصصية" },
  { key: "platforms", title: "🖥️ منصات التحليل والتداول (TradingView وتكرتشارت)" },
  { key: "free", title: "🎁 الدورات المجانية" },
  { key: "other", title: "📚 دورات أخرى" },
];

export function courseGroupKey(course: GroupableCourse) {
  const tag = String(course.course_details?.tag || "").trim();
  if (/المستوى/.test(tag)) return "levels";
  if (/متكاملة/.test(tag)) return "full";
  if (/تخصصية|تقنية|متقدمة/.test(tag)) return "special";
  if (/مستقلة/.test(tag)) return "platforms";
  if (/مجانية/.test(tag) || course.is_free) return "free";
  return "other";
}

/** صفوف الدورات بالترتيب، وداخل كل صف الدورات القادمة أولًا */
const LEVEL_ORDER = ["الأول", "الثاني", "الثالث", "الرابع", "الخامس"];
const levelRank = (c: GroupableCourse) => {
  const tag = String(c.course_details?.tag || "");
  const i = LEVEL_ORDER.findIndex((w) => tag.includes(w));
  return i < 0 ? 99 : i;
};

export function groupCourses<T extends GroupableCourse>(courses: T[]) {
  return COURSE_GROUPS.map((g) => {
    const list = courses.filter((c) => courseGroupKey(c) === g.key);
    return {
      ...g,
      // المستويات بالترتيب (الأول ثم الثاني ثم الثالث)، وبقية الصفوف الدورات القادمة أولًا
      courses: g.key === "levels" ? [...list].sort((a, b) => levelRank(a) - levelRank(b)) : upcomingFirst(list),
    };
  }).filter((g) => g.courses.length > 0);
}
