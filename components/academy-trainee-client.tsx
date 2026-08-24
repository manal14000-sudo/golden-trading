"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Course = {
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

export function AcademyTraineeClient({
  userId,
  courses,
  topics,
  contentItems,
  initialProgress,
}: Props) {
  const [tab, setTab] = useState<Tab>("all");
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [progressRows, setProgressRows] = useState(initialProgress);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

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
    for (const item of contentItems) {
      map.set(item.topic_id, [...(map.get(item.topic_id) || []), item]);
    }
    return map;
  }, [contentItems]);

  const liveItems = contentItems.filter(
    (item) => item.content_type === "live_zoom" || item.content_type === "live_youtube"
  );

  const filteredTopics = topics.filter((topic) => {
    if (tab === "all") return true;
    if (tab === "courses") return Boolean(topic.course_id);
    if (tab === "quick") return topic.category === "quick_lesson";
    if (tab === "recordings") return topic.category === "recording";
    if (tab === "bags") return topic.category === "training_bag";
    return topic.category === "visual_summary";
  });

  const selectedTopic = selectedTopicId
    ? topics.find((topic) => topic.id === selectedTopicId) || null
    : null;

  const selectedItems = selectedTopic
    ? itemsByTopic.get(selectedTopic.id) || []
    : [];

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
    await saveProgress(item, "opened");

    const target = item.external_url || item.signed_url;
    if (target) {
      window.open(target, "_blank", "noopener,noreferrer");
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
        .live-grid,.course-grid,.topic-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-top:12px}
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
        .tabs{display:flex;gap:8px;flex-wrap:wrap;margin:18px 0}
        .tab,.gold-btn,.complete-btn,.close-btn{min-height:42px;border-radius:10px;font-weight:900;cursor:pointer;transition:.15s}
        .tab{padding:8px 13px;border:1px solid #383b42;background:#121419;color:#ddd}
        .tab:hover,.tab.active{border-color:#f4d35e;color:#171208;background:linear-gradient(135deg,#b88a12,#f4d35e)}
        .gold-btn{width:100%;margin-top:12px;border:1px solid rgba(244,211,94,.36);background:#211c10;color:#f4d35e}
        .live-btn{display:inline-flex;margin-top:10px;min-height:42px;align-items:center;padding:8px 14px;border-radius:10px;border:1px solid #ff7777;background:#ad3038;color:#fff;font-weight:900;cursor:pointer}
        .progress{height:8px;background:#24272d;border-radius:999px;overflow:hidden;margin-top:7px}
        .progress span{display:block;height:100%;background:linear-gradient(90deg,#b88a12,#f4d35e)}
        .topic-panel{margin-top:18px;border:1px solid rgba(244,211,94,.3);border-radius:15px;background:#0f1115}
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
        @media(max-width:720px){.academy-page{padding:12px}.lesson{flex-direction:column;align-items:stretch}.lesson-actions{display:grid}.lesson-actions button{width:100%}}
      `}</style>

      <div className="academy-head">
        <div>
          <h1>🎓 الأكاديمية</h1>
          <p>دروس قصيرة، تسجيلات، حقائب وملخصات تعليمية في مكان واحد.</p>
        </div>
      </div>

      {liveItems.length > 0 && (
        <div className="live-box">
          <h2>🔴 بث مباشر الآن</h2>
          <div className="live-grid">
            {liveItems.map((item) => {
              const topic = topics.find((x) => x.id === item.topic_id);
              return (
                <div className="card" key={item.id}>
                  <div className="body">
                    <h3>{topic?.title || item.title || "جلسة مباشرة"}</h3>
                    <p>{item.description || topic?.description || "جلسة مباشرة متاحة الآن."}</p>
                    <button className="live-btn" onClick={() => openItem(item)}>
                      🔴 الدخول الآن
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {courses.length > 0 && (
        <div className="course-grid">
          {courses.map((course) => (
            <article className="card" key={course.id}>
              {course.cover_url ? (
                <img src={course.cover_url} alt={course.title} className="cover" />
              ) : (
                <div className="placeholder">🎓</div>
              )}
              <div className="body">
                <h3>{course.title}</h3>
                <p>{course.description || "دورة تدريبية داخل الأكاديمية."}</p>
                <div className="chips">
                  <span className="chip">
                    {course.course_type === "level" ? "مستوى" : course.course_type === "path" ? "مسار" : "دورة"}
                  </span>
                  <span className={`chip ${course.has_access ? "green" : "locked"}`}>
                    {course.has_access ? "🔓 متاحة" : "🔒 مقفلة"}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="tabs">
        {[
          ["all","الكل"],
          ["courses","الدورات"],
          ["quick","الشروحات السريعة"],
          ["recordings","التسجيلات"],
          ["bags","الحقائب"],
          ["visuals","الملخصات"],
        ].map(([key,label]) => (
          <button
            key={key}
            className={`tab ${tab === key ? "active" : ""}`}
            onClick={() => setTab(key as Tab)}
          >
            {label}
          </button>
        ))}
      </div>

      {filteredTopics.length === 0 ? (
        <div className="empty">لا يوجد محتوى منشور في هذا القسم حاليًا.</div>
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
                  <button className="gold-btn" onClick={() => setSelectedTopicId(topic.id)}>
                    {items.length > 1 ? "مشاهدة الأجزاء" : "فتح المحتوى"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedTopic && (
        <div className="topic-panel">
          <div className="topic-panel-head">
            <h2>{selectedTopic.title}</h2>
            <button className="close-btn" onClick={() => setSelectedTopicId(null)}>✕</button>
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
                      <small>{item.description || actionLabel(item.content_type)}</small>
                    </div>
                    <div className="lesson-actions">
                      <button
                        className="lesson-open"
                        disabled={busyItemId === item.id}
                        onClick={() => openItem(item)}
                      >
                        {status === "completed" ? "فتح مرة أخرى" : actionLabel(item.content_type)}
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
    </section>
  );
}
