"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { CourseOfferFields } from "@/lib/academy/course-offer";
import { AcademyCourseOffer } from "@/components/academy-course-offer";
import { CourseCardToggle, CourseViewToggle } from "@/components/course-cards-view";
import { groupCourses } from "@/lib/academy/course-groups";
import {
  CourseRequestBox,
  type CoursePaymentInfo,
  type CourseRequestInfo,
} from "@/components/course-request-box";
import {
  UpcomingCourseBadge,
  UpcomingCourseStyles,
  useScrollToUpcoming,
} from "@/components/upcoming-course-mark";
import { isStartingSoon, isUpcomingCourse, upcomingFirst } from "@/lib/academy/course-offer";

type Course = CourseOfferFields & {
  id: string;
  title: string;
  description: string | null;
  cover_image_url: string | null;
  cover_url: string | null;
  course_type: string;
  access_type: string;
  status: string;
  sort_order: number;
  created_at: string;
  has_access: boolean;
};

type Topic = {
  id: string;
  course_id: string | null;
  section_id: string | null;
  title: string;
  description: string | null;
  cover_image_url: string | null;
  cover_url: string | null;
  category: string;
  difficulty: string | null;
  estimated_minutes: number | null;
  access_type: string;
  status: string;
  sort_order: number;
  published_at: string | null;
  created_at: string;
};

type ContentItem = {
  id: string;
  topic_id: string;
  title: string;
  description: string | null;
  content_type: string;
  external_url: string | null;
  storage_path: string | null;
  signed_url: string | null;
  file_name: string | null;
  mime_type: string | null;
  file_size: number | null;
  thumbnail_url: string | null;
  duration_minutes: number | null;
  scheduled_at: string | null;
  meeting_code: string | null;
  live_kind: string | null;
  live_state: string | null;
  live_started_at: string | null;
  live_ended_at: string | null;
  live_image_path: string | null;
  live_image_url: string | null;
  sort_order: number;
  status: string;
  created_at: string;
};

type ProgressRow = {
  id: string;
  topic_id: string;
  content_item_id: string | null;
  progress_status: "not_started" | "opened" | "completed";
  progress_percent: number;
  first_opened_at: string | null;
  last_opened_at: string | null;
  completed_at: string | null;
  updated_at: string;
};

type Props = {
  userId: string;
  courses: Course[];
  topics: Topic[];
  contentItems: ContentItem[];
  initialProgress: ProgressRow[];
  courseRequests?: Record<string, CourseRequestInfo>;
  coursePayment?: CoursePaymentInfo;
  memberName?: string;
  justRequestedCourseId?: string | null;
};

type Tab = "all" | "courses" | "quick" | "recordings" | "bags" | "visuals";

const supabase = createClient();

function categoryLabel(value: string) {
  const map: Record<string, string> = {
    quick_lesson: "شرح مبسط",
    course_lesson: "درس دورة",
    recording: "تسجيل",
    training_bag: "حقيبة تدريبية",
    visual_summary: "ملخص بصري",
    live_session: "جلسة مباشرة",
    attachment: "ملحق",
    other: "أخرى",
  };
  return map[value] || value;
}

function courseTopicIcon(category: string) {
  if (category === "training_bag") return "📚";
  if (category === "visual_summary") return "🖼️";
  if (category === "recording") return "🎥";
  if (category === "course_lesson") return "🎓";
  return "📘";
}

function contentIcon(value: string) {
  const map: Record<string, string> = {
    video: "🎥",
    youtube: "▶️",
    zoom_recording: "🎬",
    pdf: "📄",
    image: "🖼️",
    link: "🔗",
    qa: "❓",
    live_zoom: "🔴",
    live_youtube: "🔴",
    file: "📎",
  };
  return map[value] || "📘";
}

function actionLabel(value: string) {
  if (value === "live_zoom" || value === "live_youtube") return "الدخول الآن";
  if (value === "video" || value === "youtube" || value === "zoom_recording") return "مشاهدة";
  if (value === "pdf") return "فتح PDF";
  if (value === "image") return "مشاهدة الصورة";
  if (value === "qa") return "فتح الأسئلة";
  return "فتح";
}

function liveKindLabel(value: string | null) {
  const map: Record<string, string> = {
    trade_review: "مراجعة صفقات",
    educational: "لقاء تعليمي",
    course: "دورة",
    workshop: "ورشة",
    qa: "أسئلة وأجوبة",
    other: "لقاء مباشر",
  };

  return map[value || ""] || "لقاء مباشر";
}

function liveStateLabel(value: string | null) {
  if (value === "live") return "مباشر الآن";
  if (value === "ended") return "منتهي";
  return "قادم";
}

function formatLiveDate(value: string | null) {
  if (!value) return "سيتم إعلان الموعد قريبًا";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "سيتم إعلان الموعد قريبًا";
  }

  return new Intl.DateTimeFormat(
    "ar-SA-u-ca-gregory",
    {
      timeZone: "Asia/Riyadh",
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }
  ).format(date);
}

export function AcademyTraineeClient({
  userId,
  courses,
  topics,
  contentItems,
  initialProgress,
  courseRequests = {},
  coursePayment = { whatsapp: "", bank: "", qr: "" },
  memberName = "عضو",
  justRequestedCourseId = null,
}: Props) {
  const router = useRouter();
  const refreshTimerRef =
    useRef<number | null>(null);

  const contentTopRef =
    useRef<HTMLDivElement | null>(null);

  const coursePanelRef =
    useRef<HTMLDivElement | null>(null);

  const topicPanelRef =
    useRef<HTMLDivElement | null>(null);

  const [tab, setTab] = useState<Tab>("all");
  // وميض ذهبي خفيف على أزرار الأقسام لمدة دقيقتين عند فتح الصفحة، ليلفت الانتباه إلى أنواع المحتوى.
  const [tabsGlow, setTabsGlow] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setTabsGlow(false), 120000);
    return () => window.clearTimeout(timer);
  }, []);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [displayCourses, setDisplayCourses] =
    useState<Course[]>(courses);
  const [displayTopics, setDisplayTopics] =
    useState<Topic[]>(topics);
  const [progressRows, setProgressRows] = useState(initialProgress);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [openingItemId, setOpeningItemId] = useState<string | null>(null);
  const [openingCourseId, setOpeningCourseId] = useState<string | null>(null);
  const [coursePanelFlash, setCoursePanelFlash] = useState(false);
  const [openingTopicId, setOpeningTopicId] = useState<string | null>(null);
  const [topicPanelFlash, setTopicPanelFlash] = useState(false);
  const [expandedImageUrl, setExpandedImageUrl] =
    useState<string | null>(null);

  const [displayContentItems, setDisplayContentItems] =
    useState<ContentItem[]>(contentItems);

  useEffect(() => {
    setDisplayContentItems(contentItems);
  }, [contentItems]);

  useEffect(() => {
    setDisplayCourses(courses);
  }, [courses]);

  const hasUpcomingCourse = displayCourses.some((course) =>
    isUpcomingCourse(course)
  );

  useEffect(() => {
    if (
      new URLSearchParams(window.location.search).get("upcoming") === "1"
    ) {
      setTab("all");
    }
  }, []);

  useScrollToUpcoming(hasUpcomingCourse, "gt-academy-upcoming-scrolled");

  useEffect(() => {
    setDisplayTopics(topics);
  }, [topics]);

  useEffect(() => {
    const missingPaths = Array.from(
      new Set(
        [
          ...displayCourses
            .filter(
              (course) =>
                course.cover_image_url &&
                !course.cover_url
            )
            .map(
              (course) =>
                course.cover_image_url
            ),
          ...displayTopics
            .filter(
              (topic) =>
                topic.cover_image_url &&
                !topic.cover_url
            )
            .map(
              (topic) =>
                topic.cover_image_url
            ),
        ].filter(
          (path): path is string =>
            Boolean(path)
        )
      )
    );

    if (missingPaths.length === 0) {
      return;
    }

    let cancelled = false;

    async function hydrateCovers() {
      const { data } =
        await supabase.storage
          .from("academy-files")
          .createSignedUrls(
            missingPaths,
            60 * 60
          );

      if (cancelled) return;

      const urlMap =
        new Map<string, string>();

      (data || []).forEach(
        (item, index) => {
          if (
            item?.signedUrl &&
            missingPaths[index]
          ) {
            urlMap.set(
              missingPaths[index],
              item.signedUrl
            );
          }
        }
      );

      if (urlMap.size === 0) {
        return;
      }

      setDisplayCourses((current) =>
        current.map((course) => ({
          ...course,
          cover_url:
            course.cover_url ||
            (course.cover_image_url
              ? urlMap.get(
                  course.cover_image_url
                ) || null
              : null),
        }))
      );

      setDisplayTopics((current) =>
        current.map((topic) => ({
          ...topic,
          cover_url:
            topic.cover_url ||
            (topic.cover_image_url
              ? urlMap.get(
                  topic.cover_image_url
                ) || null
              : null),
        }))
      );
    }

    void hydrateCovers();

    return () => {
      cancelled = true;
    };
  }, [displayCourses, displayTopics]);

  useEffect(() => {
    function applySectionFromUrl() {
      const section =
        new URL(
          window.location.href
        ).searchParams.get("section");

      const allowedTabs: Tab[] = [
        "all",
        "courses",
        "quick",
        "recordings",
        "bags",
        "visuals",
      ];

      if (
        section &&
        allowedTabs.includes(
          section as Tab
        )
      ) {
        setTab(section as Tab);
      } else {
        setTab("all");
      }
    }

    applySectionFromUrl();

    window.addEventListener(
      "popstate",
      applySectionFromUrl
    );

    return () => {
      window.removeEventListener(
        "popstate",
        applySectionFromUrl
      );
    };
  }, []);

  useEffect(() => {
    function scheduleRefresh() {
      if (
        refreshTimerRef.current !== null
      ) {
        window.clearTimeout(
          refreshTimerRef.current
        );
      }

      refreshTimerRef.current =
        window.setTimeout(() => {
          router.refresh();
          refreshTimerRef.current = null;
        }, 250);
    }

    const contentChannel = supabase
      .channel(
        "academy-trainee-content-realtime"
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table:
            "academy_content_items",
        },
        scheduleRefresh
      )
      .subscribe();

    const topicsChannel = supabase
      .channel(
        "academy-trainee-topics-realtime"
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "academy_topics",
        },
        scheduleRefresh
      )
      .subscribe();

    const handleFocus = () => {
      router.refresh();
    };

    const handleVisibility = () => {
      if (
        document.visibilityState ===
        "visible"
      ) {
        router.refresh();
      }
    };

    window.addEventListener(
      "focus",
      handleFocus
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    return () => {
      if (
        refreshTimerRef.current !== null
      ) {
        window.clearTimeout(
          refreshTimerRef.current
        );
      }

      window.removeEventListener(
        "focus",
        handleFocus
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );

      void supabase.removeChannel(
        contentChannel
      );

      void supabase.removeChannel(
        topicsChannel
      );
    };
  }, [router]);

  useEffect(() => {
    if (!selectedCourseId || !openingCourseId) {
      return;
    }

    let flashTimer: number | null = null;
    let finishTimer: number | null = null;

    const frame = window.requestAnimationFrame(() => {
      coursePanelRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });

      setCoursePanelFlash(true);

      flashTimer = window.setTimeout(() => {
        setCoursePanelFlash(false);
      }, 1400);

      finishTimer = window.setTimeout(() => {
        setOpeningCourseId(null);
      }, 700);
    });

    return () => {
      window.cancelAnimationFrame(frame);

      if (flashTimer !== null) {
        window.clearTimeout(flashTimer);
      }

      if (finishTimer !== null) {
        window.clearTimeout(finishTimer);
      }
    };
  }, [selectedCourseId, openingCourseId]);

  useEffect(() => {
    if (!selectedTopicId || !openingTopicId) {
      return;
    }

    let flashTimer: number | null = null;
    let finishTimer: number | null = null;

    const frame = window.requestAnimationFrame(() => {
      topicPanelRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });

      setTopicPanelFlash(true);

      flashTimer = window.setTimeout(() => {
        setTopicPanelFlash(false);
      }, 1400);

      finishTimer = window.setTimeout(() => {
        setOpeningTopicId(null);
      }, 700);
    });

    return () => {
      window.cancelAnimationFrame(frame);

      if (flashTimer !== null) {
        window.clearTimeout(flashTimer);
      }

      if (finishTimer !== null) {
        window.clearTimeout(finishTimer);
      }
    };
  }, [selectedTopicId, openingTopicId]);

  const progressMap = useMemo(
    () =>
      new Map(
        progressRows
          .filter((item) => item.content_item_id)
          .map((item) => [item.content_item_id as string, item])
      ),
    [progressRows]
  );

  const itemsByTopic = useMemo(() => {
    const map = new Map<string, ContentItem[]>();
    for (const item of displayContentItems) {
      map.set(item.topic_id, [...(map.get(item.topic_id) || []), item]);
    }
    return map;
  }, [displayContentItems]);

  const liveItems = displayContentItems.filter(
    (item) =>
      item.content_type === "live_zoom" ||
      item.content_type === "live_youtube"
  );

  const liveNowItems = liveItems.filter(
    (item) => item.live_state === "live"
  );

  const upcomingLiveItems = liveItems.filter(
    (item) =>
      item.live_state === "scheduled" ||
      !item.live_state
  );

  const endedLiveItems = liveItems.filter(
    (item) => item.live_state === "ended"
  );

  const filteredTopics = displayTopics.filter((topic) => {
    if (topic.category === "live_session") {
      return false;
    }

    if (tab === "all") return true;

    if (tab === "courses") {
      return (
        Boolean(topic.course_id) ||
        topic.category === "course_lesson"
      );
    }

    if (tab === "quick") {
      return (
        topic.category === "quick_lesson" ||
        topic.category === "quick" ||
        topic.category === "short_lesson"
      );
    }

    if (tab === "recordings") {
      return (
        topic.category === "recording" ||
        topic.category === "zoom_recording"
      );
    }

    if (tab === "bags") {
      return (
        topic.category === "training_bag" ||
        topic.category === "bag"
      );
    }

    return (
      topic.category === "visual_summary" ||
      topic.category === "summary"
    );
  });

  const selectedCourse = selectedCourseId
    ? displayCourses.find((course) => course.id === selectedCourseId) || null
    : null;

  const selectedCourseTopics = selectedCourseId
    ? displayTopics
        .filter((topic) => topic.course_id === selectedCourseId)
        .sort(
          (a, b) =>
            (a.sort_order || 0) -
            (b.sort_order || 0)
        )
    : [];

  const selectedTopic = selectedTopicId
    ? displayTopics.find((topic) => topic.id === selectedTopicId) || null
    : null;

  const selectedItems = selectedTopic
    ? itemsByTopic.get(selectedTopic.id) || []
    : [];

  function changeTab(nextTab: Tab) {
    setTab(nextTab);
    setSelectedCourseId(null);
    setSelectedTopicId(null);

    const url = new URL(
      window.location.href
    );

    if (nextTab === "all") {
      url.searchParams.delete("section");
    } else {
      url.searchParams.set(
        "section",
        nextTab
      );
    }

    window.history.pushState(
      {},
      "",
      `${url.pathname}${url.search}`
    );

    window.requestAnimationFrame(() => {
      contentTopRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  function openTopicPanel(topicId: string) {
    if (openingTopicId) {
      return;
    }

    setOpeningTopicId(topicId);
    setSelectedTopicId(topicId);
  }

  async function saveProgress(
    item: ContentItem,
    status: "opened" | "completed"
  ) {
    setBusyItemId(item.id);

    try {
      const existing = progressMap.get(item.id);
      const now = new Date().toISOString();

      if (existing) {
        const { data, error } = await supabase
          .from("academy_progress")
          .update({
            progress_status: status,
            progress_percent: status === "completed" ? 100 : Math.max(existing.progress_percent || 0, 25),
            first_opened_at: existing.first_opened_at || now,
            last_opened_at: now,
            completed_at: status === "completed" ? now : existing.completed_at,
          })
          .eq("id", existing.id)
          .select("*")
          .single();

        if (error || !data) throw new Error(error?.message || "تعذر تحديث التقدم.");

        setProgressRows((current) =>
          current.map((row) => (row.id === data.id ? data : row))
        );
      } else {
        const { data, error } = await supabase
          .from("academy_progress")
          .insert({
            user_id: userId,
            topic_id: item.topic_id,
            content_item_id: item.id,
            progress_status: status,
            progress_percent: status === "completed" ? 100 : 25,
            first_opened_at: now,
            last_opened_at: now,
            completed_at: status === "completed" ? now : null,
          })
          .select("*")
          .single();

        if (error || !data) throw new Error(error?.message || "تعذر حفظ التقدم.");

        setProgressRows((current) => [...current, data]);
      }
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "تعذر حفظ التقدم.");
    } finally {
      setBusyItemId(null);
    }
  }

  async function openItem(item: ContentItem) {
    const isLiveItem =
      item.content_type === "live_zoom" ||
      item.content_type === "live_youtube";

    if (isLiveItem && item.live_state !== "live") {
      return;
    }

    if (openingItemId) return;

    setOpeningItemId(item.id);

    try {
      await saveProgress(item, "opened");

      let target =
        item.external_url ||
        item.signed_url;

      if (!target && item.storage_path) {
        const { data, error } =
          await supabase.storage
            .from("academy-files")
            .createSignedUrl(
              item.storage_path,
              60 * 60
            );

        if (error || !data?.signedUrl) {
          window.alert(
            "تعذر فتح الملف الآن. يرجى المحاولة مرة أخرى."
          );
          return;
        }

        target = data.signedUrl;
      }

      if (target) {
        window.open(
          target,
          "_blank",
          "noopener,noreferrer"
        );
      } else {
        window.alert(
          "لا يوجد ملف أو رابط متاح لهذا المحتوى."
        );
      }
    } finally {
      window.setTimeout(() => {
        setOpeningItemId(null);
      }, 700);
    }
  }

  function topicCompletion(topicId: string) {
    const items = itemsByTopic.get(topicId) || [];
    if (!items.length) return 0;

    const completed = items.filter(
      (item) => progressMap.get(item.id)?.progress_status === "completed"
    ).length;

    return Math.round((completed / items.length) * 100);
  }

  return (
    <section className="academy-page" dir="rtl">
      <style>{`
        .academy-page{padding:20px;color:#fff}
        .academy-page *{box-sizing:border-box}
        .academy-head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:16px}
        .academy-head h1{margin:0;color:#f4d35e;font-size:clamp(28px,3vw,40px)}
        .academy-head p{margin:7px 0 0;color:#a4a9b2}
        .live-box{padding:16px;border:1px solid rgba(255,100,100,.4);border-radius:15px;background:linear-gradient(90deg,rgba(80,20,25,.82),rgba(35,14,17,.9));margin-bottom:16px}
        .live-box h2{margin:0;color:#ff8f8f}
        .live-box.upcoming{border-color:rgba(244,211,94,.34);background:linear-gradient(90deg,rgba(70,58,18,.5),rgba(25,22,14,.82))}
        .live-box.upcoming h2{color:#f4d35e}
        .live-box.ended{border-color:#363940;background:#111318}
        .live-box.ended h2{color:#aeb3bc}
        .live-now-head{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
        .live-dot{width:10px;height:10px;border-radius:999px;background:#ff4e59;box-shadow:0 0 0 0 rgba(255,78,89,.48);animation:livePulse 1.45s ease-out infinite}
        @keyframes livePulse{0%{box-shadow:0 0 0 0 rgba(255,78,89,.48)}70%{box-shadow:0 0 0 10px rgba(255,78,89,0)}100%{box-shadow:0 0 0 0 rgba(255,78,89,0)}}
        .live-grid,.course-grid,.topic-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-top:12px}
        .course-card-actions{display:flex;gap:8px;margin-top:13px}
        .course-open-btn{width:100%;min-height:42px;border-radius:10px;border:1px solid #f4d35e;background:linear-gradient(135deg,#b88a12,#f4d35e);color:#171208;font-weight:1000;cursor:pointer;transition:transform .12s ease,filter .18s ease,box-shadow .18s ease,background .18s ease}.course-open-btn:hover:not(:disabled){transform:translateY(-1px);filter:brightness(1.08);box-shadow:0 8px 20px rgba(216,170,25,.15)}.course-open-btn:active:not(:disabled){transform:scale(.97)}
        .course-open-btn.loading{background:linear-gradient(135deg,#8b680d,#f4d35e);box-shadow:0 0 0 3px rgba(244,211,94,.10),0 10px 24px rgba(216,170,25,.18)}
        .course-open-btn:disabled{opacity:.62;cursor:not-allowed}
        .course-panel{margin-top:18px;border:1px solid rgba(244,211,94,.28);border-radius:16px;padding:16px;background:#0d0f13;scroll-margin-top:96px;transition:border-color .22s ease,box-shadow .22s ease,background .22s ease}
        .course-panel.flash{border-color:#f4d35e;box-shadow:0 0 0 3px rgba(244,211,94,.10),0 16px 38px rgba(0,0,0,.28);background:linear-gradient(180deg,rgba(216,170,25,.08),#0d0f13 42%)}
        .course-panel-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:13px}
        .course-panel-head h2{margin:0;color:#f4d35e;font-size:21px}
        .course-panel-head p{margin:6px 0 0;color:#aeb3bc;line-height:1.7}
        .course-materials-list{display:grid;gap:10px}
        .course-material-card{display:grid;grid-template-columns:68px minmax(0,1fr) auto;align-items:center;gap:12px;padding:11px;border:1px solid #2b2e34;border-radius:12px;background:#121419}
        .course-material-thumb{width:68px;height:58px;border-radius:9px;object-fit:cover;border:1px solid rgba(244,211,94,.18);background:#090a0d}
        .course-material-icon{width:68px;height:58px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:28px;border:1px solid rgba(244,211,94,.15);background:rgba(216,170,25,.04)}
        .course-material-info{min-width:0}
        .course-material-info strong{display:block;color:#fff;font-size:14px}
        .course-material-info p{margin:5px 0 0;color:#aeb3bc;font-size:12px;line-height:1.65;white-space:pre-line}
        .course-material-open{min-height:38px;padding:8px 11px;border-radius:9px;border:1px solid rgba(244,211,94,.4);background:rgba(216,170,25,.08);color:#f4d35e;font-weight:1000;cursor:pointer;white-space:nowrap;transition:transform .12s ease,filter .18s ease,background .18s ease,border-color .18s ease,color .18s ease,box-shadow .18s ease}
        .course-material-open:hover:not(:disabled){transform:translateY(-1px);filter:brightness(1.12);border-color:#f4d35e;background:rgba(216,170,25,.14)}
        .course-material-open:active:not(:disabled){transform:scale(.97)}
        .course-material-open.loading{background:linear-gradient(135deg,#8a6a0f,#f4d35e);color:#171208;border-color:#f4d35e;box-shadow:0 0 0 3px rgba(244,211,94,.09)}
        .course-material-open:disabled{opacity:.62;cursor:not-allowed}
        .lesson-open{transition:transform .12s ease,filter .18s ease,background .18s ease,border-color .18s ease,color .18s ease,box-shadow .18s ease}
        .lesson-open:hover:not(:disabled){transform:translateY(-1px);filter:brightness(1.12);border-color:#f4d35e}
        .lesson-open:active:not(:disabled){transform:scale(.97)}
        .lesson-open.loading{background:linear-gradient(135deg,#8a6a0f,#f4d35e)!important;color:#171208!important;border-color:#f4d35e!important;box-shadow:0 0 0 3px rgba(244,211,94,.09)}
        .live-btn.loading{background:linear-gradient(135deg,#7d1d25,#ff7b83)!important;border-color:#ff9ca3!important;box-shadow:0 0 0 3px rgba(255,100,110,.10)}
        .live-card{border-color:rgba(255,95,105,.38)}
        .academy-live-card-title{
          margin:0;
          font-size:1.15rem !important;
          line-height:1.55 !important;
          font-weight:800 !important;
        }
        .live-card.live-active{border-color:#ff5e68;box-shadow:0 0 26px rgba(180,35,45,.18)}
        .live-card.upcoming-card{border-color:rgba(244,211,94,.3)}
        .live-card.ended-card{opacity:.76}
        .live-meta{display:flex;gap:7px;flex-wrap:wrap;margin-top:10px}
        .live-status{display:inline-flex;align-items:center;gap:5px;padding:5px 9px;border-radius:999px;font-size:11px;font-weight:1000}
        .live-status.live{color:#fff;background:#a92f38;border:1px solid #ff727a}
        .live-status.scheduled{color:#f4d35e;background:rgba(216,170,25,.08);border:1px solid rgba(244,211,94,.28)}
        .live-status.ended{color:#afb3bb;background:#23262c;border:1px solid #41454d}
        .live-date{margin-top:10px;padding:9px 10px;border-radius:10px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.07);color:#e4e6ea;font-size:12px;font-weight:800;line-height:1.7}
        .live-note{margin:9px 0 0;color:#9da2ab;font-size:12px;line-height:1.7}
        .live-btn:disabled{opacity:.5;cursor:not-allowed}
        .card{border:1px solid #30333a;border-radius:15px;background:linear-gradient(180deg,#17191e,#101216);overflow:hidden;transition:.18s}
        .card:hover{transform:translateY(-2px);border-color:rgba(244,211,94,.48)}
        .cover{width:100%;height:155px;object-fit:cover;display:block}
        .placeholder{height:155px;display:flex;align-items:center;justify-content:center;font-size:38px;color:#f4d35e;background:linear-gradient(135deg,#30270f,#16181c)}
        .body{padding:14px}
        .body h3{margin:0;color:#f4d35e}
        .body p{color:#aeb3bc;font-size:13px;line-height:1.7}
        .chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
        .chip{padding:5px 8px;border-radius:999px;border:1px solid rgba(244,211,94,.2);color:#d9c16a;font-size:11px;font-weight:900}
        .chip.green{color:#7fe3a0;border-color:rgba(80,210,115,.28)}
        .chip.locked{color:#aaa;border-color:#444}
        .tabs{
          position:sticky;
          top:8px;
          z-index:30;
          display:flex;
          gap:8px;
          flex-wrap:nowrap;
          margin:0 0 18px;
          padding:10px;
          overflow-x:auto;
          scrollbar-width:thin;
          border:1px solid rgba(244,211,94,.18);
          border-radius:14px;
          background:rgba(12,14,18,.94);
          backdrop-filter:blur(12px);
          box-shadow:0 10px 28px rgba(0,0,0,.24);
        }
        .tabs::-webkit-scrollbar{height:5px}
        .tabs::-webkit-scrollbar-thumb{background:#554618;border-radius:999px}
        .tab,.gold-btn,.complete-btn,.close-btn{min-height:42px;border-radius:10px;font-weight:900;cursor:pointer;transition:.15s}
        .tab{
          flex:0 0 auto;
          padding:8px 13px;
          border:1px solid #383b42;
          background:#121419;
          color:#ddd;
          white-space:nowrap;
        }
        .tab:hover,.tab.active{border-color:#f4d35e;color:#171208;background:linear-gradient(135deg,#b88a12,#f4d35e)}
        .tab.tab-glow{animation:academyTabGlow 2.8s ease-in-out infinite}
        @keyframes academyTabGlow{
          0%,100%{box-shadow:0 0 0 0 rgba(244,211,94,0);border-color:#383b42}
          50%{box-shadow:0 0 14px 2px rgba(244,211,94,.32);border-color:rgba(244,211,94,.8)}
        }
        @media (prefers-reduced-motion: reduce){.tab.tab-glow{animation:none}}
        .gold-btn{width:100%;margin-top:12px;border:1px solid rgba(244,211,94,.36);background:#211c10;color:#f4d35e;transition:transform .12s ease,filter .18s ease,background .18s ease,border-color .18s ease,box-shadow .18s ease}.gold-btn:hover:not(:disabled){transform:translateY(-1px);filter:brightness(1.12);border-color:#f4d35e;background:#2c2512}.gold-btn:active:not(:disabled){transform:scale(.97)}
        .gold-btn.loading{background:linear-gradient(135deg,#8a6a0f,#f4d35e)!important;color:#171208!important;border-color:#f4d35e!important;box-shadow:0 0 0 3px rgba(244,211,94,.09)}
        .gold-btn:disabled{opacity:.62;cursor:not-allowed}
        .live-btn{display:inline-flex;margin-top:10px;min-height:42px;align-items:center;padding:8px 14px;border-radius:10px;border:1px solid #ff7777;background:#ad3038;color:#fff;font-weight:900;cursor:pointer}
        .progress{height:8px;background:#24272d;border-radius:999px;overflow:hidden;margin-top:7px}
        .progress span{display:block;height:100%;background:linear-gradient(90deg,#b88a12,#f4d35e)}
        .topic-panel{margin-top:18px;border:1px solid rgba(244,211,94,.3);border-radius:15px;background:#0f1115;scroll-margin-top:96px;transition:border-color .22s ease,box-shadow .22s ease,background .22s ease}
        .topic-panel.flash{border-color:#f4d35e;box-shadow:0 0 0 3px rgba(244,211,94,.10),0 16px 38px rgba(0,0,0,.28);background:linear-gradient(180deg,rgba(216,170,25,.08),#0f1115 42%)}
        .topic-panel-head{padding:14px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #2c2f35}
        .topic-panel-head h2{margin:0;color:#f4d35e}
        .close-btn{width:38px;border:1px solid #665321;background:#211c10;color:#f4d35e}
        .lesson-list{padding:14px;display:grid;gap:10px}
        .lesson{padding:12px;border:1px solid #2c2f35;border-radius:12px;background:#14161b;display:flex;justify-content:space-between;align-items:center;gap:12px}
        .lesson.opened{border-color:rgba(244,211,94,.45);background:rgba(216,170,25,.07)}
        .lesson.completed{border-color:rgba(80,210,115,.35);background:rgba(60,180,90,.08)}
        .lesson strong{display:block}
        .lesson small{display:block;color:#9ca1aa;margin-top:5px}
        .lesson-actions{display:flex;gap:7px;flex-wrap:wrap}
        .lesson-actions button{min-height:38px;border-radius:9px;padding:7px 11px;font-weight:900;cursor:pointer}
        .lesson-open{border:1px solid rgba(244,211,94,.35);background:#211c10;color:#f4d35e}
        .complete-btn{border:1px solid rgba(80,210,115,.3);background:rgba(60,180,90,.1);color:#7fe3a0}
        .empty{padding:26px;text-align:center;color:#9ca1aa;border:1px dashed #40434a;border-radius:13px}
        .live-section-label{display:flex;align-items:center;gap:8px;margin:2px 0 8px;padding:8px 10px;border-radius:10px;border:1px solid rgba(244,211,94,.15);background:rgba(216,170,25,.04);color:#f4d35e;font-size:12px}
        .academy-content-top{scroll-margin-top:92px}
        .section-page-head{margin:4px 0 15px;padding:15px 16px;border:1px solid rgba(244,211,94,.18);border-radius:14px;background:linear-gradient(180deg,rgba(216,170,25,.055),rgba(255,255,255,.012))}
        .section-page-head h2{margin:0;color:#f4d35e;font-size:21px}
        .section-page-head p{margin:7px 0 0;color:#aeb3bc;font-size:13px;line-height:1.7}
        .live-goals-text{margin-top:11px;padding:11px 12px;border-radius:11px;border:1px solid rgba(244,211,94,.18);background:rgba(216,170,25,.055)}
        .live-goals-text strong{display:block;margin-bottom:6px;color:#f4d35e;font-size:12px;font-weight:1000}
        .live-goals-text p{margin:0;color:#e4e6ea;font-size:13px;line-height:1.85;white-space:pre-line}
        .live-goals-image-title{margin-top:12px;color:#d8bd67;font-size:12px;font-weight:1000}
        .live-goals-image-button{display:block;width:100%;margin-top:7px;padding:0;border:0;background:transparent;cursor:zoom-in;border-radius:12px;overflow:hidden}
        .live-goals-image{display:block;width:100%;max-height:230px;object-fit:cover;border-radius:12px;border:1px solid rgba(244,211,94,.25);transition:transform .18s ease,filter .18s ease}
        .live-goals-image-button:hover .live-goals-image{transform:scale(1.01);filter:brightness(1.06)}
        .image-modal{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.88);backdrop-filter:blur(5px)}
        .image-modal-card{position:relative;width:min(1100px,96vw);max-height:92vh;display:flex;align-items:center;justify-content:center}
        .image-modal-card img{display:block;max-width:100%;max-height:88vh;object-fit:contain;border-radius:14px;border:1px solid rgba(244,211,94,.32);box-shadow:0 20px 60px rgba(0,0,0,.5)}
        .image-modal-close{position:absolute;top:-12px;left:-12px;width:42px;height:42px;border-radius:999px;border:1px solid rgba(255,255,255,.25);background:#17191e;color:#fff;font-size:20px;font-weight:1000;cursor:pointer}

        /* =========================================
           LIGHT THEME — ACADEMY
           Colors only. Existing font sizes, card sizes,
           spacing and responsive behavior stay unchanged.
           ========================================= */

        .gt-shell.gt-theme-light .academy-page{
          color:#17343a !important;
        }

        .gt-shell.gt-theme-light .academy-head h1{
          color:#2f7f86 !important;
        }

        .gt-shell.gt-theme-light .academy-head p{
          color:#385b60 !important;
        }

        /* Tabs */
        .gt-shell.gt-theme-light .tabs{
          border-color:rgba(79,191,195,.24) !important;
          background:rgba(247,251,251,.96) !important;
          box-shadow:0 10px 24px rgba(47,127,134,.08) !important;
        }

        .gt-shell.gt-theme-light .tabs::-webkit-scrollbar-thumb{
          background:#94cfd2 !important;
        }

        .gt-shell.gt-theme-light .tab{
          border-color:rgba(79,191,195,.22) !important;
          background:#eef6f6 !important;
          color:#3b6268 !important;
        }

        .gt-shell.gt-theme-light .tab:hover,
        .gt-shell.gt-theme-light .tab.active{
          border-color:#4fbfc3 !important;
          color:#17343a !important;
          background:linear-gradient(135deg,#9edadd,#74c6cb) !important;
        }

        /* Section heading */
        .gt-shell.gt-theme-light .section-page-head{
          border-color:rgba(79,191,195,.22) !important;
          background:linear-gradient(135deg,#eef8f8,#f7fbfb 58%,#f2f4dd) !important;
          box-shadow:0 8px 20px rgba(47,127,134,.06) !important;
        }

        .gt-shell.gt-theme-light .section-page-head h2{
          color:#2f7f86 !important;
        }

        .gt-shell.gt-theme-light .section-page-head p{
          color:#4d686d !important;
        }

        /* Main content cards */
        .gt-shell.gt-theme-light .academy-page .card{
          border-color:rgba(79,191,195,.22) !important;
          background:linear-gradient(180deg,#ffffff,#f7faf9) !important;
          box-shadow:0 10px 24px rgba(47,127,134,.07) !important;
        }

        .gt-shell.gt-theme-light .academy-page .card:hover{
          border-color:rgba(47,127,134,.42) !important;
          box-shadow:0 14px 30px rgba(47,127,134,.11) !important;
        }

        .gt-shell.gt-theme-light .placeholder{
          color:#2f7f86 !important;
          background:linear-gradient(135deg,#d8eff1,#bfe1e4) !important;
        }

        .gt-shell.gt-theme-light .body,
        .gt-shell.gt-theme-light .body h3,
        .gt-shell.gt-theme-light .body p{
          background:transparent !important;
          box-shadow:none !important;
        }

        .gt-shell.gt-theme-light .body h3{
          color:#17343a !important;
        }

        .gt-shell.gt-theme-light .body p{
          color:#526d72 !important;
        }

        /* Chips */
        .gt-shell.gt-theme-light .chip{
          color:#5f4a08 !important;
          border-color:#c9b95e !important;
          background:#eee7b7 !important;
        }

        .gt-shell.gt-theme-light .chip.green{
          color:#1f633f !important;
          border-color:#82bd98 !important;
          background:#dcefe4 !important;
        }

        .gt-shell.gt-theme-light .chip.locked{
          color:#5d676b !important;
          border-color:#bcc5c8 !important;
          background:#e9edef !important;
        }

        /* Course buttons */
        .gt-shell.gt-theme-light .course-open-btn{
          border-color:#4fbfc3 !important;
          background:linear-gradient(135deg,#9edadd,#74c6cb) !important;
          color:#17343a !important;
        }

        .gt-shell.gt-theme-light .course-open-btn.loading{
          background:linear-gradient(135deg,#75c4c8,#4fbfc3) !important;
          box-shadow:0 0 0 3px rgba(79,191,195,.11),0 10px 24px rgba(47,127,134,.14) !important;
        }

        .gt-shell.gt-theme-light .gold-btn,
        .gt-shell.gt-theme-light .course-material-open,
        .gt-shell.gt-theme-light .lesson-open{
          border-color:rgba(79,191,195,.38) !important;
          background:#eef6f6 !important;
          color:#2f7f86 !important;
        }

        .gt-shell.gt-theme-light .gold-btn:hover:not(:disabled),
        .gt-shell.gt-theme-light .course-material-open:hover:not(:disabled),
        .gt-shell.gt-theme-light .lesson-open:hover:not(:disabled){
          border-color:#4fbfc3 !important;
          background:#dff1f2 !important;
        }

        .gt-shell.gt-theme-light .gold-btn.loading,
        .gt-shell.gt-theme-light .course-material-open.loading,
        .gt-shell.gt-theme-light .lesson-open.loading{
          background:linear-gradient(135deg,#75c4c8,#4fbfc3) !important;
          color:#17343a !important;
          border-color:#4fbfc3 !important;
          box-shadow:0 0 0 3px rgba(79,191,195,.10) !important;
        }

        .gt-shell.gt-theme-light .complete-btn{
          border-color:#82bd98 !important;
          background:#dcefe4 !important;
          color:#1f633f !important;
        }

        /* Course panel */
        .gt-shell.gt-theme-light .course-panel{
          border-color:rgba(79,191,195,.26) !important;
          background:#f7faf9 !important;
          box-shadow:0 10px 24px rgba(47,127,134,.06) !important;
        }

        .gt-shell.gt-theme-light .course-panel.flash{
          border-color:#4fbfc3 !important;
          box-shadow:0 0 0 3px rgba(79,191,195,.10),0 16px 34px rgba(47,127,134,.10) !important;
          background:linear-gradient(180deg,rgba(79,191,195,.10),#f7faf9 42%) !important;
        }

        .gt-shell.gt-theme-light .course-panel-head h2{
          color:#2f7f86 !important;
        }

        .gt-shell.gt-theme-light .course-panel-head p{
          color:#526d72 !important;
        }

        .gt-shell.gt-theme-light .course-material-card{
          border-color:rgba(79,191,195,.20) !important;
          background:#ffffff !important;
        }

        .gt-shell.gt-theme-light .course-material-thumb,
        .gt-shell.gt-theme-light .course-material-icon{
          border-color:rgba(79,191,195,.22) !important;
          background:#eef6f6 !important;
        }

        .gt-shell.gt-theme-light .course-material-info strong{
          color:#17343a !important;
        }

        .gt-shell.gt-theme-light .course-material-info p{
          color:#526d72 !important;
        }

        /* Topic / lesson panel */
        .gt-shell.gt-theme-light .topic-panel{
          border-color:rgba(79,191,195,.26) !important;
          background:#f7faf9 !important;
        }

        .gt-shell.gt-theme-light .topic-panel.flash{
          border-color:#4fbfc3 !important;
          box-shadow:0 0 0 3px rgba(79,191,195,.10),0 16px 34px rgba(47,127,134,.10) !important;
          background:linear-gradient(180deg,rgba(79,191,195,.10),#f7faf9 42%) !important;
        }

        .gt-shell.gt-theme-light .topic-panel-head{
          border-bottom-color:rgba(79,191,195,.18) !important;
        }

        .gt-shell.gt-theme-light .topic-panel-head h2{
          color:#2f7f86 !important;
        }

        .gt-shell.gt-theme-light .close-btn{
          border-color:rgba(138,115,184,.34) !important;
          background:#eee8f7 !important;
          color:#69538f !important;
        }

        .gt-shell.gt-theme-light .lesson{
          border-color:rgba(79,191,195,.20) !important;
          background:#ffffff !important;
          color:#17343a !important;
        }

        .gt-shell.gt-theme-light .lesson.opened{
          border-color:rgba(184,134,11,.34) !important;
          background:#f5efcf !important;
        }

        .gt-shell.gt-theme-light .lesson.completed{
          border-color:rgba(72,157,104,.36) !important;
          background:#e2f1e7 !important;
        }

        .gt-shell.gt-theme-light .lesson small{
          color:#61767a !important;
        }

        .gt-shell.gt-theme-light .progress{
          background:#dce6e8 !important;
        }

        .gt-shell.gt-theme-light .progress span{
          background:linear-gradient(90deg,#75c4c8,#4fbfc3) !important;
        }

        .gt-shell.gt-theme-light .empty{
          color:#61767a !important;
          border-color:rgba(79,191,195,.26) !important;
          background:#f8fbfb !important;
        }

        /* Live sections — semantic colors remain meaningful */
        .gt-shell.gt-theme-light .live-section-label{
          border-color:rgba(79,191,195,.24) !important;
          background:#eef6f6 !important;
          color:#2f7f86 !important;
        }

        .gt-shell.gt-theme-light .live-box{
          border-color:rgba(207,102,115,.42) !important;
          background:linear-gradient(135deg,#f6e1e4,#f1c9cf) !important;
        }

        .gt-shell.gt-theme-light .live-box h2{
          color:#913743 !important;
        }

        .gt-shell.gt-theme-light .live-box.upcoming{
          border-color:rgba(184,134,11,.34) !important;
          background:linear-gradient(135deg,#f3edc9,#e8dda0) !important;
        }

        .gt-shell.gt-theme-light .live-box.upcoming h2{
          color:#7b6507 !important;
        }

        .gt-shell.gt-theme-light .live-box.ended{
          border-color:#c7d0d3 !important;
          background:#eef2f3 !important;
        }

        .gt-shell.gt-theme-light .live-box.ended h2{
          color:#647176 !important;
        }

        .gt-shell.gt-theme-light .live-card.live-active{
          border-color:#cf6673 !important;
          box-shadow:0 0 22px rgba(207,102,115,.12) !important;
        }

        .gt-shell.gt-theme-light .live-card.upcoming-card{
          border-color:rgba(184,134,11,.34) !important;
        }

        .gt-shell.gt-theme-light .live-status.live{
          color:#fff !important;
          background:#b84652 !important;
          border-color:#d87983 !important;
        }

        .gt-shell.gt-theme-light .live-status.scheduled{
          color:#6e5700 !important;
          background:#efe5b5 !important;
          border-color:#c8ad55 !important;
        }

        .gt-shell.gt-theme-light .live-status.ended{
          color:#5d676b !important;
          background:#e5eaec !important;
          border-color:#bcc5c8 !important;
        }

        .gt-shell.gt-theme-light .live-date{
          background:#f7faf9 !important;
          border-color:rgba(79,191,195,.20) !important;
          color:#294b50 !important;
        }

        .gt-shell.gt-theme-light .live-note{
          color:#526d72 !important;
        }

        .gt-shell.gt-theme-light .live-goals-text{
          border-color:rgba(79,191,195,.22) !important;
          background:#eef6f6 !important;
        }

        .gt-shell.gt-theme-light .live-goals-text strong{
          color:#2f7f86 !important;
        }

        .gt-shell.gt-theme-light .live-goals-text p{
          color:#294b50 !important;
        }

        .gt-shell.gt-theme-light .live-goals-image-title{
          color:#2f7f86 !important;
        }

        .gt-shell.gt-theme-light .live-goals-image{
          border-color:rgba(79,191,195,.28) !important;
        }

        /* Keep the live entry button red because it indicates an active live event */
        .gt-shell.gt-theme-light .live-btn{
          border-color:#d87983 !important;
          background:#b84652 !important;
          color:#fff !important;
        }

        .gt-shell.gt-theme-light .live-btn.loading{
          background:linear-gradient(135deg,#9f3440,#cf6673) !important;
          border-color:#d87983 !important;
          box-shadow:0 0 0 3px rgba(207,102,115,.10) !important;
        }

        @media(max-width:720px){
          .academy-page{padding:12px}
          .tabs{top:6px;margin-bottom:14px;padding:8px}
          .tab{min-height:40px;padding:7px 12px;font-size:12px}
          .course-material-card{grid-template-columns:54px minmax(0,1fr)}
          .course-material-thumb,.course-material-icon{width:54px;height:50px}
          .course-material-open{grid-column:1 / -1;width:100%}
          .lesson{flex-direction:column;align-items:stretch}
          .lesson-actions{display:grid}
          .lesson-actions button{width:100%}
        }
      `}</style>

      <div className="academy-head">
        <div>
          <h1>🎓 الأكاديمية</h1>
          <p>دروس قصيرة، تسجيلات، حقائب وملخصات تعليمية في مكان واحد.</p>
        </div>
      </div>

      <div className="tabs">
        {[
          ["all","الكل"],
          ["courses","الدورات"],
          ["quick","الشروحات السريعة"],
          ["recordings","التسجيلات"],
          ["bags","الحقائب"],
          ["visuals","الملخصات"],
        ].map(([key,label], index) => (
          <button
            key={key}
            className={`tab ${tab === key ? "active" : ""} ${tabsGlow && tab !== key ? "tab-glow" : ""}`}
            style={tabsGlow ? { animationDelay: `${index * 0.35}s` } : undefined}
            onClick={() => {
              setTabsGlow(false);
              changeTab(key as Tab);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <div
        ref={contentTopRef}
        className="academy-content-top"
      />

      {tab !== "all" ? (
        <div className="section-page-head">
          <h2>
            {tab === "courses"
              ? "🎓 الدورات"
              : tab === "quick"
                ? "⚡ الشروحات السريعة"
                : tab === "recordings"
                  ? "🎥 التسجيلات"
                  : tab === "bags"
                    ? "📚 الحقائب التدريبية"
                    : "🖼️ الملخصات البصرية"}
          </h2>
          <p>
            {tab === "courses"
              ? "كل الدورات المتاحة لك في مكان واحد."
              : tab === "quick"
                ? "الشروحات التعليمية السريعة فقط."
                : tab === "recordings"
                  ? "التسجيلات المنشورة فقط."
                  : tab === "bags"
                    ? "الحقائب والملفات التدريبية فقط."
                    : "الصور والملخصات البصرية فقط."}
          </p>
        </div>
      ) : null}

      {tab === "all" &&
      (liveNowItems.length > 0 ||
        upcomingLiveItems.length > 0) && (
        <div className="live-section-label">
          <span>
            {liveNowItems.length > 0
              ? "🔴"
              : "📡"}
          </span>
          <strong>
            {liveNowItems.length > 0
              ? "البث المباشر الآن"
              : "اللقاء القادم"}
          </strong>
        </div>
      )}

      {tab === "all" &&
      liveNowItems.length > 0 && (
        <div className="live-box">
          <div className="live-now-head">
            <span className="live-dot" />
            <h2>مباشر الآن</h2>
          </div>

          <div className="live-grid">
            {liveNowItems.map((item) => {
              const topic = displayTopics.find(
                (x) => x.id === item.topic_id
              );

              return (
                <div
                  className="card live-card live-active"
                  key={item.id}
                >
                  <div className="body">
                    <h3 className="academy-live-card-title">
                      {topic?.title ||
                        item.title ||
                        "لقاء مباشر"}
                    </h3>

                    {(item.description ||
                      topic?.description) ? (
                      <div className="live-goals-text">
                        <strong>
                          🎯 الهدف العام / أهداف اللقاء
                        </strong>
                        <p>
                          {item.description ||
                            topic?.description}
                        </p>
                      </div>
                    ) : null}

                    <div className="live-meta">
                      <span className="live-status live">
                        🔴 مباشر الآن
                      </span>
                      <span className="chip">
                        {liveKindLabel(
                          item.live_kind
                        )}
                      </span>
                    </div>

                    <div className="live-date">
                      🗓️ {formatLiveDate(
                        item.scheduled_at
                      )}
                    </div>

                    {item.live_image_url ? (
                      <>
                        <div className="live-goals-image-title">
                          🖼️ صورة أهداف اللقاء / البرنامج
                        </div>
                        <button
                          type="button"
                          className="live-goals-image-button"
                          onClick={() =>
                            setExpandedImageUrl(
                              item.live_image_url
                            )
                          }
                          aria-label="تكبير صورة أهداف اللقاء"
                          title="اضغط لعرض الصورة بحجم كبير"
                        >
                          <img
                            className="live-goals-image"
                            src={item.live_image_url}
                            alt={`أهداف ${topic?.title || item.title || "اللقاء"}`}
                          />
                        </button>                      </>
                    ) : null}


                    {item.meeting_code ? (
                      <p className="live-note">
                        🔐 كود / كلمة المرور:{" "}
                        {item.meeting_code}
                      </p>
                    ) : null}

                    <button
                      className={`live-btn ${
                        openingItemId === item.id
                          ? "loading"
                          : ""
                      }`}
                      onClick={() =>
                        void openItem(item)
                      }
                      disabled={
                        busyItemId === item.id ||
                        Boolean(openingItemId)
                      }
                    >
                      {openingItemId === item.id
                        ? "⏳ جارٍ فتح اللقاء..."
                        : "🔴 دخول اللقاء"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "all" &&
      upcomingLiveItems.length > 0 && (
        <div className="live-box upcoming">
          <h2>📅 اللقاءات القادمة</h2>
          <p className="live-note">
            يظهر زر الدخول فقط عندما يتم تفعيل
            اللقاء وبدء البث.
          </p>

          <div className="live-grid">
            {upcomingLiveItems.map((item) => {
              const topic = displayTopics.find(
                (x) => x.id === item.topic_id
              );

              return (
                <div
                  className="card live-card upcoming-card"
                  key={item.id}
                >
                  <div className="body">
                    <h3 className="academy-live-card-title">
                      {topic?.title ||
                        item.title ||
                        "لقاء قادم"}
                    </h3>

                    {(item.description ||
                      topic?.description) ? (
                      <div className="live-goals-text">
                        <strong>
                          🎯 الهدف العام / أهداف اللقاء
                        </strong>
                        <p>
                          {item.description ||
                            topic?.description}
                        </p>
                      </div>
                    ) : null}

                    <div className="live-meta">
                      <span className="live-status scheduled">
                        📅 {liveStateLabel(
                          item.live_state
                        )}
                      </span>
                      <span className="chip">
                        {liveKindLabel(
                          item.live_kind
                        )}
                      </span>
                    </div>

                    <div className="live-date">
                      🗓️ {formatLiveDate(
                        item.scheduled_at
                      )}
                    </div>

                    {item.live_image_url ? (
                      <>
                        <div className="live-goals-image-title">
                          🖼️ صورة أهداف اللقاء / البرنامج
                        </div>
                        <button
                          type="button"
                          className="live-goals-image-button"
                          onClick={() =>
                            setExpandedImageUrl(
                              item.live_image_url
                            )
                          }
                          aria-label="تكبير صورة أهداف اللقاء"
                          title="اضغط لعرض الصورة بحجم كبير"
                        >
                          <img
                            className="live-goals-image"
                            src={item.live_image_url}
                            alt={`أهداف ${topic?.title || item.title || "اللقاء"}`}
                          />
                        </button>                      </>
                    ) : null}


                    <p className="live-note">
                      🔒 رابط الدخول غير متاح
                      حاليًا.
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "all" &&
      endedLiveItems.length > 0 && (
        <div className="live-box ended">
          <h2>✅ اللقاءات المنتهية</h2>

          <div className="live-grid">
            {endedLiveItems.map((item) => {
              const topic = displayTopics.find(
                (x) => x.id === item.topic_id
              );

              return (
                <div
                  className="card live-card ended-card"
                  key={item.id}
                >
                  <div className="body">
                    <h3 className="academy-live-card-title">
                      {topic?.title ||
                        item.title ||
                        "لقاء مباشر"}
                    </h3>

                    {(item.description ||
                      topic?.description) ? (
                      <div className="live-goals-text">
                        <strong>
                          🎯 الهدف العام / أهداف اللقاء
                        </strong>
                        <p>
                          {item.description ||
                            topic?.description}
                        </p>
                      </div>
                    ) : null}

                    <div className="live-meta">
                      <span className="live-status ended">
                        ✅ منتهي
                      </span>
                      <span className="chip">
                        {liveKindLabel(
                          item.live_kind
                        )}
                      </span>
                    </div>

                    <div className="live-date">
                      🗓️ {formatLiveDate(
                        item.scheduled_at
                      )}
                    </div>

                    {item.live_image_url ? (
                      <>
                        <div className="live-goals-image-title">
                          🖼️ صورة أهداف اللقاء / البرنامج
                        </div>
                        <button
                          type="button"
                          className="live-goals-image-button"
                          onClick={() =>
                            setExpandedImageUrl(
                              item.live_image_url
                            )
                          }
                          aria-label="تكبير صورة أهداف اللقاء"
                          title="اضغط لعرض الصورة بحجم كبير"
                        >
                          <img
                            className="live-goals-image"
                            src={item.live_image_url}
                            alt={`أهداف ${topic?.title || item.title || "اللقاء"}`}
                          />
                        </button>                      </>
                    ) : null}

                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(tab === "all" ||
        tab === "courses") &&
      displayCourses.length > 0 && (
        <>
        <CourseViewToggle gridSelector=".course-grid" />
        <UpcomingCourseStyles />
        {groupCourses(displayCourses).map((group) => (
        <section className="gt-course-group" key={group.key}>
        <h3 className="gt-course-group-title">{group.title}</h3>
        <div className="course-grid">
          {group.courses.map((course) => (
            <article
              className={`card${isUpcomingCourse(course) ? " gt-upcoming-card" : ""}${isStartingSoon(course) ? " gt-upcoming-soon" : ""}`}
              key={course.id}
              id={`course-${course.id}`}
            >
              {course.cover_url ? (
                <img src={course.cover_url} alt={course.title} className="cover" />
              ) : (
                <div className="placeholder">🎓</div>
              )}
              <div className="body">
                {isUpcomingCourse(course) ? <UpcomingCourseBadge /> : null}
                <h3>{course.title}</h3>
                <p>{course.description || "دورة تدريبية داخل الأكاديمية."}</p>
                <div className="chips">
                  <span className="chip">
                    {course.course_type === "level" ? "مستوى" : course.course_type === "path" ? "مسار" : "دورة"}
                  </span>
                  {course.course_details?.tag ? (
                    <span className="chip gt-level-chip">
                      {course.course_details.tag}
                    </span>
                  ) : null}
                  <span className={`chip ${course.has_access ? "green" : "locked"}`}>
                    {course.has_access ? "🔓 متاحة" : "🔒 مقفلة"}
                  </span>
                </div>

                <AcademyCourseOffer course={course} />

                <div className="course-card-actions">
                  <button
                    type="button"
                    className={`course-open-btn ${
                      openingCourseId === course.id
                        ? "loading"
                        : ""
                    }`}
                    disabled={
                      !course.has_access ||
                      Boolean(openingCourseId)
                    }
                    onClick={() => {
                      if (!course.has_access) {
                        return;
                      }

                      setOpeningCourseId(course.id);
                      setSelectedCourseId(course.id);
                      setSelectedTopicId(null);
                    }}
                  >
                    {!course.has_access
                      ? "🔒 الدورة مقفلة"
                      : openingCourseId === course.id
                        ? "⏳ جارٍ فتح محتوى الدورة..."
                        : selectedCourseId === course.id
                          ? "✅ المحتوى مفتوح"
                          : "📂 فتح محتوى الدورة"}
                  </button>
                </div>

                {!course.has_access ? (
                  <CourseRequestBox
                    course={course}
                    request={courseRequests[course.id] || null}
                    payment={coursePayment}
                    memberName={memberName}
                    justRequested={justRequestedCourseId === course.id}
                  />
                ) : null}
                <CourseCardToggle cardSelector=".card" />
              </div>
            </article>
          ))}
        </div>
        </section>
        ))}
        </>
      )}

      {selectedCourse &&
      selectedCourse.has_access ? (
        <div
          ref={coursePanelRef}
          className={`course-panel ${
            coursePanelFlash ? "flash" : ""
          }`}
        >
          <div className="course-panel-head">
            <div>
              <h2>
                🎓 {selectedCourse.title}
              </h2>
              <p>
                {selectedCourse.description ||
                  "محتوى الدورة التدريبية."}
              </p>
            </div>

            <button
              type="button"
              className="close-btn"
              onClick={() => {
                setSelectedCourseId(null);
                setOpeningCourseId(null);
                setCoursePanelFlash(false);
              }}
            >
              ✕
            </button>
          </div>

          {selectedCourseTopics.length === 0 ? (
            <div className="empty">
              لا يوجد محتوى منشور داخل هذه الدورة حتى الآن.
            </div>
          ) : (
            <div className="course-materials-list">
              {selectedCourseTopics.map((topic) => {
                const topicItems =
                  itemsByTopic.get(topic.id) || [];
                const primaryItem =
                  topicItems[0] || null;

                const isPrimaryCompleted =
                  primaryItem
                    ? progressMap.get(
                        primaryItem.id
                      )?.progress_status ===
                      "completed"
                    : false;

                return (
                  <div
                    key={topic.id}
                    className="course-material-card"
                    style={
                      isPrimaryCompleted
                        ? {
                            borderColor:
                              "rgba(80,210,115,.42)",
                            background:
                              "rgba(60,180,90,.075)",
                          }
                        : undefined
                    }
                  >
                    {topic.cover_url ? (
                      <img
                        className="course-material-thumb"
                        src={topic.cover_url}
                        alt={topic.title}
                      />
                    ) : (
                      <div className="course-material-icon">
                        {courseTopicIcon(
                          topic.category
                        )}
                      </div>
                    )}

                    <div className="course-material-info">
                      <strong>
                        {courseTopicIcon(
                          topic.category
                        )}{" "}
                        {topic.title}
                      </strong>

                      <p>
                        {topic.description ||
                          categoryLabel(
                            topic.category
                          )}
                      </p>

                      <div className="chips">
                        <span className="chip">
                          {categoryLabel(
                            topic.category
                          )}
                        </span>

                        {topicItems.length > 1 ? (
                          <span className="chip">
                            {topicItems.length} عناصر
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gap: 7,
                      }}
                    >
                      <button
                        type="button"
                        className={`course-material-open ${
                          primaryItem &&
                          openingItemId ===
                            primaryItem.id
                            ? "loading"
                            : topicItems.length > 1 &&
                                openingTopicId === topic.id
                              ? "loading"
                              : ""
                        }`}
                        disabled={
                          !primaryItem ||
                          Boolean(openingItemId) ||
                          Boolean(openingTopicId)
                        }
                        onClick={() => {
                          if (topicItems.length > 1) {
                            openTopicPanel(topic.id);
                            return;
                          }

                          if (primaryItem) {
                            void openItem(
                              primaryItem
                            );
                          }
                        }}
                      >
                        {topicItems.length > 1 &&
                        openingTopicId === topic.id
                          ? "⏳ جارٍ فتح المحتوى..."
                          : primaryItem &&
                              openingItemId ===
                                primaryItem.id
                            ? "⏳ جارٍ الفتح..."
                            : topic.category ===
                              "training_bag"
                            ? "📄 فتح الحقيبة"
                            : topic.category ===
                                "visual_summary"
                              ? "🖼️ فتح الصورة"
                              : topicItems.length > 1
                                ? "عرض المحتوى"
                                : "فتح"}
                      </button>

                      {primaryItem &&
                      topicItems.length === 1 ? (
                        <button
                          type="button"
                          className="complete-btn"
                          disabled={
                            busyItemId ===
                              primaryItem.id ||
                            isPrimaryCompleted
                          }
                          onClick={() =>
                            saveProgress(
                              primaryItem,
                              "completed"
                            )
                          }
                        >
                          {isPrimaryCompleted
                            ? "✅ مكتمل"
                            : "✓ تم الإكمال"}
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {tab === "courses" ? null :
      filteredTopics.length === 0 ? (
        <div className="empty">
          لا يوجد محتوى منشور في هذا القسم حاليًا.
        </div>
      ) : (
        <div className="topic-grid">
          {filteredTopics.map((topic) => {
            const items = itemsByTopic.get(topic.id) || [];
            const completion = topicCompletion(topic.id);

            return (
              <article className="card" key={topic.id}>
                {topic.cover_url ? (
                  <img src={topic.cover_url} alt={topic.title} className="cover" />
                ) : (
                  <div className="placeholder">
                    {topic.category === "training_bag" ? "📚" : topic.category === "visual_summary" ? "🖼️" : topic.category === "recording" ? "🎥" : "📊"}
                  </div>
                )}
                <div className="body">
                  <h3>{topic.title}</h3>
                  <p>{topic.description || "محتوى تعليمي مختصر."}</p>
                  <div className="chips">
                    <span className="chip">{categoryLabel(topic.category)}</span>
                    {topic.estimated_minutes ? <span className="chip">⏱ {topic.estimated_minutes} دقيقة</span> : null}
                    <span className="chip">{items.length} عنصر</span>
                  </div>
                  {items.length > 0 && (
                    <>
                      <div className="chips" style={{justifyContent:"space-between"}}>
                        <span className="chip">التقدم</span>
                        <span className="chip">{completion}%</span>
                      </div>
                      <div className="progress">
                        <span style={{width:`${completion}%`}} />
                      </div>
                    </>
                  )}
                  <button
                    className={`gold-btn ${
                      openingTopicId === topic.id
                        ? "loading"
                        : ""
                    }`}
                    disabled={Boolean(openingTopicId)}
                    onClick={() =>
                      openTopicPanel(topic.id)
                    }
                  >
                    {openingTopicId === topic.id
                      ? "⏳ جارٍ فتح المحتوى..."
                      : selectedTopicId === topic.id
                        ? "✅ المحتوى مفتوح"
                        : items.length > 1
                          ? "مشاهدة الأجزاء"
                          : "فتح المحتوى"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedTopic && (
        <div
          ref={topicPanelRef}
          className={`topic-panel ${
            topicPanelFlash ? "flash" : ""
          }`}
        >
          <div className="topic-panel-head">
            <h2>{selectedTopic.title}</h2>
            <button
              className="close-btn"
              onClick={() => {
                setSelectedTopicId(null);
                setOpeningTopicId(null);
                setTopicPanelFlash(false);
              }}
            >
              ✕
            </button>
          </div>
          <div className="lesson-list">
            {selectedItems.length === 0 ? (
              <div className="empty">لا توجد عناصر داخل هذا الموضوع بعد.</div>
            ) : (
              selectedItems.map((item) => {
                const status = progressMap.get(item.id)?.progress_status || "not_started";
                return (
                  <div
                    key={item.id}
                    className={`lesson ${status === "completed" ? "completed" : status === "opened" ? "opened" : ""}`}
                  >
                    <div>
                      <strong>{contentIcon(item.content_type)} {item.title}</strong>
                      <small style={{ whiteSpace: "pre-line" }}>
                        {item.description ||
                          actionLabel(item.content_type)}
                      </small>
                    </div>
                    <div className="lesson-actions">
                      <button
                        className={`lesson-open ${
                          openingItemId === item.id
                            ? "loading"
                            : ""
                        }`}
                        disabled={
                          busyItemId === item.id ||
                          Boolean(openingItemId)
                        }
                        onClick={() =>
                          void openItem(item)
                        }
                      >
                        {openingItemId === item.id
                          ? "⏳ جارٍ الفتح..."
                          : status === "completed"
                            ? "فتح مرة أخرى"
                            : actionLabel(
                                item.content_type
                              )}
                      </button>
                      <button
                        className="complete-btn"
                        disabled={busyItemId === item.id || status === "completed"}
                        onClick={() => saveProgress(item, "completed")}
                      >
                        {status === "completed" ? "✅ مكتمل" : "✓ تم الإكمال"}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
      {expandedImageUrl ? (
        <div
          className="image-modal"
          role="dialog"
          aria-modal="true"
          aria-label="عرض صورة أهداف اللقاء"
          onClick={() =>
            setExpandedImageUrl(null)
          }
        >
          <div
            className="image-modal-card"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <button
              type="button"
              className="image-modal-close"
              onClick={() =>
                setExpandedImageUrl(null)
              }
              aria-label="إغلاق الصورة"
            >
              ✕
            </button>

            <img
              src={expandedImageUrl}
              alt="صورة أهداف اللقاء بحجم كبير"
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
