"use client";

import {
  ChangeEvent,
  FormEvent,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  readCourseOfferForm,
  type CourseOfferFields,
} from "@/lib/academy/course-offer";
import { AcademyCourseOfferFields } from "@/components/academy-course-offer-fields";
import { AcademyCourseOffer } from "@/components/academy-course-offer";
import {
  UpcomingCourseBadge,
  UpcomingCourseStyles,
  useScrollToUpcoming,
} from "@/components/upcoming-course-mark";
import { isStartingSoon, isUpcomingCourse, upcomingFirst } from "@/lib/academy/course-offer";
import { CourseCardToggle, CourseViewToggle } from "@/components/course-cards-view";
import { groupCourses } from "@/lib/academy/course-groups";

type Course = CourseOfferFields & {
  id: string;
  title: string;
  description: string | null;
  cover_image_url: string | null;
  cover_url?: string | null;
  course_type: string;
  access_type: string;
  status: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

type Section = {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  sort_order: number;
  status: string;
  created_at: string;
};

type Topic = {
  id: string;
  course_id: string | null;
  section_id: string | null;
  title: string;
  description: string | null;
  cover_image_url: string | null;
  category: string;
  difficulty: string | null;
  estimated_minutes: number | null;
  access_type: string;
  status: string;
  sort_order: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

type ContentItem = {
  id: string;
  topic_id: string;
  title: string;
  description: string | null;
  content_type: string;
  external_url: string | null;
  storage_path: string | null;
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
  live_image_url?: string | null;
  sort_order: number;
  status: string;
  created_at: string;
  updated_at: string;
};

type AcademyMember = {
  id: string;
  full_name: string | null;
  role: string | null;
  membership_status: string | null;
  subscription_status: string | null;
};

type CourseAccessRow = {
  id: string;
  user_id: string;
  course_id: string;
  is_active: boolean;
  granted_at: string | null;
  expires_at: string | null;
};

type Props = {
  userId: string;
  initialCourses: Course[];
  initialSections: Section[];
  initialTopics: Topic[];
  initialContentItems: ContentItem[];
  initialMembers: AcademyMember[];
  initialCourseAccess: CourseAccessRow[];
};

type Toast = {
  type: "success" | "error" | "info";
  message: string;
};

type FileSelection = {
  file: File | null;
  previewUrl: string | null;
};

const supabase = createClient();

function safeFileName(name: string) {
  const extensionMatch =
    name.toLowerCase().match(/\.[a-z0-9]{1,10}$/);

  const extension =
    extensionMatch?.[0] || "";

  return `academy-file-${Date.now()}-${randomPart()}${extension}`;
}

function randomPart() {
  return Math.random()
    .toString(36)
    .slice(2, 10);
}

function formatSize(size: number | null) {
  if (!size) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }
  return `${(
    size /
    (1024 * 1024)
  ).toFixed(1)} MB`;
}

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

function contentTypeLabel(value: string) {
  const map: Record<string, string> = {
    video: "فيديو",
    youtube: "YouTube",
    zoom_recording: "تسجيل Zoom",
    pdf: "PDF",
    image: "صورة",
    link: "رابط",
    qa: "أسئلة وأجوبة",
    live_zoom: "Zoom مباشر",
    live_youtube: "YouTube Live",
    file: "ملف",
  };
  return map[value] || value;
}

function statusLabel(value: string) {
  if (value === "published") return "منشور";
  if (value === "hidden") return "مخفي";
  return "مسودة";
}

function liveKindLabel(value: string | null) {
  const map: Record<string, string> = {
    trade_review: "مراجعة صفقات",
    educational: "لقاء تعليمي",
    course: "دورة",
    workshop: "ورشة",
    qa: "أسئلة وأجوبة",
    other: "لقاء آخر",
  };

  return map[value || ""] || "لقاء مباشر";
}

function liveStateLabel(value: string | null) {
  if (value === "live") return "مباشر الآن";
  if (value === "ended") return "منتهي";
  return "قادم";
}

function formatLiveDate(value: string | null) {
  if (!value) return "بدون موعد محدد";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "موعد غير صالح";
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

function toIsoFromLocalInput(value: string) {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString();
}

function toLocalDateTimeInput(
  value: string | null
) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const localDate = new Date(
    date.getTime() -
      date.getTimezoneOffset() * 60 * 1000
  );

  return localDate
    .toISOString()
    .slice(0, 16);
}

function FilePicker({
  label,
  accept,
  selection,
  onChange,
  hint,
}: {
  label: string;
  accept: string;
  selection: FileSelection;
  onChange: (selection: FileSelection) => void;
  hint: string;
}) {
  function handleChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file =
      event.target.files?.[0] || null;

    if (!file) {
      onChange({
        file: null,
        previewUrl: null,
      });
      return;
    }

    if (selection.previewUrl) {
      URL.revokeObjectURL(
        selection.previewUrl
      );
    }

    const previewUrl =
      file.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : null;

    onChange({
      file,
      previewUrl,
    });
  }

  function removeFile() {
    if (selection.previewUrl) {
      URL.revokeObjectURL(
        selection.previewUrl
      );
    }

    onChange({
      file: null,
      previewUrl: null,
    });
  }

  return (
    <div className="academy-upload-box">
      <div className="academy-upload-head">
        <strong>{label}</strong>
        {selection.file ? (
          <button
            type="button"
            className="academy-remove-file"
            onClick={removeFile}
            title="إزالة الملف"
          >
            ✕
          </button>
        ) : null}
      </div>

      {selection.previewUrl ? (
        <div className="academy-image-preview">
          <img
            src={selection.previewUrl}
            alt="معاينة الصورة"
          />
          <button
            type="button"
            className="academy-preview-x"
            onClick={removeFile}
            aria-label="حذف الصورة"
            title="حذف الصورة"
          >
            ✕
          </button>
        </div>
      ) : null}

      {selection.file &&
      !selection.previewUrl ? (
        <div className="academy-file-chip">
          <span>📄</span>
          <div>
            <strong>
              {selection.file.name}
            </strong>
            <small>
              {formatSize(
                selection.file.size
              )}
            </small>
          </div>
        </div>
      ) : null}

      <label className="academy-file-button">
        <input
          key={
            selection.file
              ? selection.file.name
              : "empty"
          }
          type="file"
          accept={accept}
          onChange={handleChange}
        />
        <span>
          {selection.file
            ? "استبدال الملف"
            : "اختيار ملف"}
        </span>
      </label>

      <p className="academy-upload-hint">
        {hint}
      </p>
    </div>
  );
}

export function AcademyAdminManager({
  userId,
  initialCourses,
  initialSections,
  initialTopics,
  initialContentItems,
  initialMembers,
  initialCourseAccess,
}: Props) {
  const router = useRouter();

  const [tab, setTab] = useState<
    | "overview"
    | "live"
    | "course"
    | "content"
    | "part"
    | "access"
    | "course_materials"
  >("overview");

  useScrollToUpcoming(
    initialCourses.some((course) => isUpcomingCourse(course))
  );

  const [toast, setToast] =
    useState<Toast | null>(null);

  const [isSaving, setIsSaving] =
    useState(false);

  const [uploadStatus, setUploadStatus] =
    useState("");

  const [courseAccessRows, setCourseAccessRows] =
    useState<CourseAccessRow[]>(
      initialCourseAccess
    );

  const [accessSearch, setAccessSearch] =
    useState("");

  const [accessBusyKey, setAccessBusyKey] =
    useState<string | null>(null);

  const [editingCourseId, setEditingCourseId] =
    useState<string | null>(null);

  const [editingTopicId, setEditingTopicId] =
    useState<string | null>(null);

  const [
    editingLiveItemId,
    setEditingLiveItemId,
  ] = useState<string | null>(null);

  const [
    managingTopicItemsId,
    setManagingTopicItemsId,
  ] = useState<string | null>(null);

  const [
    editingContentItemId,
    setEditingContentItemId,
  ] = useState<string | null>(null);

  const [editCourseCover, setEditCourseCover] =
    useState<FileSelection>({
      file: null,
      previewUrl: null,
    });

  const [editTopicCover, setEditTopicCover] =
    useState<FileSelection>({
      file: null,
      previewUrl: null,
    });

  const [editPrimaryFile, setEditPrimaryFile] =
    useState<FileSelection>({
      file: null,
      previewUrl: null,
    });

  const [editLiveImage, setEditLiveImage] =
    useState<FileSelection>({
      file: null,
      previewUrl: null,
    });

  const [
    editContentItemFile,
    setEditContentItemFile,
  ] = useState<FileSelection>({
    file: null,
    previewUrl: null,
  });

  const [courseCover, setCourseCover] =
    useState<FileSelection>({
      file: null,
      previewUrl: null,
    });

  const [topicCover, setTopicCover] =
    useState<FileSelection>({
      file: null,
      previewUrl: null,
    });

  const [mainFile, setMainFile] =
    useState<FileSelection>({
      file: null,
      previewUrl: null,
    });

  const [partFile, setPartFile] =
    useState<FileSelection>({
      file: null,
      previewUrl: null,
    });

  const [liveImage, setLiveImage] =
    useState<FileSelection>({
      file: null,
      previewUrl: null,
    });

  const [
    courseLectureImage,
    setCourseLectureImage,
  ] = useState<FileSelection>({
    file: null,
    previewUrl: null,
  });

  const [
    courseBagFile,
    setCourseBagFile,
  ] = useState<FileSelection>({
    file: null,
    previewUrl: null,
  });

  const [
    selectedCourseMaterialsId,
    setSelectedCourseMaterialsId,
  ] = useState("");

  const [contentType, setContentType] =
    useState("youtube");

  const [partContentType, setPartContentType] =
    useState("video");

  const [repeatLiveItemId, setRepeatLiveItemId] =
    useState<string | null>(null);

  const [repeatScheduledAt, setRepeatScheduledAt] =
    useState("");

  const courseMap = useMemo(() => {
    return new Map(
      initialCourses.map((course) => [
        course.id,
        course,
      ])
    );
  }, [initialCourses]);

  const topicMap = useMemo(() => {
    return new Map(
      initialTopics.map((topic) => [
        topic.id,
        topic,
      ])
    );
  }, [initialTopics]);

  const contentCountByTopic =
    useMemo(() => {
      const map = new Map<
        string,
        number
      >();

      for (const item of initialContentItems) {
        map.set(
          item.topic_id,
          (map.get(item.topic_id) || 0) + 1
        );
      }

      return map;
    }, [initialContentItems]);

  function itemsForTopic(
    topicId: string
  ) {
    return initialContentItems
      .filter(
        (item) => item.topic_id === topicId
      )
      .sort(
        (a, b) =>
          (a.sort_order || 0) -
          (b.sort_order || 0)
      );
  }

  function primaryItemForTopic(
    topicId: string
  ) {
    return itemsForTopic(topicId)[0] || null;
  }

  const publishedTopics =
    initialTopics.filter(
      (topic) =>
        topic.status === "published"
    ).length;

  const liveItemsAll =
    initialContentItems.filter(
      (item) =>
        item.content_type === "live_zoom" ||
        item.content_type === "live_youtube"
    );

  const liveItemsCurrent =
    liveItemsAll.filter(
      (item) =>
        item.live_state === "live" &&
        item.status === "published"
    );

  const upcomingLiveItems =
    liveItemsAll.filter(
      (item) =>
        (item.live_state === "scheduled" ||
          !item.live_state) &&
        item.status !== "hidden"
    );

  const endedLiveItems =
    liveItemsAll.filter(
      (item) =>
        item.live_state === "ended"
    );

  const liveItems = liveItemsAll.length;

  const selectedCourseMaterials =
    selectedCourseMaterialsId
      ? courseMap.get(
          selectedCourseMaterialsId
        ) || null
      : null;

  const selectedCourseLectures =
    selectedCourseMaterialsId
      ? initialTopics
          .filter(
            (topic) =>
              topic.course_id ===
                selectedCourseMaterialsId &&
              topic.category ===
                "course_lesson"
          )
          .sort(
            (a, b) =>
              (a.sort_order || 0) -
              (b.sort_order || 0)
          )
      : [];

  const selectedCourseBags =
    selectedCourseMaterialsId
      ? initialTopics
          .filter(
            (topic) =>
              topic.course_id ===
                selectedCourseMaterialsId &&
              topic.category ===
                "training_bag"
          )
          .sort(
            (a, b) =>
              (a.sort_order || 0) -
              (b.sort_order || 0)
          )
      : [];

  function notify(
    type: Toast["type"],
    message: string
  ) {
    setToast({ type, message });

    window.setTimeout(() => {
      setToast(null);
    }, 3500);
  }

  async function uploadFile(
    file: File,
    folder: string
  ) {
    setUploadStatus(
      `جاري رفع ${file.name}...`
    );

    const path = `${folder}/${userId}/${safeFileName(
      file.name
    )}`;

    const { error } =
      await supabase.storage
        .from("academy-files")
        .upload(path, file, {
          cacheControl: "3600",
          upsert: false,
          contentType:
            file.type ||
            "application/octet-stream",
        });

    if (error) {
      throw new Error(
        "فشل رفع الملف: " +
          error.message
      );
    }

    setUploadStatus(
      `✅ تم رفع ${file.name} بنجاح`
    );

    return path;
  }

  function academyStoragePath(
    value: string | null | undefined
  ) {
    const path = (value || "").trim();

    // الصور الجاهزة في الموقع (/academy-covers/...) ليست في التخزين.
    if (
      !path ||
      /^https?:\/\//i.test(path) ||
      path.startsWith("/")
    ) {
      return null;
    }

    return path;
  }

  async function cleanupAcademyFiles(
    values: Array<string | null | undefined>
  ) {
    const paths = Array.from(
      new Set(
        values
          .map(academyStoragePath)
          .filter(
            (path): path is string =>
              Boolean(path)
          )
      )
    );

    if (paths.length === 0) return;

    const { error } = await supabase.storage
      .from("academy-files")
      .remove(paths);

    if (error) {
      console.warn(
        "تعذر تنظيف بعض ملفات الأكاديمية:",
        error.message
      );
    }
  }

  async function updateCourseStatus(
    courseId: string,
    status: "draft" | "published"
  ) {
    if (isSaving) return;

    setIsSaving(true);

    try {
      const { error } = await supabase
        .from("academy_courses")
        .update({ status })
        .eq("id", courseId);

      if (error) {
        throw new Error(error.message);
      }

      notify(
        "success",
        status === "published"
          ? "🚀 تم نشر الدورة."
          : "📝 تم تحويل الدورة إلى مسودة."
      );

      router.refresh();
    } catch (error) {
      notify(
        "error",
        error instanceof Error
          ? `تعذر تحديث حالة الدورة: ${error.message}`
          : "تعذر تحديث حالة الدورة."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteCourse(courseId: string) {
    if (isSaving) return;

    const course = courseMap.get(courseId);

    const confirmed = window.confirm(
      `حذف الدورة "${
        course?.title || "هذه الدورة"
      }" نهائيًا؟\n\nسيتم حذف المحاضرات والحقائب والمحتوى والصلاحيات المرتبطة بها أيضًا.`
    );

    if (!confirmed) return;

    setIsSaving(true);

    try {
      const courseTopics =
        initialTopics.filter(
          (topic) =>
            topic.course_id === courseId
        );

      const topicIds = courseTopics.map(
        (topic) => topic.id
      );

      const courseItems =
        initialContentItems.filter((item) =>
          topicIds.includes(item.topic_id)
        );

      if (topicIds.length > 0) {
        const { error: itemsError } =
          await supabase
            .from("academy_content_items")
            .delete()
            .in("topic_id", topicIds);

        if (itemsError) {
          throw new Error(
            `تعذر حذف محتوى الدورة: ${itemsError.message}`
          );
        }
      }

      const { error: accessError } =
        await supabase
          .from("academy_course_access")
          .delete()
          .eq("course_id", courseId);

      if (accessError) {
        throw new Error(
          `تعذر حذف صلاحيات الدورة: ${accessError.message}`
        );
      }

      const { error: topicsError } =
        await supabase
          .from("academy_topics")
          .delete()
          .eq("course_id", courseId);

      if (topicsError) {
        throw new Error(
          `تعذر حذف موضوعات الدورة: ${topicsError.message}`
        );
      }

      const { error: sectionsError } =
        await supabase
          .from("academy_sections")
          .delete()
          .eq("course_id", courseId);

      if (sectionsError) {
        throw new Error(
          `تعذر حذف أقسام الدورة: ${sectionsError.message}`
        );
      }

      const { error: courseError } =
        await supabase
          .from("academy_courses")
          .delete()
          .eq("id", courseId);

      if (courseError) {
        throw new Error(courseError.message);
      }

      await cleanupAcademyFiles([
        course?.cover_image_url,
        ...courseTopics.map(
          (topic) => topic.cover_image_url
        ),
        ...courseItems.flatMap((item) => [
          item.storage_path,
          item.thumbnail_url,
          item.live_image_path,
        ]),
      ]);

      setCourseAccessRows((current) =>
        current.filter(
          (row) => row.course_id !== courseId
        )
      );

      if (editingCourseId === courseId) {
        setEditingCourseId(null);
      }

      if (
        selectedCourseMaterialsId === courseId
      ) {
        setSelectedCourseMaterialsId("");
      }

      notify(
        "success",
        "🗑 تم حذف الدورة وكل ما يرتبط بها."
      );

      router.refresh();
    } catch (error) {
      notify(
        "error",
        error instanceof Error
          ? `تعذر حذف الدورة: ${error.message}`
          : "تعذر حذف الدورة."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function updateCourseDetails(
    event: FormEvent<HTMLFormElement>,
    course: Course
  ) {
    event.preventDefault();

    if (isSaving) return;

    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    const title = String(
      form.get("edit_course_title") || ""
    ).trim();

    if (!title) {
      notify(
        "error",
        "يُرجى كتابة اسم الدورة."
      );
      return;
    }

    setIsSaving(true);
    setUploadStatus("");

    let newCoverPath:
      | string
      | null = null;

    try {
      if (editCourseCover.file) {
        newCoverPath = await uploadFile(
          editCourseCover.file,
          "course-covers"
        );
      }

      const payload: Record<
        string,
        unknown
      > = {
        ...readCourseOfferForm(
          form,
          "edit_"
        ),
        title,
        description:
          String(
            form.get(
              "edit_course_description"
            ) || ""
          ).trim() || null,
        course_type: String(
          form.get(
            "edit_course_type"
          ) || course.course_type
        ),
        access_type: String(
          form.get(
            "edit_course_access_type"
          ) || course.access_type
        ),
        status: String(
          form.get(
            "edit_course_status"
          ) || course.status
        ),
        sort_order:
          Number(
            form.get(
              "edit_course_sort_order"
            ) || 0
          ) || 0,
      };

      if (newCoverPath) {
        payload.cover_image_url =
          newCoverPath;
      }

      const { error } = await supabase
        .from("academy_courses")
        .update(payload)
        .eq("id", course.id);

      if (error) {
        throw new Error(error.message);
      }

      notify(
        "success",
        "✅ تم تعديل الدورة بنجاح."
      );

      setEditingCourseId(null);
      setEditCourseCover({
        file: null,
        previewUrl: null,
      });

      router.refresh();
    } catch (error) {
      if (newCoverPath) {
        await supabase.storage
          .from("academy-files")
          .remove([newCoverPath]);
      }

      notify(
        "error",
        error instanceof Error
          ? `تعذر تعديل الدورة: ${error.message}`
          : "تعذر تعديل الدورة."
      );
    } finally {
      setIsSaving(false);

      window.setTimeout(() => {
        setUploadStatus("");
      }, 2500);
    }
  }

  async function updateTopicDetails(
    event: FormEvent<HTMLFormElement>,
    topic: Topic
  ) {
    event.preventDefault();

    if (isSaving) return;

    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    const title = String(
      form.get("edit_topic_title") || ""
    ).trim();

    if (!title) {
      notify(
        "error",
        "يُرجى كتابة عنوان المحتوى."
      );
      return;
    }

    const primaryItem =
      primaryItemForTopic(topic.id);

    setIsSaving(true);
    setUploadStatus("");

    let newCoverPath:
      | string
      | null = null;

    let newPrimaryFilePath:
      | string
      | null = null;

    try {
      if (editTopicCover.file) {
        newCoverPath = await uploadFile(
          editTopicCover.file,
          "topic-covers"
        );
      }

      if (editPrimaryFile.file) {
        newPrimaryFilePath =
          await uploadFile(
            editPrimaryFile.file,
            "content"
          );
      }

      const topicPayload: Record<
        string,
        string | number | null
      > = {
        title,
        description:
          String(
            form.get(
              "edit_topic_description"
            ) || ""
          ).trim() || null,
        course_id:
          String(
            form.get(
              "edit_topic_course_id"
            ) || ""
          ) || null,
        category: String(
          form.get(
            "edit_topic_category"
          ) || topic.category
        ),
        access_type: String(
          form.get(
            "edit_topic_access_type"
          ) || topic.access_type
        ),
        status: String(
          form.get(
            "edit_topic_status"
          ) || topic.status
        ),
        sort_order:
          Number(
            form.get(
              "edit_topic_sort_order"
            ) || 0
          ) || 0,
        published_at:
          String(
            form.get(
              "edit_topic_status"
            ) || topic.status
          ) === "published"
            ? new Date().toISOString()
            : null,
      };

      if (newCoverPath) {
        topicPayload.cover_image_url =
          newCoverPath;
      }

      const { error: topicError } =
        await supabase
          .from("academy_topics")
          .update(topicPayload)
          .eq("id", topic.id);

      if (topicError) {
        throw new Error(
          topicError.message
        );
      }

      if (primaryItem) {
        const itemPayload: Record<
          string,
          string | number | null
        > = {
          title:
            String(
              form.get(
                "edit_item_title"
              ) || ""
            ).trim() || title,
          description:
            String(
              form.get(
                "edit_item_description"
              ) || ""
            ).trim() || null,
          external_url:
            String(
              form.get(
                "edit_external_url"
              ) || ""
            ).trim() || null,
          content_type: String(
            form.get(
              "edit_content_type"
            ) ||
              primaryItem.content_type
          ),
          duration_minutes:
            Number(
              form.get(
                "edit_duration_minutes"
              ) || 0
            ) || null,
          status:
            String(
              form.get(
                "edit_topic_status"
              ) || topic.status
            ) === "published"
              ? "published"
              : "draft",
        };

        if (
          newPrimaryFilePath &&
          editPrimaryFile.file
        ) {
          itemPayload.storage_path =
            newPrimaryFilePath;
          itemPayload.file_name =
            editPrimaryFile.file.name;
          itemPayload.mime_type =
            editPrimaryFile.file.type ||
            null;
          itemPayload.file_size =
            editPrimaryFile.file.size;
        }

        const { error: itemError } =
          await supabase
            .from(
              "academy_content_items"
            )
            .update(itemPayload)
            .eq("id", primaryItem.id);

        if (itemError) {
          throw new Error(
            itemError.message
          );
        }
      }

      notify(
        "success",
        "✅ تم تعديل المحتوى بنجاح."
      );

      setEditingTopicId(null);
      setEditTopicCover({
        file: null,
        previewUrl: null,
      });
      setEditPrimaryFile({
        file: null,
        previewUrl: null,
      });

      router.refresh();
    } catch (error) {
      if (newCoverPath) {
        await supabase.storage
          .from("academy-files")
          .remove([newCoverPath]);
      }

      if (newPrimaryFilePath) {
        await supabase.storage
          .from("academy-files")
          .remove([
            newPrimaryFilePath,
          ]);
      }

      notify(
        "error",
        error instanceof Error
          ? `تعذر تعديل المحتوى: ${error.message}`
          : "تعذر تعديل المحتوى."
      );
    } finally {
      setIsSaving(false);

      window.setTimeout(() => {
        setUploadStatus("");
      }, 2500);
    }
  }

  function openTopicEditor(
    topicId: string
  ) {
    setEditingTopicId(topicId);
    setEditingCourseId(null);
    setEditingLiveItemId(null);
    setEditingContentItemId(null);
    setEditTopicCover({
      file: null,
      previewUrl: null,
    });
    setEditPrimaryFile({
      file: null,
      previewUrl: null,
    });
    setTab("overview");

    window.requestAnimationFrame(() => {
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    });
  }

  async function createCourse(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (isSaving) return;

    const formElement = event.currentTarget;
    const form =
      new FormData(formElement);

    const title = String(
      form.get("title") || ""
    ).trim();

    if (!title) {
      notify(
        "error",
        "يُرجى كتابة اسم الدورة أو المستوى."
      );
      return;
    }

    setIsSaving(true);
    setUploadStatus("");

    let coverPath: string | null = null;

    try {
      if (courseCover.file) {
        coverPath = await uploadFile(
          courseCover.file,
          "course-covers"
        );
      }

      const { error } = await supabase
        .from("academy_courses")
        .insert({
          ...readCourseOfferForm(
            form,
            ""
          ),
          title,
          description:
            String(
              form.get("description") || ""
            ).trim() || null,
          cover_image_url: coverPath,
          course_type: String(
            form.get("course_type") ||
              "course"
          ),
          access_type: String(
            form.get("access_type") ||
              "locked"
          ),
          status: String(
            form.get("status") || "draft"
          ),
          sort_order:
            Number(
              form.get("sort_order") || 0
            ) || 0,
        });

      if (error) {
        throw new Error(error.message);
      }

      notify(
        "success",
        "✅ تم حفظ الدورة بنجاح."
      );

      formElement.reset();
      setCourseCover({
        file: null,
        previewUrl: null,
      });

      router.refresh();
      setTab("overview");
    } catch (error) {
      notify(
        "error",
        error instanceof Error
          ? `تعذر حفظ الدورة: ${error.message}`
          : "تعذر حفظ الدورة."
      );
    } finally {
      setIsSaving(false);
      window.setTimeout(() => {
        setUploadStatus("");
      }, 2500);
    }
  }

  async function createTopic(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (isSaving) return;

    const formElement = event.currentTarget;
    const form =
      new FormData(formElement);

    const title = String(
      form.get("title") || ""
    ).trim();

    if (!title) {
      notify(
        "error",
        "يُرجى كتابة عنوان المحتوى."
      );
      return;
    }

    setIsSaving(true);
    setUploadStatus("");

    let coverPath: string | null = null;
    let filePath: string | null = null;
    let createdTopicId: string | null =
      null;

    try {
      if (topicCover.file) {
        coverPath = await uploadFile(
          topicCover.file,
          "topic-covers"
        );
      }

      if (mainFile.file) {
        filePath = await uploadFile(
          mainFile.file,
          "content"
        );
      }

      const status = String(
        form.get("status") || "draft"
      );

      const { data: topic, error: topicError } =
        await supabase
          .from("academy_topics")
          .insert({
            course_id:
              String(
                form.get("course_id") || ""
              ) || null,
            section_id:
              String(
                form.get("section_id") || ""
              ) || null,
            title,
            description:
              String(
                form.get("description") ||
                  ""
              ).trim() || null,
            cover_image_url: coverPath,
            category: String(
              form.get("category") ||
                "quick_lesson"
            ),
            difficulty: String(
              form.get("difficulty") ||
                "beginner"
            ),
            estimated_minutes:
              Number(
                form.get(
                  "estimated_minutes"
                ) || 0
              ) || null,
            access_type: String(
              form.get("access_type") ||
                "open"
            ),
            status,
            sort_order:
              Number(
                form.get("sort_order") || 0
              ) || 0,
            published_at:
              status === "published"
                ? new Date().toISOString()
                : null,
          })
          .select("id")
          .single();

      if (topicError || !topic) {
        throw new Error(
          topicError?.message ||
            "تعذر إنشاء الموضوع."
        );
      }

      createdTopicId = topic.id;

      const itemTitle =
        String(
          form.get("item_title") || ""
        ).trim() || title;

      const shouldCreateItem =
        Boolean(filePath) ||
        Boolean(
          String(
            form.get("external_url") ||
              ""
          ).trim()
        ) ||
        contentType === "qa" ||
        contentType === "live_zoom" ||
        contentType ===
          "live_youtube";

      if (shouldCreateItem) {
        const { error: itemError } =
          await supabase
            .from(
              "academy_content_items"
            )
            .insert({
              topic_id: topic.id,
              title: itemTitle,
              description:
                String(
                  form.get(
                    "item_description"
                  ) || ""
                ).trim() || null,
              content_type: contentType,
              external_url:
                String(
                  form.get(
                    "external_url"
                  ) || ""
                ).trim() || null,
              storage_path: filePath,
              file_name:
                mainFile.file?.name ||
                null,
              mime_type:
                mainFile.file?.type ||
                null,
              file_size:
                mainFile.file?.size ||
                null,
              duration_minutes:
                Number(
                  form.get(
                    "duration_minutes"
                  ) || 0
                ) || null,
              scheduled_at:
                String(
                  form.get(
                    "scheduled_at"
                  ) || ""
                ) || null,
              meeting_code:
                String(
                  form.get(
                    "meeting_code"
                  ) || ""
                ).trim() || null,
              status:
                status === "published"
                  ? "published"
                  : "draft",
              sort_order: 0,
            });

        if (itemError) {
          throw new Error(
            itemError.message
          );
        }
      }

      notify(
        "success",
        status === "published"
          ? "🚀 تم نشر المحتوى بنجاح."
          : "✅ تم حفظ المحتوى كمسودة."
      );

      formElement.reset();

      setTopicCover({
        file: null,
        previewUrl: null,
      });

      setMainFile({
        file: null,
        previewUrl: null,
      });

      setContentType("youtube");

      router.refresh();
      setTab("overview");
    } catch (error) {
      if (createdTopicId) {
        await supabase
          .from("academy_topics")
          .delete()
          .eq("id", createdTopicId);
      }

      notify(
        "error",
        error instanceof Error
          ? error.message
          : "تعذر حفظ المحتوى."
      );
    } finally {
      setIsSaving(false);
      window.setTimeout(() => {
        setUploadStatus("");
      }, 2500);
    }
  }

  async function addPart(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (isSaving) return;

    const formElement = event.currentTarget;
    const form =
      new FormData(formElement);

    const topicId = String(
      form.get("topic_id") || ""
    );

    const title = String(
      form.get("title") || ""
    ).trim();

    if (!topicId || !title) {
      notify(
        "error",
        "يُرجى اختيار الموضوع وكتابة عنوان الجزء."
      );
      return;
    }

    setIsSaving(true);
    setUploadStatus("");

    try {
      let filePath: string | null = null;

      if (partFile.file) {
        filePath = await uploadFile(
          partFile.file,
          "content"
        );
      }

      const { error } = await supabase
        .from("academy_content_items")
        .insert({
          topic_id: topicId,
          title,
          description:
            String(
              form.get("description") || ""
            ).trim() || null,
          content_type:
            partContentType,
          external_url:
            String(
              form.get("external_url") || ""
            ).trim() || null,
          storage_path: filePath,
          file_name:
            partFile.file?.name || null,
          mime_type:
            partFile.file?.type || null,
          file_size:
            partFile.file?.size || null,
          duration_minutes:
            Number(
              form.get(
                "duration_minutes"
              ) || 0
            ) || null,
          scheduled_at:
            String(
              form.get("scheduled_at") || ""
            ) || null,
          meeting_code:
            String(
              form.get("meeting_code") || ""
            ).trim() || null,
          sort_order:
            Number(
              form.get("sort_order") || 0
            ) || 0,
          status: String(
            form.get("status") ||
              "published"
          ),
        });

      if (error) {
        throw new Error(error.message);
      }

      notify(
        "success",
        "✅ تمت إضافة الجزء/المرفق بنجاح."
      );

      formElement.reset();

      setPartFile({
        file: null,
        previewUrl: null,
      });

      setPartContentType("video");

      router.refresh();
      setTab("overview");
    } catch (error) {
      notify(
        "error",
        error instanceof Error
          ? error.message
          : "تعذر إضافة الجزء."
      );
    } finally {
      setIsSaving(false);
      window.setTimeout(() => {
        setUploadStatus("");
      }, 2500);
    }
  }

  async function createCourseLecture(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (isSaving) return;

    if (!selectedCourseMaterialsId) {
      notify(
        "error",
        "يُرجى اختيار الدورة أولًا."
      );
      return;
    }

    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    const title = String(
      form.get("lecture_title") || ""
    ).trim();

    const recordingUrl = String(
      form.get("recording_url") || ""
    ).trim();

    const summary = String(
      form.get("lecture_summary") || ""
    ).trim();

    const sortOrder =
      Number(
        form.get("lecture_sort_order") || 0
      ) || 0;

    const status = String(
      form.get("lecture_status") ||
        "published"
    );

    if (!title) {
      notify(
        "error",
        "يُرجى كتابة عنوان المحاضرة."
      );
      return;
    }

    if (!recordingUrl) {
      notify(
        "error",
        "يُرجى إضافة رابط تسجيل المحاضرة."
      );
      return;
    }

    try {
      new URL(recordingUrl);
    } catch {
      notify(
        "error",
        "رابط تسجيل المحاضرة غير صحيح."
      );
      return;
    }

    setIsSaving(true);
    setUploadStatus("");

    let lectureImagePath:
      | string
      | null = null;

    let createdTopicId:
      | string
      | null = null;

    try {
      if (courseLectureImage.file) {
        lectureImagePath =
          await uploadFile(
            courseLectureImage.file,
            "course-lectures"
          );
      }

      const {
        data: lectureTopic,
        error: lectureTopicError,
      } = await supabase
        .from("academy_topics")
        .insert({
          course_id:
            selectedCourseMaterialsId,
          section_id: null,
          title,
          description:
            summary || null,
          cover_image_url:
            lectureImagePath,
          category: "course_lesson",
          difficulty: "beginner",
          estimated_minutes:
            Number(
              form.get(
                "lecture_duration_minutes"
              ) || 0
            ) || null,
          access_type: "course",
          status,
          sort_order: sortOrder,
          published_at:
            status === "published"
              ? new Date().toISOString()
              : null,
        })
        .select("id")
        .single();

      if (
        lectureTopicError ||
        !lectureTopic
      ) {
        throw new Error(
          lectureTopicError?.message ||
            "تعذر إنشاء المحاضرة."
        );
      }

      createdTopicId =
        lectureTopic.id;

      const { error: itemError } =
        await supabase
          .from(
            "academy_content_items"
          )
          .insert({
            topic_id: lectureTopic.id,
            title,
            description:
              summary || null,
            content_type: "video",
            external_url:
              recordingUrl,
            storage_path: null,
            file_name: null,
            mime_type: null,
            file_size: null,
            thumbnail_url: null,
            duration_minutes:
              Number(
                form.get(
                  "lecture_duration_minutes"
                ) || 0
              ) || null,
            scheduled_at: null,
            meeting_code: null,
            sort_order: 0,
            status:
              status === "published"
                ? "published"
                : "draft",
          });

      if (itemError) {
        throw new Error(
          itemError.message
        );
      }

      notify(
        "success",
        "✅ تمت إضافة المحاضرة إلى الدورة."
      );

      formElement.reset();

      setCourseLectureImage({
        file: null,
        previewUrl: null,
      });

      router.refresh();
      setTab("course_materials");
    } catch (error) {
      if (createdTopicId) {
        await supabase
          .from("academy_topics")
          .delete()
          .eq("id", createdTopicId);
      }

      if (lectureImagePath) {
        await supabase.storage
          .from("academy-files")
          .remove([lectureImagePath]);
      }

      notify(
        "error",
        error instanceof Error
          ? `تعذر إضافة المحاضرة: ${error.message}`
          : "تعذر إضافة المحاضرة."
      );
    } finally {
      setIsSaving(false);

      window.setTimeout(() => {
        setUploadStatus("");
      }, 2500);
    }
  }

  async function addCourseTrainingBag(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (isSaving) return;

    if (!selectedCourseMaterialsId) {
      notify(
        "error",
        "يُرجى اختيار الدورة أولًا."
      );
      return;
    }

    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    const title =
      String(
        form.get("bag_title") || ""
      ).trim() ||
      "الحقيبة التدريبية";

    const description = String(
      form.get("bag_description") || ""
    ).trim();

    if (!courseBagFile.file) {
      notify(
        "error",
        "يُرجى اختيار ملف الحقيبة التدريبية."
      );
      return;
    }

    setIsSaving(true);
    setUploadStatus("");

    let bagPath: string | null = null;
    let createdTopicId:
      | string
      | null = null;

    try {
      bagPath = await uploadFile(
        courseBagFile.file,
        "course-bags"
      );

      const {
        data: bagTopic,
        error: bagTopicError,
      } = await supabase
        .from("academy_topics")
        .insert({
          course_id:
            selectedCourseMaterialsId,
          section_id: null,
          title,
          description:
            description || null,
          cover_image_url: null,
          category:
            "training_bag",
          difficulty: "beginner",
          estimated_minutes: null,
          access_type: "course",
          status: "published",
          sort_order:
            Number(
              form.get(
                "bag_sort_order"
              ) || 0
            ) || 0,
          published_at:
            new Date().toISOString(),
        })
        .select("id")
        .single();

      if (
        bagTopicError ||
        !bagTopic
      ) {
        throw new Error(
          bagTopicError?.message ||
            "تعذر إنشاء الحقيبة."
        );
      }

      createdTopicId = bagTopic.id;

      const file = courseBagFile.file;
      const isPdf =
        file.type ===
          "application/pdf" ||
        file.name
          .toLowerCase()
          .endsWith(".pdf");

      const { error: itemError } =
        await supabase
          .from(
            "academy_content_items"
          )
          .insert({
            topic_id: bagTopic.id,
            title,
            description:
              description || null,
            content_type:
              isPdf ? "pdf" : "file",
            external_url: null,
            storage_path: bagPath,
            file_name: file.name,
            mime_type:
              file.type || null,
            file_size: file.size,
            thumbnail_url: null,
            duration_minutes: null,
            scheduled_at: null,
            meeting_code: null,
            sort_order: 0,
            status,
          });

      if (itemError) {
        throw new Error(
          itemError.message
        );
      }

      notify(
        "success",
        "📚 تمت إضافة الحقيبة التدريبية إلى الدورة."
      );

      formElement.reset();

      setCourseBagFile({
        file: null,
        previewUrl: null,
      });

      router.refresh();
      setTab("course_materials");
    } catch (error) {
      if (createdTopicId) {
        await supabase
          .from("academy_topics")
          .delete()
          .eq("id", createdTopicId);
      }

      if (bagPath) {
        await supabase.storage
          .from("academy-files")
          .remove([bagPath]);
      }

      notify(
        "error",
        error instanceof Error
          ? `تعذر إضافة الحقيبة: ${error.message}`
          : "تعذر إضافة الحقيبة."
      );
    } finally {
      setIsSaving(false);

      window.setTimeout(() => {
        setUploadStatus("");
      }, 2500);
    }
  }

  async function createQuickLive(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (isSaving) return;

    const formElement = event.currentTarget;
    const form =
      new FormData(formElement);

    const externalUrl = String(
      form.get("external_url") || ""
    ).trim();

    const customTitle = String(
      form.get("title") || ""
    ).trim();

    const liveKind = String(
      form.get("live_kind") || "other"
    ).trim();

    const scheduledValue = String(
      form.get("scheduled_at") || ""
    );

    const status =
      String(form.get("status") || "draft") ===
      "published"
        ? "published"
        : "draft";

    if (!externalUrl) {
      notify(
        "error",
        "يُرجى لصق رابط Zoom أو رابط البث أولًا."
      );
      return;
    }

    if (!scheduledValue) {
      notify(
        "error",
        "يُرجى تحديد تاريخ ووقت اللقاء."
      );
      return;
    }

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(externalUrl);
    } catch {
      notify(
        "error",
        "الرابط غير صحيح. يُرجى لصق رابط Zoom أو YouTube كاملًا."
      );
      return;
    }

    const scheduledAt =
      toIsoFromLocalInput(
        scheduledValue
      );

    if (!scheduledAt) {
      notify(
        "error",
        "موعد اللقاء غير صالح."
      );
      return;
    }

    const isYouTube =
      parsedUrl.hostname.includes("youtube.com") ||
      parsedUrl.hostname.includes("youtu.be");

    const itemType = isYouTube
      ? "live_youtube"
      : "live_zoom";

    const autoTitle =
      liveKind === "trade_review"
        ? "مراجعة صفقات"
        : isYouTube
          ? "لقاء YouTube مباشر"
          : "لقاء Zoom مباشر";

    const title =
      customTitle || autoTitle;

    setIsSaving(true);
    setUploadStatus("");

    let createdTopicId: string | null =
      null;

    let liveImagePath: string | null =
      null;

    try {
      if (liveImage.file) {
        liveImagePath = await uploadFile(
          liveImage.file,
          "live-images"
        );
      }

      const { data: topic, error: topicError } =
        await supabase
          .from("academy_topics")
          .insert({
            course_id: null,
            section_id: null,
            title,
            description:
              String(
                form.get("description") || ""
              ).trim() || null,
            cover_image_url: null,
            category: "live_session",
            difficulty: "beginner",
            estimated_minutes: null,
            access_type: "open",
            status,
            sort_order: 0,
            published_at:
              status === "published"
                ? new Date().toISOString()
                : null,
          })
          .select("id")
          .single();

      if (topicError || !topic) {
        throw new Error(
          topicError?.message ||
            "تعذر إنشاء اللقاء."
        );
      }

      createdTopicId = topic.id;

      const meetingCode = String(
        form.get("meeting_code") || ""
      ).trim();

      const { error: itemError } =
        await supabase
          .from("academy_content_items")
          .insert({
            topic_id: topic.id,
            title,
            description:
              String(
                form.get("description") || ""
              ).trim() || null,
            content_type: itemType,
            external_url: externalUrl,
            storage_path: null,
            file_name: null,
            mime_type: null,
            file_size: null,
            duration_minutes: null,
            scheduled_at: scheduledAt,
            meeting_code:
              meetingCode || null,
            live_kind: liveKind,
            live_state: "scheduled",
            live_started_at: null,
            live_ended_at: null,
            live_image_path:
              liveImagePath,
            sort_order: 0,
            status,
          });

      if (itemError) {
        throw new Error(
          itemError.message
        );
      }

      notify(
        "success",
        status === "published"
          ? "📅 تم حفظ ونشر اللقاء المجدول."
          : "📝 تم حفظ اللقاء كمسودة ولن يظهر للأعضاء حتى تنشريه."
      );

      formElement.reset();
      setLiveImage({
        file: null,
        previewUrl: null,
      });
      router.refresh();
      setTab("live");
    } catch (error) {
      if (liveImagePath) {
        await supabase.storage
          .from("academy-files")
          .remove([liveImagePath]);
      }

      if (createdTopicId) {
        await supabase
          .from("academy_topics")
          .delete()
          .eq("id", createdTopicId);
      }

      notify(
        "error",
        error instanceof Error
          ? `تعذر حفظ اللقاء: ${error.message}`
          : "تعذر حفظ اللقاء."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function updateLivePublishStatus(
    item: ContentItem,
    status: "draft" | "published"
  ) {
    if (isSaving) return;

    setIsSaving(true);

    try {
      const now = new Date().toISOString();

      const { error: itemError } =
        await supabase
          .from("academy_content_items")
          .update({
            status,
            ...(status === "draft" &&
            item.live_state === "live"
              ? {
                  live_state: "scheduled",
                  live_started_at: null,
                  live_ended_at: null,
                }
              : {}),
          })
          .eq("id", item.id);

      if (itemError) {
        throw new Error(itemError.message);
      }

      const { error: topicError } =
        await supabase
          .from("academy_topics")
          .update({
            status,
            published_at:
              status === "published"
                ? now
                : null,
          })
          .eq("id", item.topic_id);

      if (topicError) {
        throw new Error(topicError.message);
      }

      notify(
        "success",
        status === "published"
          ? "🚀 تم نشر اللقاء."
          : "📝 تم تحويل اللقاء إلى مسودة."
      );

      router.refresh();
    } catch (error) {
      notify(
        "error",
        error instanceof Error
          ? `تعذر تحديث حالة اللقاء: ${error.message}`
          : "تعذر تحديث حالة اللقاء."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function updateLiveDetails(
    event: FormEvent<HTMLFormElement>,
    item: ContentItem
  ) {
    event.preventDefault();

    if (isSaving) return;

    const form = new FormData(
      event.currentTarget
    );

    const title = String(
      form.get("edit_live_title") || ""
    ).trim();

    const externalUrl = String(
      form.get("edit_live_external_url") ||
        ""
    ).trim();

    const scheduledValue = String(
      form.get("edit_live_scheduled_at") ||
        ""
    );

    if (!title || !externalUrl) {
      notify(
        "error",
        "يُرجى كتابة عنوان اللقاء والرابط."
      );
      return;
    }

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(externalUrl);
    } catch {
      notify(
        "error",
        "رابط اللقاء غير صحيح."
      );
      return;
    }

    const scheduledAt =
      toIsoFromLocalInput(scheduledValue);

    if (!scheduledAt) {
      notify(
        "error",
        "يُرجى تحديد تاريخ ووقت صحيحين للقاء."
      );
      return;
    }

    const status =
      String(
        form.get("edit_live_status") ||
          item.status
      ) === "published"
        ? "published"
        : "draft";

    const liveKind = String(
      form.get("edit_live_kind") ||
        item.live_kind ||
        "other"
    );

    const description =
      String(
        form.get("edit_live_description") ||
          ""
      ).trim() || null;

    const meetingCode =
      String(
        form.get("edit_live_meeting_code") ||
          ""
      ).trim() || null;

    const isYouTube =
      parsedUrl.hostname.includes("youtube.com") ||
      parsedUrl.hostname.includes("youtu.be");

    let newLiveImagePath: string | null =
      null;

    setIsSaving(true);
    setUploadStatus("");

    try {
      if (editLiveImage.file) {
        newLiveImagePath = await uploadFile(
          editLiveImage.file,
          "live-images"
        );
      }

      const { error: itemError } =
        await supabase
          .from("academy_content_items")
          .update({
            title,
            description,
            content_type: isYouTube
              ? "live_youtube"
              : "live_zoom",
            external_url: externalUrl,
            scheduled_at: scheduledAt,
            meeting_code: meetingCode,
            live_kind: liveKind,
            status,
            ...(status === "draft" &&
            item.live_state === "live"
              ? {
                  live_state: "scheduled",
                  live_started_at: null,
                  live_ended_at: null,
                }
              : {}),
            ...(newLiveImagePath
              ? {
                  live_image_path:
                    newLiveImagePath,
                }
              : {}),
          })
          .eq("id", item.id);

      if (itemError) {
        throw new Error(itemError.message);
      }

      const { error: topicError } =
        await supabase
          .from("academy_topics")
          .update({
            title,
            description,
            status,
            published_at:
              status === "published"
                ? new Date().toISOString()
                : null,
          })
          .eq("id", item.topic_id);

      if (topicError) {
        throw new Error(topicError.message);
      }

      if (
        newLiveImagePath &&
        item.live_image_path &&
        item.live_image_path !==
          newLiveImagePath
      ) {
        await cleanupAcademyFiles([
          item.live_image_path,
        ]);
      }

      notify(
        "success",
        "✅ تم تعديل اللقاء بنجاح."
      );

      setEditingLiveItemId(null);
      setEditLiveImage({
        file: null,
        previewUrl: null,
      });
      router.refresh();
    } catch (error) {
      if (newLiveImagePath) {
        await cleanupAcademyFiles([
          newLiveImagePath,
        ]);
      }

      notify(
        "error",
        error instanceof Error
          ? `تعذر تعديل اللقاء: ${error.message}`
          : "تعذر تعديل اللقاء."
      );
    } finally {
      setIsSaving(false);
      window.setTimeout(() => {
        setUploadStatus("");
      }, 2500);
    }
  }

  async function activateLiveSession(
    itemId: string
  ) {
    if (isSaving) return;

    const confirmed = window.confirm(
      "تفعيل هذا اللقاء الآن؟ سيظهر للأعضاء على أنه «مباشر الآن»."
    );

    if (!confirmed) return;

    setIsSaving(true);

    try {
      const now =
        new Date().toISOString();

      const { error } = await supabase
        .from("academy_content_items")
        .update({
          live_state: "live",
          live_started_at: now,
          live_ended_at: null,
          status: "published",
        })
        .eq("id", itemId);

      if (error) {
        throw new Error(error.message);
      }

      const liveItem =
        initialContentItems.find(
          (item) => item.id === itemId
        );

      if (liveItem) {
        const { error: topicError } =
          await supabase
            .from("academy_topics")
            .update({
              status: "published",
              published_at: now,
            })
            .eq("id", liveItem.topic_id);

        if (topicError) {
          throw new Error(
            topicError.message
          );
        }
      }

      notify(
        "success",
        "🔴 تم تفعيل اللقاء — مباشر الآن."
      );

      router.refresh();
    } catch (error) {
      notify(
        "error",
        error instanceof Error
          ? `تعذر تفعيل اللقاء: ${error.message}`
          : "تعذر تفعيل اللقاء."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function endLiveSession(
    itemId: string
  ) {
    const confirmed = window.confirm(
      "تأكيد إنهاء هذا اللقاء؟ سيختفي تنبيه «مباشر الآن» فورًا."
    );

    if (!confirmed || isSaving) return;

    setIsSaving(true);

    try {
      const { error } =
        await supabase
          .from("academy_content_items")
          .update({
            live_state: "ended",
            live_ended_at:
              new Date().toISOString(),
            status: "published",
          })
          .eq("id", itemId);

      if (error) {
        throw new Error(
          error.message
        );
      }

      notify(
        "success",
        "⛔ تم إنهاء اللقاء."
      );

      router.refresh();
    } catch (error) {
      notify(
        "error",
        error instanceof Error
          ? `تعذر إنهاء اللقاء: ${error.message}`
          : "تعذر إنهاء اللقاء."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function repeatEndedLiveSession(
    item: ContentItem
  ) {
    if (isSaving) return;

    if (!repeatScheduledAt) {
      notify(
        "error",
        "يُرجى تحديد التاريخ والوقت الجديد للقاء."
      );
      return;
    }

    const scheduledAt =
      toIsoFromLocalInput(
        repeatScheduledAt
      );

    if (!scheduledAt) {
      notify(
        "error",
        "موعد اللقاء الجديد غير صالح."
      );
      return;
    }

    const originalTopic =
      topicMap.get(item.topic_id);

    const title =
      originalTopic?.title ||
      item.title ||
      "لقاء مباشر";

    const description =
      item.description ||
      originalTopic?.description ||
      null;

    setIsSaving(true);

    let createdTopicId: string | null =
      null;

    try {
      const {
        data: newTopic,
        error: topicError,
      } = await supabase
        .from("academy_topics")
        .insert({
          course_id: null,
          section_id: null,
          title,
          description,
          cover_image_url: null,
          category: "live_session",
          difficulty:
            originalTopic?.difficulty ||
            "beginner",
          estimated_minutes:
            originalTopic?.estimated_minutes ||
            null,
          access_type: "open",
          status: "published",
          sort_order:
            originalTopic?.sort_order || 0,
          published_at:
            new Date().toISOString(),
        })
        .select("id")
        .single();

      if (topicError || !newTopic) {
        throw new Error(
          topicError?.message ||
            "تعذر إنشاء نسخة اللقاء."
        );
      }

      createdTopicId = newTopic.id;

      const { error: itemError } =
        await supabase
          .from("academy_content_items")
          .insert({
            topic_id: newTopic.id,
            title: item.title || title,
            description,
            content_type:
              item.content_type,
            external_url:
              item.external_url,
            storage_path: null,
            file_name: null,
            mime_type: null,
            file_size: null,
            thumbnail_url:
              item.thumbnail_url || null,
            duration_minutes:
              item.duration_minutes || null,
            scheduled_at: scheduledAt,
            meeting_code:
              item.meeting_code,
            live_kind:
              item.live_kind || "other",
            live_state: "scheduled",
            live_started_at: null,
            live_ended_at: null,
            live_image_path:
              item.live_image_path || null,
            sort_order:
              item.sort_order || 0,
            status: "published",
          });

      if (itemError) {
        throw new Error(
          itemError.message
        );
      }

      notify(
        "success",
        "♻️ تم إنشاء لقاء جديد بنفس البيانات والموعد الجديد."
      );

      setRepeatLiveItemId(null);
      setRepeatScheduledAt("");
      router.refresh();
      setTab("live");
    } catch (error) {
      if (createdTopicId) {
        await supabase
          .from("academy_topics")
          .delete()
          .eq("id", createdTopicId);
      }

      notify(
        "error",
        error instanceof Error
          ? `تعذر تكرار اللقاء: ${error.message}`
          : "تعذر تكرار اللقاء."
      );
    } finally {
      setIsSaving(false);
    }
  }

  function hasCourseAccess(
    memberId: string,
    courseId: string
  ) {
    return courseAccessRows.some(
      (row) =>
        row.user_id === memberId &&
        row.course_id === courseId &&
        row.is_active &&
        (!row.expires_at ||
          new Date(row.expires_at).getTime() >
            Date.now())
    );
  }

  async function setMemberCourseAccess(
    memberId: string,
    courseId: string,
    shouldOpen: boolean
  ) {
    const busyKey = `${memberId}:${courseId}`;

    if (accessBusyKey) return;

    setAccessBusyKey(busyKey);

    try {
      if (shouldOpen) {
        const { data, error } =
          await supabase
            .from("academy_course_access")
            .upsert(
              {
                user_id: memberId,
                course_id: courseId,
                is_active: true,
                granted_at:
                  new Date().toISOString(),
                expires_at: null,
              },
              {
                onConflict:
                  "user_id,course_id",
              }
            )
            .select(
              "id,user_id,course_id,is_active,granted_at,expires_at"
            )
            .single();

        if (error || !data) {
          throw new Error(
            error?.message ||
              "تعذر فتح الدورة."
          );
        }

        setCourseAccessRows((current) => [
          data,
          ...current.filter(
            (row) =>
              !(
                row.user_id === memberId &&
                row.course_id === courseId
              )
          ),
        ]);

        notify(
          "success",
          "🔓 تم فتح الدورة للعضو."
        );
      } else {
        const confirmed = window.confirm(
          "تأكيد إغلاق هذه الدورة عن هذا العضو؟"
        );

        if (!confirmed) {
          setAccessBusyKey(null);
          return;
        }

        const { data, error } =
          await supabase
            .from("academy_course_access")
            .upsert(
              {
                user_id: memberId,
                course_id: courseId,
                is_active: false,
                granted_at:
                  new Date().toISOString(),
                expires_at: null,
              },
              {
                onConflict:
                  "user_id,course_id",
              }
            )
            .select(
              "id,user_id,course_id,is_active,granted_at,expires_at"
            )
            .single();

        if (error || !data) {
          throw new Error(
            error?.message ||
              "تعذر إغلاق الدورة."
          );
        }

        setCourseAccessRows((current) => [
          data,
          ...current.filter(
            (row) =>
              !(
                row.user_id === memberId &&
                row.course_id === courseId
              )
          ),
        ]);

        notify(
          "success",
          "🔒 تم إغلاق الدورة عن العضو."
        );
      }

      router.refresh();
    } catch (error) {
      notify(
        "error",
        error instanceof Error
          ? error.message
          : "تعذر تحديث صلاحية الدورة."
      );
    } finally {
      setAccessBusyKey(null);
    }
  }

  async function updateContentItemStatus(
    item: ContentItem,
    status: "draft" | "published"
  ) {
    if (isSaving) return;

    setIsSaving(true);

    try {
      const { error } = await supabase
        .from("academy_content_items")
        .update({ status })
        .eq("id", item.id);

      if (error) {
        throw new Error(error.message);
      }

      notify(
        "success",
        status === "published"
          ? "🚀 تم نشر الجزء / المرفق."
          : "📝 تم تحويل الجزء / المرفق إلى مسودة."
      );

      router.refresh();
    } catch (error) {
      notify(
        "error",
        error instanceof Error
          ? `تعذر تحديث حالة الجزء: ${error.message}`
          : "تعذر تحديث حالة الجزء."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function updateContentItemDetails(
    event: FormEvent<HTMLFormElement>,
    item: ContentItem
  ) {
    event.preventDefault();

    if (isSaving) return;

    const form = new FormData(
      event.currentTarget
    );

    const title = String(
      form.get("edit_content_item_title") ||
        ""
    ).trim();

    if (!title) {
      notify(
        "error",
        "يُرجى كتابة عنوان الجزء / المرفق."
      );
      return;
    }

    const contentType = String(
      form.get("edit_content_item_type") ||
        item.content_type
    );

    const status =
      String(
        form.get("edit_content_item_status") ||
          item.status
      ) === "published"
        ? "published"
        : "draft";

    const scheduledValue = String(
      form.get("edit_content_item_scheduled_at") ||
        ""
    );

    let newFilePath: string | null = null;

    setIsSaving(true);
    setUploadStatus("");

    try {
      if (editContentItemFile.file) {
        newFilePath = await uploadFile(
          editContentItemFile.file,
          "content"
        );
      }

      const payload: Record<
        string,
        string | number | null
      > = {
        title,
        description:
          String(
            form.get(
              "edit_content_item_description"
            ) || ""
          ).trim() || null,
        content_type: contentType,
        external_url:
          String(
            form.get(
              "edit_content_item_external_url"
            ) || ""
          ).trim() || null,
        duration_minutes:
          Number(
            form.get(
              "edit_content_item_duration"
            ) || 0
          ) || null,
        scheduled_at: scheduledValue
          ? toIsoFromLocalInput(
              scheduledValue
            )
          : null,
        meeting_code:
          String(
            form.get(
              "edit_content_item_meeting_code"
            ) || ""
          ).trim() || null,
        sort_order:
          Number(
            form.get(
              "edit_content_item_sort_order"
            ) || 0
          ) || 0,
        status,
      };

      if (
        newFilePath &&
        editContentItemFile.file
      ) {
        payload.storage_path = newFilePath;
        payload.file_name =
          editContentItemFile.file.name;
        payload.mime_type =
          editContentItemFile.file.type ||
          null;
        payload.file_size =
          editContentItemFile.file.size;
      }

      const { error } = await supabase
        .from("academy_content_items")
        .update(payload)
        .eq("id", item.id);

      if (error) {
        throw new Error(error.message);
      }

      if (
        newFilePath &&
        item.storage_path &&
        item.storage_path !== newFilePath
      ) {
        await cleanupAcademyFiles([
          item.storage_path,
        ]);
      }

      notify(
        "success",
        "✅ تم تعديل الجزء / المرفق."
      );

      setEditingContentItemId(null);
      setEditContentItemFile({
        file: null,
        previewUrl: null,
      });
      router.refresh();
    } catch (error) {
      if (newFilePath) {
        await cleanupAcademyFiles([
          newFilePath,
        ]);
      }

      notify(
        "error",
        error instanceof Error
          ? `تعذر تعديل الجزء: ${error.message}`
          : "تعذر تعديل الجزء."
      );
    } finally {
      setIsSaving(false);
      window.setTimeout(() => {
        setUploadStatus("");
      }, 2500);
    }
  }

  async function deleteContentItem(
    item: ContentItem
  ) {
    if (isSaving) return;

    const confirmed = window.confirm(
      `حذف "${
        item.title || "هذا الجزء"
      }" نهائيًا؟`
    );

    if (!confirmed) return;

    setIsSaving(true);

    try {
      const { error } = await supabase
        .from("academy_content_items")
        .delete()
        .eq("id", item.id);

      if (error) {
        throw new Error(error.message);
      }

      await cleanupAcademyFiles([
        item.storage_path,
        item.thumbnail_url,
        item.live_image_path,
      ]);

      if (
        editingContentItemId === item.id
      ) {
        setEditingContentItemId(null);
      }

      notify(
        "success",
        "🗑 تم حذف الجزء / المرفق."
      );

      router.refresh();
    } catch (error) {
      notify(
        "error",
        error instanceof Error
          ? `تعذر حذف الجزء: ${error.message}`
          : "تعذر حذف الجزء."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function updateTopicStatus(
    topicId: string,
    status: "draft" | "published"
  ) {
    if (isSaving) return;

    setIsSaving(true);

    try {
      const { error } = await supabase
        .from("academy_topics")
        .update({
          status,
          published_at:
            status === "published"
              ? new Date().toISOString()
              : null,
        })
        .eq("id", topicId);

      if (error) {
        throw new Error(error.message);
      }

      const { error: itemsError } =
        await supabase
          .from("academy_content_items")
          .update({
            status:
              status === "published"
                ? "published"
                : "draft",
          })
          .eq("topic_id", topicId);

      if (itemsError) {
        throw new Error(
          itemsError.message
        );
      }

      notify(
        "success",
        status === "published"
          ? "🚀 تم نشر المحتوى."
          : "📝 تم تحويل المحتوى إلى مسودة."
      );

      router.refresh();
    } catch (error) {
      notify(
        "error",
        error instanceof Error
          ? error.message
          : "تعذر تحديث الحالة."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteTopic(
    topicId: string,
    itemLabel = "المحتوى"
  ) {
    if (isSaving) return;

    const topic = topicMap.get(topicId);
    const topicItems =
      initialContentItems.filter(
        (item) =>
          item.topic_id === topicId
      );

    const confirmed = window.confirm(
      `حذف ${itemLabel} "${
        topic?.title || "هذا العنصر"
      }" نهائيًا؟\n\nسيتم حذف كل الملفات والأجزاء المرتبطة به.`
    );

    if (!confirmed) return;

    setIsSaving(true);

    try {
      const { error: itemsError } =
        await supabase
          .from("academy_content_items")
          .delete()
          .eq("topic_id", topicId);

      if (itemsError) {
        throw new Error(
          itemsError.message
        );
      }

      const { error } = await supabase
        .from("academy_topics")
        .delete()
        .eq("id", topicId);

      if (error) {
        throw new Error(error.message);
      }

      await cleanupAcademyFiles([
        topic?.cover_image_url,
        ...topicItems.flatMap((item) => [
          item.storage_path,
          item.thumbnail_url,
          item.live_image_path,
        ]),
      ]);

      if (editingTopicId === topicId) {
        setEditingTopicId(null);
      }

      const deletedLiveItem =
        topicItems.find(
          (item) =>
            item.id === editingLiveItemId
        );

      if (deletedLiveItem) {
        setEditingLiveItemId(null);
      }

      notify(
        "success",
        `🗑 تم حذف ${itemLabel}.`
      );

      router.refresh();
    } catch (error) {
      notify(
        "error",
        error instanceof Error
          ? error.message
          : `تعذر حذف ${itemLabel}.`
      );
    } finally {
      setIsSaving(false);
    }
  }

  const isExternalType =
    contentType === "youtube" ||
    contentType === "zoom_recording" ||
    contentType === "link" ||
    contentType === "video" ||
    contentType === "live_zoom" ||
    contentType === "live_youtube";

  const isPartExternalType =
    partContentType === "youtube" ||
    partContentType === "zoom_recording" ||
    partContentType === "link" ||
    partContentType === "video" ||
    partContentType === "live_zoom" ||
    partContentType ===
      "live_youtube";

  const needsMainFile =
    contentType === "pdf" ||
    contentType === "image" ||
    contentType === "file";

  const needsPartFile =
    partContentType === "pdf" ||
    partContentType === "image" ||
    partContentType === "file";

  const mainAccept =
    contentType === "pdf"
      ? "application/pdf"
      : contentType === "image"
      ? "image/*"
      : "*/*";

  const partAccept =
    partContentType === "pdf"
      ? "application/pdf"
      : partContentType === "image"
      ? "image/*"
      : "*/*";

  return (
    <section
      className="academy-admin-page"
      dir="rtl"
    >
      <style>{`
        .academy-course-cover {
          display: block;
          width: 100%;
          aspect-ratio: 2 / 1;
          object-fit: cover;
          border-radius: 12px;
          margin-bottom: 12px;
          border: 1px solid rgba(244,211,94,.18);
          background: #0d0f13;
        }

        .academy-course-cover.empty {
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 34px;
          color: #f4d35e;
          background: linear-gradient(135deg,#30270f,#16181c);
        }

        .academy-past-live {
          margin: 0 0 18px;
          padding: 12px;
          border: 1px solid rgba(244,211,94,.22);
          border-radius: 14px;
          background: rgba(216,170,25,.035);
        }

        .academy-past-live-head {
          display: flex;
          flex-direction: column;
          gap: 3px;
          margin-bottom: 10px;
        }

        .academy-past-live-head strong {
          color: #f4d35e;
        }

        .academy-past-live-head small,
        .academy-past-live-row small {
          color: #aeb1b9;
          font-size: 12px;
        }

        .academy-past-live-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 9px 0;
          border-top: 1px solid rgba(255,255,255,.06);
        }

        .academy-past-live-row > div:first-child {
          display: flex;
          flex-direction: column;
          gap: 3px;
          min-width: 0;
        }

        .academy-past-live-actions {
          display: flex;
          gap: 6px;
          flex-shrink: 0;
        }

        @media (max-width: 600px) {
          .academy-past-live-row {
            flex-direction: column;
            align-items: stretch;
          }
        }

        .academy-admin-page {
          width: 100%;
          box-sizing: border-box;
          padding: 26px;
          color: #fff;
        }

        .academy-admin-page * {
          box-sizing: border-box;
        }

        .academy-hero {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 18px;
          margin-bottom: 18px;
        }

        .academy-hero h1 {
          margin: 0;
          color: #f4d35e;
          font-size: clamp(27px, 3vw, 40px);
        }

        .academy-hero p {
          margin: 8px 0 0;
          color: #b8bbc3;
          line-height: 1.85;
          max-width: 760px;
        }

        .academy-live-badge {
          min-width: 165px;
          padding: 13px 16px;
          border-radius: 14px;
          border: 1px solid rgba(244,211,94,.27);
          background: rgba(216,170,25,.06);
          text-align: center;
        }

        .academy-live-badge span {
          display: block;
          color: #a9acb4;
          font-size: 12px;
          margin-bottom: 5px;
        }

        .academy-live-badge strong {
          color: #f4d35e;
          font-size: 24px;
        }

        .academy-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 9px;
          margin-bottom: 18px;
        }

        .academy-tab {
          min-height: 44px;
          border: 1px solid rgba(244,211,94,.23);
          border-radius: 11px;
          padding: 10px 15px;
          background: #111318;
          color: #e5e5e5;
          cursor: pointer;
          font-weight: 800;
          transition:
            background .18s ease,
            color .18s ease,
            border-color .18s ease,
            transform .12s ease,
            box-shadow .18s ease;
        }

        .academy-tab:hover {
          background: rgba(216,170,25,.10);
          color: #f4d35e;
          border-color: rgba(244,211,94,.48);
          transform: translateY(-1px);
        }

        .academy-tab:active {
          transform: scale(.97);
        }

        .academy-tab.active {
          background: linear-gradient(135deg,#b88a12,#f4d35e);
          color: #16120a;
          border-color: #f4d35e;
          box-shadow: 0 8px 22px rgba(216,170,25,.16);
        }

        .academy-stats {
          display: grid;
          grid-template-columns:
            repeat(4, minmax(0,1fr));
          gap: 12px;
          margin-bottom: 18px;
        }

        .academy-stat {
          border: 1px solid rgba(216,170,25,.18);
          background: linear-gradient(
            180deg,
            rgba(255,255,255,.025),
            rgba(255,255,255,.012)
          );
          border-radius: 15px;
          padding: 17px;
        }

        .academy-stat span {
          color: #9da1aa;
          font-size: 13px;
        }

        .academy-stat strong {
          display: block;
          margin-top: 7px;
          color: #f4d35e;
          font-size: 28px;
        }

        .academy-card {
          border: 1px solid rgba(216,170,25,.20);
          background: linear-gradient(
            180deg,
            rgba(255,255,255,.026),
            rgba(255,255,255,.012)
          );
          border-radius: 16px;
          padding: 20px;
          box-shadow: 0 12px 30px rgba(0,0,0,.16);
        }

        .academy-card + .academy-card {
          margin-top: 16px;
        }

        .academy-card h2,
        .academy-card h3 {
          margin: 0 0 13px;
          color: #f4d35e;
        }

        .academy-card-lead {
          margin: -4px 0 16px;
          color: #aeb1b9;
          line-height: 1.75;
        }

        .academy-grid {
          display: grid;
          grid-template-columns:
            repeat(2, minmax(0,1fr));
          gap: 14px;
        }

        .academy-grid-3 {
          display: grid;
          grid-template-columns:
            repeat(3, minmax(0,1fr));
          gap: 14px;
        }

        .academy-field {
          display: block;
          min-width: 0;
        }

        .academy-field.full {
          grid-column: 1 / -1;
        }

        .academy-field > span {
          display: block;
          margin-bottom: 7px;
          color: #f3f3f3;
          font-weight: 800;
          font-size: 14px;
        }

        .academy-input,
        .academy-select,
        .academy-textarea {
          width: 100%;
          min-height: 46px;
          border: 1px solid #4a3b20;
          border-radius: 10px;
          background: #0d0f13;
          color: #fff;
          padding: 11px 12px;
          font-size: 16px;
          outline: none;
          transition:
            border-color .18s ease,
            box-shadow .18s ease,
            background .18s ease;
        }

        .academy-textarea {
          min-height: 112px;
          resize: vertical;
          line-height: 1.7;
        }

        .academy-input:hover,
        .academy-select:hover,
        .academy-textarea:hover {
          border-color: #806a29;
        }

        .academy-input:focus,
        .academy-select:focus,
        .academy-textarea:focus {
          border-color: #f4d35e;
          box-shadow: 0 0 0 3px rgba(244,211,94,.09);
          background: #101217;
        }

        .academy-upload-box {
          border: 1px dashed rgba(244,211,94,.30);
          border-radius: 13px;
          padding: 13px;
          background: rgba(216,170,25,.025);
          min-width: 0;
        }

        .academy-upload-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 10px;
        }

        .academy-upload-head strong {
          color: #f4d35e;
        }

        .academy-remove-file,
        .academy-preview-x {
          width: 36px;
          height: 36px;
          border-radius: 999px;
          border: 1px solid rgba(255,100,100,.45);
          background: rgba(150,30,30,.84);
          color: #fff;
          cursor: pointer;
          font-size: 18px;
          transition:
            transform .12s ease,
            filter .18s ease;
        }

        .academy-remove-file:hover,
        .academy-preview-x:hover {
          filter: brightness(1.18);
          transform: scale(1.05);
        }

        .academy-image-preview {
          position: relative;
          border-radius: 12px;
          overflow: hidden;
          border: 1px solid rgba(244,211,94,.25);
          background: #08090b;
          margin-bottom: 11px;
        }

        .academy-image-preview img {
          display: block;
          width: 100%;
          height: 210px;
          object-fit: cover;
        }

        .academy-preview-x {
          position: absolute;
          top: 10px;
          left: 10px;
          box-shadow: 0 6px 18px rgba(0,0,0,.35);
        }

        .academy-file-chip {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 11px;
          border-radius: 10px;
          background: rgba(255,255,255,.035);
          border: 1px solid rgba(255,255,255,.07);
          margin-bottom: 10px;
          min-width: 0;
        }

        .academy-file-chip span {
          font-size: 24px;
        }

        .academy-file-chip div {
          min-width: 0;
        }

        .academy-file-chip strong {
          display: block;
          color: #fff;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .academy-file-chip small {
          color: #9fa3ac;
        }

        .academy-file-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 43px;
          border-radius: 10px;
          padding: 9px 14px;
          background: #272112;
          border: 1px solid #725e22;
          color: #f4d35e;
          cursor: pointer;
          font-weight: 800;
          transition:
            background .18s ease,
            transform .12s ease,
            filter .18s ease;
        }

        .academy-file-button:hover {
          background: #382d10;
          filter: brightness(1.1);
          transform: translateY(-1px);
        }

        .academy-file-button input {
          display: none;
        }

        .academy-upload-hint {
          margin: 9px 0 0;
          color: #8f939c;
          font-size: 12px;
          line-height: 1.6;
        }

        .academy-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 17px;
        }

        .academy-primary,
        .academy-secondary,
        .academy-danger {
          min-height: 46px;
          border-radius: 11px;
          padding: 10px 17px;
          font-size: 15px;
          font-weight: 900;
          cursor: pointer;
          transition:
            transform .12s ease,
            filter .18s ease,
            box-shadow .18s ease,
            opacity .18s ease;
        }

        .academy-primary {
          border: 1px solid #f4d35e;
          background: linear-gradient(135deg,#b88a12,#f4d35e);
          color: #171208;
        }

        .academy-secondary {
          border: 1px solid rgba(244,211,94,.35);
          background: #211c10;
          color: #f4d35e;
        }

        .academy-danger {
          border: 1px solid rgba(255,100,100,.40);
          background: rgba(150,35,35,.22);
          color: #ff9b9b;
        }

        .academy-primary:hover:not(:disabled),
        .academy-secondary:hover:not(:disabled),
        .academy-danger:hover:not(:disabled) {
          filter: brightness(1.13);
          transform: translateY(-1px);
          box-shadow: 0 7px 20px rgba(216,170,25,.14);
        }

        .academy-primary:active:not(:disabled),
        .academy-secondary:active:not(:disabled),
        .academy-danger:active:not(:disabled) {
          transform: scale(.97);
        }

        .academy-primary:disabled,
        .academy-secondary:disabled,
        .academy-danger:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .academy-progress-message {
          margin-top: 12px;
          border-radius: 10px;
          padding: 10px 12px;
          color: #bfe9c9;
          background: rgba(50,160,75,.08);
          border: 1px solid rgba(75,200,105,.20);
        }

        .academy-library-grid {
          display: grid;
          grid-template-columns:
            repeat(3, minmax(0,1fr));
          gap: 14px;
        }

        .academy-topic-card {
          min-width: 0;
          border: 1px solid rgba(216,170,25,.18);
          border-radius: 14px;
          padding: 15px;
          background: #0e1014;
          transition:
            border-color .18s ease,
            transform .16s ease,
            box-shadow .18s ease,
            background .18s ease;
        }

        .academy-topic-card:hover {
          border-color: rgba(244,211,94,.50);
          transform: translateY(-2px);
          background: #111318;
          box-shadow: 0 10px 26px rgba(0,0,0,.20);
        }

        .academy-topic-top {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          align-items: flex-start;
        }

        .academy-topic-card h4 {
          margin: 0;
          color: #f4d35e;
          font-size: 18px;
        }

        .academy-topic-card p {
          margin: 8px 0 0;
          color: #b4b7bf;
          line-height: 1.7;
          font-size: 13px;
        }

        .academy-badges {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: 11px;
        }

        .academy-badge {
          padding: 5px 8px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 800;
          border: 1px solid rgba(244,211,94,.18);
          background: rgba(216,170,25,.055);
          color: #e7d188;
        }

        .academy-badge.green {
          color: #85eba0;
          border-color: rgba(80,210,115,.22);
          background: rgba(60,180,90,.07);
        }

        .academy-badge.muted {
          color: #aaaeb7;
          border-color: rgba(170,170,170,.14);
          background: rgba(150,150,150,.05);
        }

        .academy-edit-panel {
          margin-top: 13px;
          padding: 14px;
          border-radius: 13px;
          border:
            1px solid rgba(244,211,94,.28);
          background:
            rgba(216,170,25,.035);
        }

        .academy-edit-panel h5 {
          margin: 0 0 12px;
          color: #f4d35e;
          font-size: 15px;
        }

        .academy-edit-grid {
          display: grid;
          grid-template-columns:
            repeat(2, minmax(0,1fr));
          gap: 11px;
        }

        .academy-edit-grid .full {
          grid-column: 1 / -1;
        }

        .academy-edit-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 12px;
        }

        .academy-mini-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
          margin-top: 13px;
        }

        .academy-mini-actions button {
          min-height: 38px;
          border-radius: 9px;
          padding: 7px 10px;
          cursor: pointer;
          font-weight: 800;
          transition:
            transform .12s ease,
            filter .18s ease,
            background .18s ease;
        }

        .academy-mini-actions button:hover:not(:disabled) {
          transform: translateY(-1px);
          filter: brightness(1.12);
        }

        .academy-live-status {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 5px 9px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 1000;
          border: 1px solid transparent;
        }

        .academy-live-status.scheduled {
          color: #ffe38a;
          background: rgba(216,170,25,.08);
          border-color: rgba(244,211,94,.28);
        }

        .academy-live-status.live {
          color: #fff;
          background: rgba(190,35,45,.74);
          border-color: rgba(255,105,110,.62);
          box-shadow: 0 0 0 0 rgba(255,70,80,.35);
          animation: academyLivePulse 1.5s ease-out infinite;
        }

        .academy-live-status.ended {
          color: #b9bdc5;
          background: rgba(130,130,130,.08);
          border-color: rgba(180,180,180,.18);
        }

        @keyframes academyLivePulse {
          0% {
            box-shadow: 0 0 0 0 rgba(255,70,80,.34);
          }
          70% {
            box-shadow: 0 0 0 8px rgba(255,70,80,0);
          }
          100% {
            box-shadow: 0 0 0 0 rgba(255,70,80,0);
          }
        }

        .academy-live-card {
          border-color: rgba(244,211,94,.25);
        }

        .academy-live-card.is-live {
          border-color: rgba(255,85,95,.54);
          background:
            radial-gradient(
              circle at 90% 0%,
              rgba(190,35,45,.15),
              transparent 34%
            ),
            #0e1014;
        }

        .academy-live-date {
          margin-top: 10px;
          padding: 9px 10px;
          border-radius: 10px;
          border: 1px solid rgba(255,255,255,.07);
          background: rgba(255,255,255,.025);
          color: #e7e9ed;
          font-size: 12px;
          font-weight: 800;
          line-height: 1.7;
        }

        .academy-live-link-note {
          margin-top: 9px;
          color: #9499a3;
          font-size: 11px;
          line-height: 1.7;
        }

        .academy-repeat-panel {
          width: 100%;
          margin-top: 12px;
          padding: 12px;
          border-radius: 11px;
          border: 1px solid rgba(244,211,94,.28);
          background: rgba(216,170,25,.045);
        }

        .academy-repeat-panel strong {
          display: block;
          margin-bottom: 9px;
          color: #f4d35e;
          font-size: 13px;
        }

        .academy-repeat-grid {
          display: grid;
          grid-template-columns:
            minmax(0,1fr) auto;
          gap: 8px;
          align-items: end;
        }

        .academy-repeat-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
          margin-top: 9px;
        }

        @media (max-width: 720px) {
          .academy-repeat-grid {
            grid-template-columns: 1fr;
          }
        }

        .academy-course-builder-select {
          margin-bottom: 16px;
        }

        .academy-course-builder-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 14px;
        }

        .academy-course-builder-head h2,
        .academy-course-builder-head h3 {
          margin: 0;
        }

        .academy-course-material-summary {
          display: grid;
          grid-template-columns:
            repeat(2, minmax(0,1fr));
          gap: 10px;
          margin: 14px 0 18px;
        }

        .academy-course-material-stat {
          padding: 12px;
          border-radius: 12px;
          border:
            1px solid rgba(244,211,94,.16);
          background:
            rgba(216,170,25,.04);
        }

        .academy-course-material-stat span {
          color: #9da1aa;
          font-size: 11px;
        }

        .academy-course-material-stat strong {
          display: block;
          margin-top: 5px;
          color: #f4d35e;
          font-size: 20px;
        }

        .academy-course-material-list {
          display: grid;
          gap: 9px;
          margin-top: 12px;
        }

        .academy-course-material-row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
          padding: 11px 12px;
          border-radius: 11px;
          border: 1px solid #30333a;
          background: #101217;
        }

        .academy-course-material-row strong {
          display: block;
          color: #fff;
          font-size: 13px;
        }

        .academy-course-material-row small {
          display: block;
          margin-top: 5px;
          color: #969ba4;
          line-height: 1.6;
        }

        .academy-course-material-order {
          flex: 0 0 auto;
          min-width: 34px;
          height: 34px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 999px;
          color: #171208;
          background: #f4d35e;
          font-size: 11px;
          font-weight: 1000;
        }

        .academy-course-builder-tip {
          margin: 12px 0 0;
          padding: 10px 12px;
          border-radius: 10px;
          border: 1px solid rgba(80,210,115,.18);
          background: rgba(60,180,90,.055);
          color: #bce8c8;
          font-size: 12px;
          line-height: 1.75;
        }

        .academy-access-toolbar {
          display: flex;
          gap: 10px;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          margin-bottom: 14px;
        }

        .academy-access-search {
          width: min(420px, 100%);
        }

        .academy-access-member {
          padding: 15px;
          border-radius: 14px;
          border: 1px solid rgba(244,211,94,.16);
          background: rgba(255,255,255,.018);
          margin-bottom: 12px;
        }

        .academy-access-member-head {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          align-items: center;
          flex-wrap: wrap;
          margin-bottom: 11px;
        }

        .academy-access-member-head h4 {
          margin: 0;
          color: #fff;
          font-size: 16px;
        }

        .academy-access-member-head small {
          color: #9ca1aa;
        }

        .academy-access-courses {
          display: grid;
          grid-template-columns:
            repeat(auto-fit, minmax(220px,1fr));
          gap: 9px;
        }

        .academy-access-course {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          padding: 10px;
          border-radius: 10px;
          border: 1px solid #30333a;
          background: #101217;
        }

        .academy-access-course strong {
          color: #eceef1;
          font-size: 13px;
        }

        .academy-access-toggle {
          min-width: 96px;
          min-height: 36px;
          border-radius: 9px;
          cursor: pointer;
          font-size: 11px;
          font-weight: 1000;
          transition:
            transform .12s ease,
            filter .18s ease,
            opacity .18s ease;
        }

        .academy-access-toggle:hover:not(:disabled) {
          transform: translateY(-1px);
          filter: brightness(1.12);
        }

        .academy-access-toggle:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .academy-access-toggle.open {
          color: #9cf0bd;
          border: 1px solid #2d6943;
          background: #12351f;
        }

        .academy-access-toggle.locked {
          color: #ffb1b6;
          border: 1px solid #69363b;
          background: #351619;
        }

        .academy-empty {
          padding: 24px;
          text-align: center;
          color: #9fa3ac;
          border: 1px dashed rgba(244,211,94,.20);
          border-radius: 13px;
        }

        .academy-toast {
          position: sticky;
          top: 10px;
          z-index: 50;
          margin: 0 auto 14px;
          max-width: 620px;
          padding: 12px 15px;
          border-radius: 12px;
          font-weight: 800;
          text-align: center;
          box-shadow: 0 10px 28px rgba(0,0,0,.32);
        }

        .academy-toast.success {
          color: #c7f4d2;
          background: #12361d;
          border: 1px solid #2c7d40;
        }

        .academy-toast.error {
          color: #ffd1d1;
          background: #401819;
          border: 1px solid #943a3d;
        }

        .academy-toast.info {
          color: #fff0b8;
          background: #403412;
          border: 1px solid #8f7628;
        }

        .academy-inline-note {
          margin: 10px 0 0;
          color: #999da6;
          font-size: 12px;
          line-height: 1.7;
        }

        @media (max-width: 1050px) {
          .academy-stats,
          .academy-library-grid,
          .academy-grid-3 {
            grid-template-columns:
              repeat(2, minmax(0,1fr));
          }
        }

        @media (max-width: 720px) {
          .academy-admin-page {
            padding: 14px;
          }

          .academy-hero {
            flex-direction: column;
            align-items: stretch;
          }

          .academy-live-badge {
            width: 100%;
          }

          .academy-stats,
          .academy-library-grid,
          .academy-grid,
          .academy-grid-3 {
            grid-template-columns: 1fr;
          }

          .academy-tabs {
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0,1fr));
          }

          .academy-tab {
            width: 100%;
          }

          .academy-card {
            padding: 15px;
          }

          .academy-actions {
            display: grid;
            grid-template-columns: 1fr;
          }

          .academy-actions button {
            width: 100%;
          }
        }
      `}</style>

      {toast ? (
        <div
          className={`academy-toast ${toast.type}`}
          role="status"
          aria-live="polite"
        >
          {toast.message}
        </div>
      ) : null}

      <div className="academy-hero">
        <div>
          <h1>🎓 إدارة الأكاديمية</h1>
          <p>
            إنشاء الدورات والمستويات
            والدروس السريعة والتسجيلات
            والحقائب والملخصات والجلسات
            المباشرة من مكان واحد.
          </p>
        </div>

        <div className="academy-live-badge">
          <span>
            إجمالي اللقاءات المباشرة
          </span>
          <strong>{liveItems}</strong>
        </div>
      </div>

      <div className="academy-tabs">
        <button
          type="button"
          className={`academy-tab ${
            tab === "overview"
              ? "active"
              : ""
          }`}
          onClick={() => setTab("overview")}
        >
          📚 المحتوى الحالي
        </button>

        <button
          type="button"
          className={`academy-tab ${
            tab === "live"
              ? "active"
              : ""
          }`}
          onClick={() => setTab("live")}
        >
          📡 اللقاءات المباشرة
        </button>

        <button
          type="button"
          className={`academy-tab ${
            tab === "access"
              ? "active"
              : ""
          }`}
          onClick={() => setTab("access")}
        >
          👥 صلاحيات الدورات
        </button>

        <button
          type="button"
          className={`academy-tab ${
            tab === "course"
              ? "active"
              : ""
          }`}
          onClick={() => setTab("course")}
        >
          ➕ دورة / مستوى
        </button>

        <button
          type="button"
          className={`academy-tab ${
            tab === "course_materials"
              ? "active"
              : ""
          }`}
          onClick={() =>
            setTab("course_materials")
          }
        >
          🎬 محتوى الدورات
        </button>

        <button
          type="button"
          className={`academy-tab ${
            tab === "content"
              ? "active"
              : ""
          }`}
          onClick={() => setTab("content")}
        >
          ✨ إضافة موضوع
        </button>

        <button
          type="button"
          className={`academy-tab ${
            tab === "part"
              ? "active"
              : ""
          }`}
          onClick={() => setTab("part")}
        >
          📎 إضافة جزء / مرفق
        </button>
      </div>

      {tab === "overview" ? (
        <>
          <div className="academy-stats">
            <div className="academy-stat">
              <span>الدورات والمستويات</span>
              <strong>
                {initialCourses.length}
              </strong>
            </div>

            <div className="academy-stat">
              <span>الموضوعات</span>
              <strong>
                {initialTopics.length}
              </strong>
            </div>

            <div className="academy-stat">
              <span>الموضوعات المنشورة</span>
              <strong>
                {publishedTopics}
              </strong>
            </div>

            <div className="academy-stat">
              <span>عناصر المحتوى</span>
              <strong>
                {initialContentItems.length}
              </strong>
            </div>
          </div>

          <div className="academy-card">
            <h2>🎓 الدورات والمستويات</h2>
            <p className="academy-card-lead">
              أي دورة أو مستوى يُحفظ سيظهر هنا مباشرة.
            </p>

            {initialCourses.length === 0 ? (
              <div className="academy-empty">
                لا توجد دورات أو مستويات حتى الآن.
              </div>
            ) : (
              <>
              <CourseViewToggle gridSelector=".academy-courses-grid" />
              <UpcomingCourseStyles />
              {groupCourses(initialCourses).map((group) => (
              <section className="gt-course-group" key={group.key}>
              <h3 className="gt-course-group-title">{group.title}</h3>
              <div className="academy-library-grid academy-courses-grid">
                {group.courses.map((course) => (
                  <article
                    className={`academy-topic-card${isUpcomingCourse(course) ? " gt-upcoming-card" : ""}${isStartingSoon(course) ? " gt-upcoming-soon" : ""}`}
                    key={course.id}
                    id={`course-${course.id}`}
                  >
                    {course.cover_url ? (
                      <img
                        src={course.cover_url}
                        alt={course.title}
                        className="academy-course-cover"
                      />
                    ) : (
                      <div className="academy-course-cover empty">
                        🎓
                      </div>
                    )}

                    {isUpcomingCourse(course) ? <UpcomingCourseBadge /> : null}

                    <div className="academy-topic-top">
                      <div>
                        <h4>{course.title}</h4>
                        <p>
                          {course.description ||
                            "بدون وصف."}
                        </p>
                      </div>
                    </div>

                    <div className="academy-badges">
                      <span className="academy-badge">
                        {course.course_type === "level"
                          ? "مستوى"
                          : course.course_type === "path"
                          ? "مسار"
                          : "دورة تدريبية"}
                      </span>

                      {course.course_details?.tag ? (
                        <span className="academy-badge gt-level-chip">{course.course_details.tag}</span>
                      ) : null}

                      <span
                        className={`academy-badge ${
                          course.status === "published"
                            ? "green"
                            : "muted"
                        }`}
                      >
                        {statusLabel(course.status)}
                      </span>

                      <span className="academy-badge">
                        {course.access_type === "locked"
                          ? "🔒 مقفل بصلاحية"
                          : "🔓 مفتوح"}
                      </span>
                    </div>

                    <AcademyCourseOffer
                      course={course}
                      compact
                    />

                    <CourseCardToggle cardSelector=".academy-topic-card" />

                    <div className="academy-mini-actions">
                      {course.status !==
                      "published" ? (
                        <button
                          type="button"
                          className="academy-primary"
                          disabled={isSaving}
                          onClick={() =>
                            updateCourseStatus(
                              course.id,
                              "published"
                            )
                          }
                        >
                          🚀 نشر
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="academy-secondary"
                          disabled={isSaving}
                          onClick={() =>
                            updateCourseStatus(
                              course.id,
                              "draft"
                            )
                          }
                        >
                          📝 مسودة
                        </button>
                      )}

                      <button
                        type="button"
                        className="academy-secondary"
                        disabled={isSaving}
                        onClick={() => {
                          setEditingCourseId(
                            editingCourseId ===
                              course.id
                              ? null
                              : course.id
                          );
                          setEditingTopicId(null);
                          setEditingLiveItemId(null);
                          setEditingContentItemId(null);
                          setEditCourseCover({
                            file: null,
                            previewUrl: null,
                          });
                        }}
                      >
                        ✏️ تعديل الدورة
                      </button>

                      <button
                        type="button"
                        className="academy-danger"
                        disabled={isSaving}
                        onClick={() =>
                          deleteCourse(course.id)
                        }
                      >
                        🗑 حذف
                      </button>
                    </div>

                    {editingCourseId ===
                    course.id ? (
                      <form
                        className="academy-edit-panel"
                        onSubmit={(event) =>
                          updateCourseDetails(
                            event,
                            course
                          )
                        }
                      >
                        <h5>
                          ✏️ تعديل بيانات الدورة
                        </h5>

                        <div className="academy-edit-grid">
                          <label className="academy-field">
                            <span>
                              اسم الدورة
                            </span>
                            <input
                              className="academy-input"
                              name="edit_course_title"
                              defaultValue={
                                course.title
                              }
                              required
                            />
                          </label>

                          <label className="academy-field">
                            <span>
                              النوع
                            </span>
                            <select
                              className="academy-select"
                              name="edit_course_type"
                              defaultValue={
                                course.course_type
                              }
                            >
                              <option value="level">
                                مستوى
                              </option>
                              <option value="course">
                                دورة تدريبية
                              </option>
                              <option value="path">
                                مسار
                              </option>
                            </select>
                          </label>

                          <label className="academy-field">
                            <span>
                              الوصول
                            </span>
                            <select
                              className="academy-select"
                              name="edit_course_access_type"
                              defaultValue={
                                course.access_type
                              }
                            >
                              <option value="locked">
                                🔒 مقفل بصلاحية
                              </option>
                              <option value="open">
                                🔓 مفتوح
                              </option>
                            </select>
                          </label>

                          <label className="academy-field">
                            <span>
                              الحالة
                            </span>
                            <select
                              className="academy-select"
                              name="edit_course_status"
                              defaultValue={
                                course.status
                              }
                            >
                              <option value="draft">
                                مسودة
                              </option>
                              <option value="published">
                                منشور
                              </option>
                              <option value="hidden">
                                مخفي
                              </option>
                            </select>
                          </label>

                          <label className="academy-field">
                            <span>
                              الترتيب
                            </span>
                            <input
                              className="academy-input"
                              name="edit_course_sort_order"
                              type="number"
                              defaultValue={
                                course.sort_order
                              }
                            />
                          </label>

                          <label className="academy-field full">
                            <span>
                              وصف الدورة
                            </span>
                            <textarea
                              className="academy-textarea"
                              name="edit_course_description"
                              defaultValue={
                                course.description ||
                                ""
                              }
                            />
                          </label>

                          <AcademyCourseOfferFields
                            prefix="edit_"
                            course={course}
                          />

                          <div className="academy-field full">
                            <FilePicker
                              label="🖼️ استبدال صورة غلاف الدورة — اختياري"
                              accept="image/*"
                              selection={
                                editCourseCover
                              }
                              onChange={
                                setEditCourseCover
                              }
                              hint="إذا لم تُختر صورة جديدة سيبقى الغلاف الحالي كما هو."
                            />
                          </div>
                        </div>

                        <div className="academy-edit-actions">
                          <button
                            type="submit"
                            className="academy-primary"
                            disabled={isSaving}
                          >
                            {isSaving
                              ? "جاري الحفظ..."
                              : "💾 حفظ التعديلات"}
                          </button>

                          <button
                            type="button"
                            className="academy-secondary"
                            disabled={isSaving}
                            onClick={() =>
                              setEditingCourseId(
                                null
                              )
                            }
                          >
                            إلغاء
                          </button>
                        </div>
                      </form>
                    ) : null}
                  </article>
                ))}
              </div>
              </section>
              ))}
              </>
            )}
          </div>

          <div className="academy-card">
            <h2>📚 مكتبة الأكاديمية</h2>
            <p className="academy-card-lead">
              كل بطاقة تمثل موضوعًا واحدًا،
              وتحتها يمكن أن يكون فيديوهات
              متعددة أو PDF أو صورة أو رابط
              أو جلسة Zoom.
            </p>

            {initialTopics.length === 0 ? (
              <div className="academy-empty">
                لا يوجد محتوى حتى الآن.
                البداية من زر «إضافة موضوع».
              </div>
            ) : (
              <div className="academy-library-grid">
                {initialTopics.map(
                  (topic) => {
                    const course =
                      topic.course_id
                        ? courseMap.get(
                            topic.course_id
                          )
                        : null;

                    const itemCount =
                      contentCountByTopic.get(
                        topic.id
                      ) || 0;

                    const topicItems =
                      itemsForTopic(
                        topic.id
                      ).filter(
                        (item) =>
                          item.content_type !==
                            "live_zoom" &&
                          item.content_type !==
                            "live_youtube"
                      );

                    return (
                      <article
                        className="academy-topic-card"
                        key={topic.id}
                      >
                        <div className="academy-topic-top">
                          <div>
                            <h4>
                              {topic.title}
                            </h4>
                            <p>
                              {topic.description ||
                                "بدون وصف."}
                            </p>
                          </div>
                        </div>

                        <div className="academy-badges">
                          <span className="academy-badge">
                            {categoryLabel(
                              topic.category
                            )}
                          </span>

                          <span
                            className={`academy-badge ${
                              topic.status ===
                              "published"
                                ? "green"
                                : "muted"
                            }`}
                          >
                            {statusLabel(
                              topic.status
                            )}
                          </span>

                          <span className="academy-badge">
                            {itemCount} عنصر
                          </span>

                          {course ? (
                            <span className="academy-badge">
                              🎓{" "}
                              {course.title}
                            </span>
                          ) : (
                            <span className="academy-badge muted">
                              مفتوح مستقل
                            </span>
                          )}
                        </div>

                        <div className="academy-mini-actions">
                          {topic.status !==
                          "published" ? (
                            <button
                              type="button"
                              className="academy-primary"
                              disabled={isSaving}
                              onClick={() =>
                                updateTopicStatus(
                                  topic.id,
                                  "published"
                                )
                              }
                            >
                              🚀 نشر
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="academy-secondary"
                              disabled={isSaving}
                              onClick={() =>
                                updateTopicStatus(
                                  topic.id,
                                  "draft"
                                )
                              }
                            >
                              📝 مسودة
                            </button>
                          )}

                          <button
                            type="button"
                            className="academy-secondary"
                            disabled={isSaving}
                            onClick={() =>
                              setEditingTopicId(
                                editingTopicId ===
                                  topic.id
                                  ? null
                                  : topic.id
                              )
                            }
                          >
                            ✏️ تعديل
                          </button>

                          <button
                            type="button"
                            className="academy-danger"
                            disabled={isSaving}
                            onClick={() =>
                              deleteTopic(
                                topic.id
                              )
                            }
                          >
                            🗑 حذف
                          </button>
                        </div>

                        {topicItems.length > 0 ? (
                          <div
                            style={{
                              marginTop: 12,
                            }}
                          >
                            <button
                              type="button"
                              className="academy-secondary"
                              disabled={isSaving}
                              onClick={() => {
                                setManagingTopicItemsId(
                                  managingTopicItemsId ===
                                    topic.id
                                    ? null
                                    : topic.id
                                );
                                setEditingContentItemId(
                                  null
                                );
                                setEditContentItemFile({
                                  file: null,
                                  previewUrl: null,
                                });
                              }}
                            >
                              📎 إدارة الأجزاء والمرفقات ({topicItems.length})
                            </button>

                            {managingTopicItemsId ===
                            topic.id ? (
                              <div
                                className="academy-course-material-list"
                                style={{
                                  marginTop: 10,
                                }}
                              >
                                {topicItems.map(
                                  (item) => (
                                    <div
                                      key={item.id}
                                      className="academy-course-material-row"
                                      style={{
                                        display:
                                          "block",
                                      }}
                                    >
                                      <div
                                        style={{
                                          display:
                                            "flex",
                                          alignItems:
                                            "center",
                                          justifyContent:
                                            "space-between",
                                          gap: 10,
                                          flexWrap:
                                            "wrap",
                                        }}
                                      >
                                        <div>
                                          <strong>
                                            📎 {item.title}
                                          </strong>
                                          <small>
                                            {contentTypeLabel(
                                              item.content_type
                                            )}
                                            {item.file_name
                                              ? ` • ${item.file_name}`
                                              : ""}
                                          </small>
                                        </div>

                                        <div
                                          style={{
                                            display:
                                              "flex",
                                            gap: 7,
                                            flexWrap:
                                              "wrap",
                                            alignItems:
                                              "center",
                                          }}
                                        >
                                          <span
                                            className={`academy-badge ${
                                              item.status ===
                                              "published"
                                                ? "green"
                                                : "muted"
                                            }`}
                                          >
                                            {statusLabel(
                                              item.status
                                            )}
                                          </span>

                                          <button
                                            type="button"
                                            className={
                                              item.status ===
                                              "published"
                                                ? "academy-secondary"
                                                : "academy-primary"
                                            }
                                            disabled={
                                              isSaving
                                            }
                                            onClick={() =>
                                              updateContentItemStatus(
                                                item,
                                                item.status ===
                                                  "published"
                                                  ? "draft"
                                                  : "published"
                                              )
                                            }
                                          >
                                            {item.status ===
                                            "published"
                                              ? "📝 مسودة"
                                              : "🚀 نشر"}
                                          </button>

                                          <button
                                            type="button"
                                            className="academy-secondary"
                                            disabled={
                                              isSaving
                                            }
                                            onClick={() => {
                                              setEditingContentItemId(
                                                editingContentItemId ===
                                                  item.id
                                                  ? null
                                                  : item.id
                                              );
                                              setEditContentItemFile({
                                                file: null,
                                                previewUrl: null,
                                              });
                                            }}
                                          >
                                            ✏️ تعديل
                                          </button>

                                          <button
                                            type="button"
                                            className="academy-danger"
                                            disabled={
                                              isSaving
                                            }
                                            onClick={() =>
                                              deleteContentItem(
                                                item
                                              )
                                            }
                                          >
                                            🗑 حذف
                                          </button>
                                        </div>
                                      </div>

                                      {editingContentItemId ===
                                      item.id ? (
                                        <form
                                          className="academy-edit-panel"
                                          onSubmit={(event) =>
                                            updateContentItemDetails(
                                              event,
                                              item
                                            )
                                          }
                                        >
                                          <h5>
                                            ✏️ تعديل الجزء / المرفق
                                          </h5>

                                          <div className="academy-edit-grid">
                                            <label className="academy-field">
                                              <span>
                                                العنوان
                                              </span>
                                              <input
                                                className="academy-input"
                                                name="edit_content_item_title"
                                                defaultValue={
                                                  item.title
                                                }
                                                required
                                              />
                                            </label>

                                            <label className="academy-field">
                                              <span>
                                                النوع
                                              </span>
                                              <select
                                                className="academy-select"
                                                name="edit_content_item_type"
                                                defaultValue={
                                                  item.content_type
                                                }
                                              >
                                                <option value="video">
                                                  فيديو
                                                </option>
                                                <option value="youtube">
                                                  YouTube
                                                </option>
                                                <option value="zoom_recording">
                                                  تسجيل Zoom
                                                </option>
                                                <option value="pdf">
                                                  PDF
                                                </option>
                                                <option value="image">
                                                  صورة
                                                </option>
                                                <option value="link">
                                                  رابط
                                                </option>
                                                <option value="qa">
                                                  أسئلة وأجوبة
                                                </option>
                                                <option value="file">
                                                  ملف
                                                </option>
                                              </select>
                                            </label>

                                            <label className="academy-field">
                                              <span>
                                                الحالة
                                              </span>
                                              <select
                                                className="academy-select"
                                                name="edit_content_item_status"
                                                defaultValue={
                                                  item.status ===
                                                  "published"
                                                    ? "published"
                                                    : "draft"
                                                }
                                              >
                                                <option value="draft">
                                                  📝 مسودة
                                                </option>
                                                <option value="published">
                                                  🚀 منشور
                                                </option>
                                              </select>
                                            </label>

                                            <label className="academy-field">
                                              <span>
                                                الترتيب
                                              </span>
                                              <input
                                                className="academy-input"
                                                name="edit_content_item_sort_order"
                                                type="number"
                                                defaultValue={
                                                  item.sort_order
                                                }
                                              />
                                            </label>

                                            <label className="academy-field full">
                                              <span>
                                                الرابط — إن وجد
                                              </span>
                                              <input
                                                className="academy-input"
                                                name="edit_content_item_external_url"
                                                type="url"
                                                defaultValue={
                                                  item.external_url ||
                                                  ""
                                                }
                                                placeholder="https://..."
                                              />
                                            </label>

                                            <label className="academy-field">
                                              <span>
                                                المدة بالدقائق
                                              </span>
                                              <input
                                                className="academy-input"
                                                name="edit_content_item_duration"
                                                type="number"
                                                min="0"
                                                defaultValue={
                                                  item.duration_minutes ||
                                                  ""
                                                }
                                              />
                                            </label>

                                            <label className="academy-field">
                                              <span>
                                                تاريخ / موعد — اختياري
                                              </span>
                                              <input
                                                className="academy-input"
                                                name="edit_content_item_scheduled_at"
                                                type="datetime-local"
                                                defaultValue={
                                                  toLocalDateTimeInput(
                                                    item.scheduled_at
                                                  )
                                                }
                                              />
                                            </label>

                                            <label className="academy-field">
                                              <span>
                                                كود / كلمة مرور — اختياري
                                              </span>
                                              <input
                                                className="academy-input"
                                                name="edit_content_item_meeting_code"
                                                defaultValue={
                                                  item.meeting_code ||
                                                  ""
                                                }
                                              />
                                            </label>

                                            <label className="academy-field full">
                                              <span>
                                                الوصف
                                              </span>
                                              <textarea
                                                className="academy-textarea"
                                                name="edit_content_item_description"
                                                defaultValue={
                                                  item.description ||
                                                  ""
                                                }
                                              />
                                            </label>

                                            <div className="academy-field full">
                                              <FilePicker
                                                label="📎 استبدال الملف — اختياري"
                                                accept="*/*"
                                                selection={
                                                  editContentItemFile
                                                }
                                                onChange={
                                                  setEditContentItemFile
                                                }
                                                hint="إذا لم يُختر ملف جديد فسيبقى الملف الحالي كما هو."
                                              />
                                            </div>
                                          </div>

                                          <div className="academy-edit-actions">
                                            <button
                                              type="submit"
                                              className="academy-primary"
                                              disabled={
                                                isSaving
                                              }
                                            >
                                              {isSaving
                                                ? "جاري الحفظ..."
                                                : "💾 حفظ التعديل"}
                                            </button>

                                            <button
                                              type="button"
                                              className="academy-secondary"
                                              disabled={
                                                isSaving
                                              }
                                              onClick={() => {
                                                setEditingContentItemId(
                                                  null
                                                );
                                                setEditContentItemFile({
                                                  file: null,
                                                  previewUrl: null,
                                                });
                                              }}
                                            >
                                              إلغاء
                                            </button>
                                          </div>
                                        </form>
                                      ) : null}
                                    </div>
                                  )
                                )}
                              </div>
                            ) : null}
                          </div>
                        ) : null}

                        {editingTopicId ===
                        topic.id ? (
                          <form
                            className="academy-edit-panel"
                            onSubmit={(event) =>
                              updateTopicDetails(
                                event,
                                topic
                              )
                            }
                          >
                            <h5>
                              ✏️ تعديل المحتوى
                            </h5>

                            {(() => {
                              const primaryItem =
                                primaryItemForTopic(
                                  topic.id
                                );

                              return (
                                <div className="academy-edit-grid">
                                  <label className="academy-field">
                                    <span>
                                      العنوان
                                    </span>
                                    <input
                                      className="academy-input"
                                      name="edit_topic_title"
                                      defaultValue={
                                        topic.title
                                      }
                                      required
                                    />
                                  </label>

                                  <label className="academy-field">
                                    <span>
                                      القسم
                                    </span>
                                    <select
                                      className="academy-select"
                                      name="edit_topic_category"
                                      defaultValue={
                                        topic.category
                                      }
                                    >
                                      <option value="quick_lesson">
                                        ⚡ شرح مبسط
                                      </option>
                                      <option value="course_lesson">
                                        🎓 درس دورة
                                      </option>
                                      <option value="recording">
                                        🎥 تسجيل
                                      </option>
                                      <option value="training_bag">
                                        📚 حقيبة
                                      </option>
                                      <option value="visual_summary">
                                        🖼️ ملخص بصري
                                      </option>
                                      <option value="attachment">
                                        📎 ملحق
                                      </option>
                                      <option value="other">
                                        أخرى
                                      </option>
                                    </select>
                                  </label>

                                  <label className="academy-field">
                                    <span>
                                      الدورة التابعة لها
                                    </span>
                                    <select
                                      className="academy-select"
                                      name="edit_topic_course_id"
                                      defaultValue={
                                        topic.course_id ||
                                        ""
                                      }
                                    >
                                      <option value="">
                                        مستقل
                                      </option>
                                      {initialCourses.map(
                                        (
                                          courseOption
                                        ) => (
                                          <option
                                            key={
                                              courseOption.id
                                            }
                                            value={
                                              courseOption.id
                                            }
                                          >
                                            {
                                              courseOption.title
                                            }
                                          </option>
                                        )
                                      )}
                                    </select>
                                  </label>

                                  <label className="academy-field">
                                    <span>
                                      الحالة
                                    </span>
                                    <select
                                      className="academy-select"
                                      name="edit_topic_status"
                                      defaultValue={
                                        topic.status
                                      }
                                    >
                                      <option value="published">
                                        منشور
                                      </option>
                                      <option value="draft">
                                        مسودة
                                      </option>
                                      <option value="hidden">
                                        مخفي
                                      </option>
                                    </select>
                                  </label>

                                  <label className="academy-field">
                                    <span>
                                      الوصول
                                    </span>
                                    <select
                                      className="academy-select"
                                      name="edit_topic_access_type"
                                      defaultValue={
                                        topic.access_type
                                      }
                                    >
                                      <option value="open">
                                        مفتوح
                                      </option>
                                      <option value="course">
                                        يتبع صلاحية الدورة
                                      </option>
                                      <option value="locked">
                                        مقفل
                                      </option>
                                    </select>
                                  </label>

                                  <label className="academy-field">
                                    <span>
                                      الترتيب
                                    </span>
                                    <input
                                      className="academy-input"
                                      name="edit_topic_sort_order"
                                      type="number"
                                      defaultValue={
                                        topic.sort_order
                                      }
                                    />
                                  </label>

                                  <label className="academy-field full">
                                    <span>
                                      الوصف / الملخص
                                    </span>
                                    <textarea
                                      className="academy-textarea"
                                      name="edit_topic_description"
                                      defaultValue={
                                        topic.description ||
                                        ""
                                      }
                                    />
                                  </label>

                                  <div className="academy-field full">
                                    <FilePicker
                                      label="🖼️ استبدال صورة الغلاف / الملخص — اختياري"
                                      accept="image/*"
                                      selection={
                                        editTopicCover
                                      }
                                      onChange={
                                        setEditTopicCover
                                      }
                                      hint="إذا لم تُختر صورة جديدة ستبقى الصورة الحالية."
                                    />
                                  </div>

                                  {primaryItem ? (
                                    <>
                                      <label className="academy-field">
                                        <span>
                                          عنوان العنصر
                                        </span>
                                        <input
                                          className="academy-input"
                                          name="edit_item_title"
                                          defaultValue={
                                            primaryItem.title
                                          }
                                        />
                                      </label>

                                      <label className="academy-field">
                                        <span>
                                          نوع المحتوى
                                        </span>
                                        <select
                                          className="academy-select"
                                          name="edit_content_type"
                                          defaultValue={
                                            primaryItem.content_type
                                          }
                                        >
                                          <option value="video">
                                            فيديو / رابط
                                          </option>
                                          <option value="youtube">
                                            YouTube
                                          </option>
                                          <option value="zoom_recording">
                                            تسجيل Zoom
                                          </option>
                                          <option value="pdf">
                                            PDF
                                          </option>
                                          <option value="image">
                                            صورة
                                          </option>
                                          <option value="link">
                                            رابط
                                          </option>
                                          <option value="file">
                                            ملف
                                          </option>
                                        </select>
                                      </label>

                                      <label className="academy-field full">
                                        <span>
                                          الرابط الخارجي
                                        </span>
                                        <input
                                          className="academy-input"
                                          name="edit_external_url"
                                          type="url"
                                          defaultValue={
                                            primaryItem.external_url ||
                                            ""
                                          }
                                          placeholder="https://..."
                                        />
                                      </label>

                                      <label className="academy-field">
                                        <span>
                                          المدة بالدقائق
                                        </span>
                                        <input
                                          className="academy-input"
                                          name="edit_duration_minutes"
                                          type="number"
                                          min="0"
                                          defaultValue={
                                            primaryItem.duration_minutes ||
                                            ""
                                          }
                                        />
                                      </label>

                                      <label className="academy-field full">
                                        <span>
                                          وصف العنصر
                                        </span>
                                        <textarea
                                          className="academy-textarea"
                                          name="edit_item_description"
                                          defaultValue={
                                            primaryItem.description ||
                                            ""
                                          }
                                        />
                                      </label>

                                      <div className="academy-field full">
                                        <FilePicker
                                          label="📎 استبدال الملف / PDF / الصورة — اختياري"
                                          accept="*/*"
                                          selection={
                                            editPrimaryFile
                                          }
                                          onChange={
                                            setEditPrimaryFile
                                          }
                                          hint="مفيد إذا رفعتِ حقيبة أو صورة خاطئة. عدم اختيار ملف جديد يعني الاحتفاظ بالملف الحالي."
                                        />
                                      </div>
                                    </>
                                  ) : null}
                                </div>
                              );
                            })()}

                            <div className="academy-edit-actions">
                              <button
                                type="submit"
                                className="academy-primary"
                                disabled={isSaving}
                              >
                                {isSaving
                                  ? "جاري الحفظ..."
                                  : "💾 حفظ التعديل"}
                              </button>

                              <button
                                type="button"
                                className="academy-secondary"
                                disabled={isSaving}
                                onClick={() => {
                                  setEditingTopicId(
                                    null
                                  );
                                  setEditTopicCover({
                                    file: null,
                                    previewUrl: null,
                                  });
                                  setEditPrimaryFile({
                                    file: null,
                                    previewUrl: null,
                                  });
                                }}
                              >
                                إلغاء
                              </button>
                            </div>
                          </form>
                        ) : null}
                      </article>
                    );
                  }
                )}
              </div>
            )}
          </div>
        </>
      ) : null}

      {tab === "live" ? (
        <>
          <div className="academy-card">
            <h3>📡 إدارة اللقاءات</h3>
            <p className="academy-card-lead">
              القريب يظهر كـ «قادم»، وعندما
              يُفعَّل يدويًا يتحول إلى
              «🔴 مباشر الآن». عند الانتهاء
              يُضغط «إنهاء اللقاء».
            </p>

            {endedLiveItems.length > 0 ? (
              <div className="academy-past-live">
                <div className="academy-past-live-head">
                  <strong>
                    ✅ اللقاءات السابقة ({endedLiveItems.length})
                  </strong>
                  <small>
                    من هنا يمكن تعديل أي لقاء سابق أو حذفه.
                    الحذف نهائي ويختفي اللقاء من صفحة الأعضاء.
                  </small>
                </div>

                {[...endedLiveItems]
                  .sort((a, b) =>
                    String(b.scheduled_at || "").localeCompare(
                      String(a.scheduled_at || "")
                    )
                  )
                  .map((item) => {
                    const topic =
                      topicMap.get(item.topic_id);

                    return (
                      <div
                        className="academy-past-live-row"
                        key={item.id}
                      >
                        <div>
                          <strong>
                            {topic?.title ||
                              item.title ||
                              "لقاء مباشر"}
                          </strong>
                          <small>
                            📅 {formatLiveDate(
                              item.scheduled_at
                            )}
                            {item.status !== "published"
                              ? " • غير ظاهر للأعضاء"
                              : ""}
                          </small>
                        </div>

                        <div className="academy-past-live-actions">
                          <button
                            type="button"
                            className="academy-secondary"
                            disabled={isSaving}
                            onClick={() => {
                              setEditingLiveItemId(item.id);
                              setEditingCourseId(null);
                              setEditingTopicId(null);
                              setEditingContentItemId(null);
                              setEditLiveImage({
                                file: null,
                                previewUrl: null,
                              });
                              window.setTimeout(() => {
                                document
                                  .getElementById(
                                    `live-card-${item.id}`
                                  )
                                  ?.scrollIntoView({
                                    behavior: "smooth",
                                    block: "start",
                                  });
                              }, 60);
                            }}
                          >
                            ✏️ تعديل
                          </button>

                          <button
                            type="button"
                            className="academy-danger"
                            disabled={isSaving}
                            onClick={() =>
                              deleteTopic(
                                item.topic_id,
                                "اللقاء"
                              )
                            }
                          >
                            🗑 حذف
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            ) : null}

            {liveItemsAll.length === 0 ? (
              <div className="academy-empty">
                لا توجد لقاءات مجدولة حتى الآن.
              </div>
            ) : (
              <div className="academy-library-grid">
                {[...liveItemsAll]
                  .sort(
                    (a, b) =>
                      Number(a.live_state === "ended") -
                      Number(b.live_state === "ended")
                  )
                  .map((item) => {
                  const topic =
                    topicMap.get(item.topic_id);

                  const state =
                    item.live_state || "scheduled";

                  return (
                    <article
                      id={`live-card-${item.id}`}
                      className={`academy-topic-card academy-live-card ${
                        state === "live"
                          ? "is-live"
                          : ""
                      }`}
                      key={item.id}
                    >
                      <div className="academy-topic-top">
                        <div>
                          <h4>
                            {state === "live"
                              ? "🔴 "
                              : state === "ended"
                                ? "✅ "
                                : "📅 "}
                            {topic?.title ||
                              item.title ||
                              "لقاء مباشر"}
                          </h4>

                          <p>
                            {item.description ||
                              "لقاء مباشر مجدول."}
                          </p>
                        </div>

                        <span
                          className={`academy-live-status ${state}`}
                        >
                          {state === "live"
                            ? "🔴 "
                            : ""}
                          {liveStateLabel(state)}
                        </span>
                      </div>

                      <div className="academy-badges">
                        <span className="academy-badge">
                          {liveKindLabel(
                            item.live_kind
                          )}
                        </span>

                        <span className="academy-badge">
                          {contentTypeLabel(
                            item.content_type
                          )}
                        </span>

                        <span
                          className={`academy-badge ${
                            item.status ===
                            "published"
                              ? "green"
                              : "muted"
                          }`}
                        >
                          {statusLabel(
                            item.status
                          )}
                        </span>
                      </div>

                      <div className="academy-live-date">
                        🗓️ {formatLiveDate(
                          item.scheduled_at
                        )}
                      </div>

                      {item.live_image_url ? (
                        <a
                          href={item.live_image_url}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            display: "block",
                            marginTop: 10,
                          }}
                        >
                          <img
                            src={item.live_image_url}
                            alt={`صورة أهداف ${item.title}`}
                            style={{
                              width: "100%",
                              maxHeight: 220,
                              objectFit: "cover",
                              borderRadius: 12,
                              border:
                                "1px solid rgba(244,211,94,.24)",
                            }}
                          />
                        </a>
                      ) : null}

                      {item.meeting_code ? (
                        <div className="academy-live-link-note">
                          🔐 كود / كلمة المرور:
                          {" "}
                          {item.meeting_code}
                        </div>
                      ) : null}

                      <div className="academy-mini-actions">
                        {item.status !==
                        "published" ? (
                          <button
                            type="button"
                            className="academy-primary"
                            disabled={isSaving}
                            onClick={() =>
                              updateLivePublishStatus(
                                item,
                                "published"
                              )
                            }
                          >
                            🚀 نشر
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="academy-secondary"
                            disabled={isSaving}
                            onClick={() =>
                              updateLivePublishStatus(
                                item,
                                "draft"
                              )
                            }
                          >
                            📝 مسودة
                          </button>
                        )}

                        <button
                          type="button"
                          className="academy-secondary"
                          disabled={isSaving}
                          onClick={() => {
                            setEditingLiveItemId(
                              editingLiveItemId ===
                                item.id
                                ? null
                                : item.id
                            );
                            setEditingCourseId(null);
                            setEditingTopicId(null);
                            setEditingContentItemId(null);
                            setEditLiveImage({
                              file: null,
                              previewUrl: null,
                            });
                          }}
                        >
                          ✏️ تعديل
                        </button>

                        <button
                          type="button"
                          className="academy-danger"
                          disabled={isSaving}
                          onClick={() =>
                            deleteTopic(
                              item.topic_id,
                              "اللقاء"
                            )
                          }
                        >
                          🗑 حذف
                        </button>

                        {state === "scheduled" ? (
                          <button
                            type="button"
                            className="academy-primary"
                            disabled={isSaving}
                            onClick={() =>
                              activateLiveSession(
                                item.id
                              )
                            }
                          >
                            🔴 تفعيل اللقاء الآن
                          </button>
                        ) : null}

                        {state === "live" ? (
                          <button
                            type="button"
                            className="academy-danger"
                            disabled={isSaving}
                            onClick={() =>
                              endLiveSession(
                                item.id
                              )
                            }
                          >
                            ⛔ إنهاء اللقاء
                          </button>
                        ) : null}

                        {state === "ended" ? (
                          <button
                            type="button"
                            className="academy-secondary"
                            disabled={isSaving}
                            onClick={() => {
                              setRepeatLiveItemId(
                                item.id
                              );
                              setRepeatScheduledAt("");
                            }}
                          >
                            ♻️ تكرار اللقاء
                          </button>
                        ) : null}

                        {item.external_url ? (
                          <a
                            className="academy-secondary"
                            href={item.external_url}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              textDecoration: "none",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            🔗 فتح الرابط عندي
                          </a>
                        ) : null}
                      </div>

                      {editingLiveItemId ===
                      item.id ? (
                        <form
                          className="academy-edit-panel"
                          onSubmit={(event) =>
                            updateLiveDetails(
                              event,
                              item
                            )
                          }
                        >
                          <h5>
                            ✏️ تعديل اللقاء
                          </h5>

                          <div className="academy-edit-grid">
                            <label className="academy-field">
                              <span>
                                عنوان اللقاء
                              </span>
                              <input
                                className="academy-input"
                                name="edit_live_title"
                                defaultValue={
                                  topic?.title ||
                                  item.title
                                }
                                required
                              />
                            </label>

                            <label className="academy-field">
                              <span>
                                نوع اللقاء
                              </span>
                              <select
                                className="academy-select"
                                name="edit_live_kind"
                                defaultValue={
                                  item.live_kind ||
                                  "other"
                                }
                              >
                                <option value="trade_review">
                                  مراجعة صفقات
                                </option>
                                <option value="educational">
                                  لقاء تعليمي
                                </option>
                                <option value="course">
                                  دورة
                                </option>
                                <option value="workshop">
                                  ورشة
                                </option>
                                <option value="qa">
                                  أسئلة وأجوبة
                                </option>
                                <option value="other">
                                  لقاء آخر
                                </option>
                              </select>
                            </label>

                            <label className="academy-field">
                              <span>
                                التاريخ والوقت
                              </span>
                              <input
                                className="academy-input"
                                type="datetime-local"
                                name="edit_live_scheduled_at"
                                defaultValue={
                                  toLocalDateTimeInput(
                                    item.scheduled_at
                                  )
                                }
                                required
                              />
                            </label>

                            <label className="academy-field">
                              <span>الحالة</span>
                              <select
                                className="academy-select"
                                name="edit_live_status"
                                defaultValue={
                                  item.status ===
                                  "published"
                                    ? "published"
                                    : "draft"
                                }
                              >
                                <option value="draft">
                                  📝 مسودة
                                </option>
                                <option value="published">
                                  🚀 منشور
                                </option>
                              </select>
                            </label>

                            <label className="academy-field full">
                              <span>
                                رابط Zoom أو YouTube
                              </span>
                              <input
                                className="academy-input"
                                type="url"
                                name="edit_live_external_url"
                                defaultValue={
                                  item.external_url ||
                                  ""
                                }
                                required
                              />
                            </label>

                            <label className="academy-field">
                              <span>
                                كود / كلمة المرور
                              </span>
                              <input
                                className="academy-input"
                                name="edit_live_meeting_code"
                                defaultValue={
                                  item.meeting_code ||
                                  ""
                                }
                              />
                            </label>

                            <label className="academy-field full">
                              <span>
                                الهدف / الوصف
                              </span>
                              <textarea
                                className="academy-textarea"
                                name="edit_live_description"
                                defaultValue={
                                  item.description ||
                                  topic?.description ||
                                  ""
                                }
                              />
                            </label>

                            <div className="academy-field full">
                              <FilePicker
                                label="🖼️ استبدال صورة اللقاء — اختياري"
                                accept="image/*"
                                selection={
                                  editLiveImage
                                }
                                onChange={
                                  setEditLiveImage
                                }
                                hint="إذا لم تُختر صورة جديدة فستبقى الصورة الحالية كما هي."
                              />
                            </div>
                          </div>

                          <div className="academy-edit-actions">
                            <button
                              type="submit"
                              className="academy-primary"
                              disabled={isSaving}
                            >
                              {isSaving
                                ? "جاري الحفظ..."
                                : "💾 حفظ التعديل"}
                            </button>

                            <button
                              type="button"
                              className="academy-secondary"
                              disabled={isSaving}
                              onClick={() => {
                                setEditingLiveItemId(
                                  null
                                );
                                setEditLiveImage({
                                  file: null,
                                  previewUrl: null,
                                });
                              }}
                            >
                              إلغاء
                            </button>
                          </div>
                        </form>
                      ) : null}

                      {state === "ended" &&
                      repeatLiveItemId === item.id ? (
                        <div className="academy-repeat-panel">
                          <strong>
                            ♻️ تكرار نفس اللقاء بموعد جديد
                          </strong>

                          <div className="academy-repeat-grid">
                            <label className="academy-field">
                              <span>
                                التاريخ والوقت الجديد *
                              </span>
                              <input
                                className="academy-input"
                                type="datetime-local"
                                value={repeatScheduledAt}
                                onChange={(event) =>
                                  setRepeatScheduledAt(
                                    event.target.value
                                  )
                                }
                              />
                            </label>

                            <button
                              type="button"
                              className="academy-primary"
                              disabled={
                                isSaving ||
                                !repeatScheduledAt
                              }
                              onClick={() =>
                                repeatEndedLiveSession(
                                  item
                                )
                              }
                            >
                              {isSaving
                                ? "جاري إنشاء اللقاء..."
                                : "📅 إنشاء الموعد الجديد"}
                            </button>
                          </div>

                          <div className="academy-repeat-actions">
                            <button
                              type="button"
                              className="academy-secondary"
                              disabled={isSaving}
                              onClick={() => {
                                setRepeatLiveItemId(null);
                                setRepeatScheduledAt("");
                              }}
                            >
                              إلغاء
                            </button>
                          </div>

                          <p className="academy-live-link-note">
                            سيُنسخ نفس الاسم والهدف العام
                            والأهداف والوصف والرابط والكود
                            ونوع اللقاء والصورة. اللقاء القديم
                            سيبقى محفوظًا كمنتهي.
                          </p>
                        </div>
                      ) : null}

                      <p className="academy-live-link-note">
                        {state === "scheduled"
                          ? "الرابط محفوظ عندك، لكنه ليس «مباشر الآن» بعد."
                          : state === "live"
                            ? "اللقاء مفعّل الآن، ويجب أن يظهر تنبيه مباشر للأعضاء بعد ربط واجهة المتدرب."
                            : "تم إنهاء اللقاء ولن يظهر كـ «مباشر الآن»."}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}

            <div
              className="academy-stats"
              style={{ marginTop: 18, marginBottom: 0 }}
            >
              <div className="academy-stat">
                <span>قادم</span>
                <strong>
                  {upcomingLiveItems.length}
                </strong>
              </div>

              <div className="academy-stat">
                <span>مباشر الآن</span>
                <strong>
                  {liveItemsCurrent.length}
                </strong>
              </div>

              <div className="academy-stat">
                <span>منتهي</span>
                <strong>
                  {endedLiveItems.length}
                </strong>
              </div>

              <div className="academy-stat">
                <span>إجمالي اللقاءات</span>
                <strong>{liveItems}</strong>
              </div>
            </div>
          </div>
          <form
            className="academy-card"
            onSubmit={createQuickLive}
          >
            <h2>📅 جدولة لقاء مباشر</h2>
            <p className="academy-card-lead">
              يُحفظ رابط Zoom أو YouTube ويُحدد
              موعد اللقاء. الرابط يبقى محفوظًا،
              ولن يظهر كـ «مباشر الآن» حتى الضغط على
              زر التفعيل.
            </p>

            <div className="academy-grid">
              <label className="academy-field">
                <span>نوع اللقاء *</span>
                <select
                  className="academy-select"
                  name="live_kind"
                  defaultValue="trade_review"
                >
                  <option value="trade_review">
                    مراجعة صفقات
                  </option>
                  <option value="educational">
                    لقاء تعليمي
                  </option>
                  <option value="course">
                    دورة
                  </option>
                  <option value="workshop">
                    ورشة
                  </option>
                  <option value="qa">
                    أسئلة وأجوبة
                  </option>
                  <option value="other">
                    لقاء آخر
                  </option>
                </select>
              </label>

              <label className="academy-field">
                <span>عنوان اللقاء *</span>
                <input
                  className="academy-input"
                  name="title"
                  placeholder="مثال: مراجعة صفقات الأسبوع"
                  required
                />
              </label>

              <label className="academy-field">
                <span>تاريخ ووقت اللقاء *</span>
                <input
                  className="academy-input"
                  name="scheduled_at"
                  type="datetime-local"
                  required
                />
              </label>

              <label className="academy-field">
                <span>كود / كلمة مرور Zoom — اختياري</span>
                <input
                  className="academy-input"
                  name="meeting_code"
                  placeholder="اختياري"
                />
              </label>

              <label className="academy-field">
                <span>حالة اللقاء</span>
                <select
                  className="academy-select"
                  name="status"
                  defaultValue="draft"
                >
                  <option value="draft">
                    📝 مسودة
                  </option>
                  <option value="published">
                    🚀 منشور
                  </option>
                </select>
              </label>

              <label className="academy-field full">
                <span>رابط Zoom أو YouTube *</span>
                <input
                  className="academy-input"
                  name="external_url"
                  type="url"
                  placeholder="https://..."
                  required
                />
              </label>

              <label className="academy-field full">
                <span>
                  الهدف العام / أهداف اللقاء — اختياري
                </span>
                <textarea
                  className="academy-textarea"
                  name="description"
                  placeholder="مثال: يهدف اللقاء إلى مراجعة الصفقات المفتوحة، توضيح نقاط القوة والأخطاء، ومناقشة إدارة المخاطر."
                  rows={4}
                />
                <p className="academy-inline-note">
                  باختصار: ما موضوع اللقاء وما الذي سيستفيده الأعضاء منه. ويمكن كتابة أكثر من هدف في أسطر منفصلة.
                </p>
              </label>

              <div className="academy-field full">
                <FilePicker
                  label="🖼️ صورة أهداف اللقاء / البرنامج — اختياري"
                  accept="image/*"
                  selection={liveImage}
                  onChange={setLiveImage}
                  hint="يمكن رفع صورة مصممة مسبقًا لأهداف اللقاء أو البرنامج. ستظهر للأعضاء ويمكنهم الضغط عليها لعرضها بحجم كبير."
                />
              </div>
            </div>

            <p className="academy-inline-note">
              💡 تحديد الموعد لا يفتح الرابط
              تلقائيًا. عندما يحين الوقت ويصير كل شيء
              جاهزًا يُضغط «🔴 تفعيل اللقاء الآن».
            </p>

            <div className="academy-actions">
              <button
                type="submit"
                className="academy-primary"
                disabled={isSaving}
              >
                {isSaving
                  ? "جاري حفظ اللقاء..."
                  : "📅 حفظ وجدولة اللقاء"}
              </button>
            </div>
          </form>

        </>
      ) : null}

      {tab === "access" ? (
        <div className="academy-card">
          <h2>👥 صلاحيات الدورات لكل عضو</h2>

          <p className="academy-card-lead">
            الدورة المفتوحة متاحة للجميع.
            أما الدورة المقفلة فتفتح فقط
            للأعضاء الذين تمنحينهم الوصول
            من هنا.
          </p>

          <div className="academy-access-toolbar">
            <input
              className="academy-input academy-access-search"
              value={accessSearch}
              onChange={(event) =>
                setAccessSearch(
                  event.target.value
                )
              }
              placeholder="البحث باسم العضو..."
            />
          </div>

          {initialMembers
            .filter((member) => {
              const query =
                accessSearch
                  .trim()
                  .toLowerCase();

              if (!query) return true;

              return (
                member.full_name || ""
              )
                .toLowerCase()
                .includes(query);
            })
            .map((member) => (
              <div
                className="academy-access-member"
                key={member.id}
              >
                <div className="academy-access-member-head">
                  <div>
                    <h4>
                      {member.full_name ||
                        "عضو بدون اسم"}
                    </h4>

                    <small>
                      {member.membership_status ===
                      "approved"
                        ? "عضوية معتمدة"
                        : "عضوية غير معتمدة"}
                      {" • "}
                      {member.subscription_status ===
                      "active"
                        ? "اشتراك نشط"
                        : "اشتراك غير نشط"}
                    </small>
                  </div>
                </div>

                <div className="academy-access-courses">
                  {initialCourses.map(
                    (course) => {
                      const isPublic =
                        course.access_type ===
                        "open";

                      const hasAccess =
                        isPublic ||
                        hasCourseAccess(
                          member.id,
                          course.id
                        );

                      const busyKey =
                        `${member.id}:${course.id}`;

                      return (
                        <div
                          className="academy-access-course"
                          key={course.id}
                        >
                          <div>
                            <strong>
                              {course.title}
                            </strong>

                            <div
                              style={{
                                marginTop: 4,
                                color: "#8f949d",
                                fontSize: 10,
                              }}
                            >
                              {isPublic
                                ? "🔓 مفتوحة للجميع"
                                : hasAccess
                                  ? "✅ مفتوحة لهذا العضو"
                                  : "🔒 مقفلة لهذا العضو"}
                            </div>
                          </div>

                          {isPublic ? (
                            <span className="academy-badge green">
                              عام
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={Boolean(
                                accessBusyKey
                              )}
                              className={`academy-access-toggle ${
                                hasAccess
                                  ? "open"
                                  : "locked"
                              }`}
                              title={
                                hasAccess
                                  ? "إغلاق الدورة عن هذا العضو"
                                  : "فتح الدورة لهذا العضو"
                              }
                              onClick={() =>
                                setMemberCourseAccess(
                                  member.id,
                                  course.id,
                                  !hasAccess
                                )
                              }
                            >
                              {accessBusyKey ===
                              busyKey
                                ? "جاري..."
                                : hasAccess
                                  ? "🔒 إغلاق"
                                  : "🔓 فتح"}
                            </button>
                          )}
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            ))}

          {initialMembers.length === 0 ? (
            <div className="academy-empty">
              لا يوجد أعضاء لعرضهم حاليًا.
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "course" ? (
        <form
          className="academy-card"
          onSubmit={createCourse}
        >
          <h2>
            🎓 إنشاء دورة أو مستوى جديد
          </h2>
          <p className="academy-card-lead">
            مثال: المستوى الأول – التحليل
            الفني، أو دورة المؤشرات الفنية.
          </p>

          <div className="academy-grid">
            <label className="academy-field">
              <span>اسم الدورة / المستوى *</span>
              <input
                className="academy-input"
                name="title"
                placeholder="المستوى الأول – التحليل الفني"
                required
              />
            </label>

            <label className="academy-field">
              <span>نوعها</span>
              <select
                className="academy-select"
                name="course_type"
                defaultValue="level"
              >
                <option value="level">
                  مستوى
                </option>
                <option value="course">
                  دورة تدريبية
                </option>
                <option value="path">
                  مسار تعليمي
                </option>
              </select>
            </label>

            <label className="academy-field">
              <span>الوصول</span>
              <select
                className="academy-select"
                name="access_type"
                defaultValue="locked"
              >
                <option value="locked">
                  🔒 مقفل بصلاحية
                </option>
                <option value="open">
                  🔓 مفتوح
                </option>
              </select>
            </label>

            <label className="academy-field">
              <span>الحالة</span>
              <select
                className="academy-select"
                name="status"
                defaultValue="draft"
              >
                <option value="draft">
                  مسودة
                </option>
                <option value="published">
                  منشور
                </option>
                <option value="hidden">
                  مخفي
                </option>
              </select>
            </label>

            <label className="academy-field">
              <span>الترتيب</span>
              <input
                className="academy-input"
                name="sort_order"
                type="number"
                defaultValue="0"
              />
            </label>

            <div className="academy-field">
              <FilePicker
                label="🖼️ صورة غلاف الدورة"
                accept="image/*"
                selection={courseCover}
                onChange={setCourseCover}
                hint="بعد اختيار الصورة تظهر المعاينة، ويمكن حذفها من زر ✕ قبل الحفظ."
              />
            </div>

            <label className="academy-field full">
              <span>
                الهدف العام / وصف الدورة
              </span>
              <textarea
                className="academy-textarea"
                name="description"
                placeholder="مثال: تهدف الدورة إلى بناء أساس واضح في التحليل الفني وتطبيقه عمليًا على السوق."
                rows={4}
              />
              <p className="academy-inline-note">
                يمكن كتابة الهدف العام، ثم الأهداف الرئيسية أو ما سيتعلمه الأعضاء خلال الدورة.
              </p>
            </label>

            <AcademyCourseOfferFields prefix="" />
          </div>

          {uploadStatus ? (
            <div className="academy-progress-message">
              {uploadStatus}
            </div>
          ) : null}

          <div className="academy-actions">
            <button
              type="submit"
              className="academy-primary"
              disabled={isSaving}
            >
              {isSaving
                ? "جاري الحفظ..."
                : "💾 حفظ الدورة"}
            </button>
          </div>
        </form>
      ) : null}

      {tab === "course_materials" ? (
        <div className="academy-card">
          <div className="academy-course-builder-head">
            <div>
              <h2>🎬 محتوى الدورة التدريبية</h2>
              <p className="academy-card-lead">
                اختيار الدورة، ثم إضافة
                الحقيبة والمحاضرات بالتتابع.
                يمكن إضافة أي عدد من
                المحاضرات؛ كل محاضرة لها
                عنوان، رابط تسجيل، صورة
                اختيارية وملخص مستقل.
              </p>
            </div>
          </div>

          {initialCourses.length === 0 ? (
            <div className="academy-empty">
              يُرجى إنشاء دورة أولًا من تبويب
              «➕ دورة / مستوى».
            </div>
          ) : (
            <>
              <label className="academy-field academy-course-builder-select">
                <span>
                  اختيار الدورة المطلوب إدارتها *
                </span>
                <select
                  className="academy-select"
                  value={
                    selectedCourseMaterialsId
                  }
                  onChange={(event) =>
                    setSelectedCourseMaterialsId(
                      event.target.value
                    )
                  }
                >
                  <option value="">
                    — اختيار الدورة —
                  </option>

                  {initialCourses.map(
                    (course) => (
                      <option
                        key={course.id}
                        value={course.id}
                      >
                        {course.title}
                      </option>
                    )
                  )}
                </select>
              </label>

              {selectedCourseMaterials ? (
                <>
                  <div className="academy-course-material-summary">
                    <div className="academy-course-material-stat">
                      <span>
                        المحاضرات المسجلة
                      </span>
                      <strong>
                        {
                          selectedCourseLectures.length
                        }
                      </strong>
                    </div>

                    <div className="academy-course-material-stat">
                      <span>
                        الحقائب / الملفات
                      </span>
                      <strong>
                        {
                          selectedCourseBags.length
                        }
                      </strong>
                    </div>
                  </div>

                  <div
                    className="academy-card"
                    style={{
                      marginBottom: 16,
                    }}
                  >
                    <h3>
                      📚 الحقيبة التدريبية
                    </h3>

                    <p className="academy-card-lead">
                      رفع PDF أو ملف الحقيبة
                      الخاص بهذه الدورة. يمكنك
                      إضافة أكثر من ملف عند
                      الحاجة.
                    </p>

                    <form
                      onSubmit={
                        addCourseTrainingBag
                      }
                    >
                      <div className="academy-grid">
                        <label className="academy-field">
                          <span>
                            عنوان الحقيبة
                          </span>
                          <input
                            className="academy-input"
                            name="bag_title"
                            placeholder="الحقيبة التدريبية للدورة"
                          />
                        </label>

                        <label className="academy-field">
                          <span>
                            ترتيبها داخل الدورة
                          </span>
                          <input
                            className="academy-input"
                            name="bag_sort_order"
                            type="number"
                            min="0"
                            defaultValue="0"
                          />
                        </label>

                        <label className="academy-field full">
                          <span>
                            وصف مختصر للحقيبة
                          </span>
                          <textarea
                            className="academy-textarea"
                            name="bag_description"
                            placeholder="مثال: الحقيبة الأساسية للدورة وتشمل أوراق العمل والمادة العلمية."
                          />
                        </label>

                        <div className="academy-field full">
                          <FilePicker
                            label="📚 رفع الحقيبة التدريبية"
                            accept="application/pdf,.pdf,.ppt,.pptx,.doc,.docx,.zip"
                            selection={
                              courseBagFile
                            }
                            onChange={
                              setCourseBagFile
                            }
                            hint="يمكن رفع PDF أو Word أو PowerPoint أو ملف مضغوط. يظهر اسم الملف ويمكن إزالته قبل الحفظ."
                          />
                        </div>
                      </div>

                      <div className="academy-actions">
                        <button
                          type="submit"
                          className="academy-primary"
                          disabled={isSaving}
                        >
                          {isSaving
                            ? "جاري الحفظ..."
                            : "📚 إضافة الحقيبة للدورة"}
                        </button>
                      </div>
                    </form>
                  </div>

                  <div className="academy-card">
                    <h3>
                      🎥 إضافة محاضرة جديدة
                    </h3>

                    <p className="academy-card-lead">
                      كرري هذه العملية لكل
                      محاضرة: اليوم الأول،
                      المحاضرة الثانية،
                      الثالثة... بدون حد لعدد
                      المحاضرات.
                    </p>

                    <form
                      onSubmit={
                        createCourseLecture
                      }
                    >
                      <div className="academy-grid">
                        <label className="academy-field">
                          <span>
                            عنوان المحاضرة *
                          </span>
                          <input
                            className="academy-input"
                            name="lecture_title"
                            required
                            placeholder="اليوم الأول — المحاضرة الأولى"
                          />
                        </label>

                        <label className="academy-field">
                          <span>
                            ترتيب المحاضرة *
                          </span>
                          <input
                            className="academy-input"
                            name="lecture_sort_order"
                            type="number"
                            min="1"
                            defaultValue={
                              selectedCourseLectures.length +
                              1
                            }
                          />
                        </label>

                        <label className="academy-field full">
                          <span>
                            رابط تسجيل المحاضرة *
                          </span>
                          <input
                            className="academy-input"
                            name="recording_url"
                            type="url"
                            required
                            placeholder="https://..."
                          />
                        </label>

                        <label className="academy-field">
                          <span>
                            مدة المحاضرة بالدقائق
                          </span>
                          <input
                            className="academy-input"
                            name="lecture_duration_minutes"
                            type="number"
                            min="0"
                            placeholder="60"
                          />
                        </label>

                        <label className="academy-field">
                          <span>
                            حالة المحاضرة
                          </span>
                          <select
                            className="academy-select"
                            name="lecture_status"
                            defaultValue="published"
                          >
                            <option value="published">
                              🚀 منشورة
                            </option>
                            <option value="draft">
                              📝 مسودة
                            </option>
                            <option value="hidden">
                              🙈 مخفية
                            </option>
                          </select>
                        </label>

                        <div className="academy-field full">
                          <FilePicker
                            label="🖼️ صورة المحاضرة / ملخص بصري — اختياري"
                            accept="image/*"
                            selection={
                              courseLectureImage
                            }
                            onChange={
                              setCourseLectureImage
                            }
                            hint="يمكن وضع صورة مختلفة لكل محاضرة: ملخص أهم النقاط، صورة اليوم التدريبي أو أي تصميم خاص بالمحاضرة."
                          />
                        </div>

                        <label className="academy-field full">
                          <span>
                            📝 ملخص أهم ما تم تناوله — اختياري
                          </span>
                          <textarea
                            className="academy-textarea"
                            name="lecture_summary"
                            rows={5}
                            placeholder={"مثال:\n• التعرف على أساسيات التحليل الفني\n• شرح الدعوم والمقاومات\n• تطبيق عملي على الشارت"}
                          />
                        </label>
                      </div>

                      <div className="academy-course-builder-tip">
                        💡 بعد حفظ المحاضرة
                        تبقى الدورة محددة، فقط
                        إضافة المحاضرة التالية
                        بعنوان ورابط وصورة وملخص
                        جديدين.
                      </div>

                      {uploadStatus ? (
                        <div className="academy-progress-message">
                          {uploadStatus}
                        </div>
                      ) : null}

                      <div className="academy-actions">
                        <button
                          type="submit"
                          className="academy-primary"
                          disabled={isSaving}
                        >
                          {isSaving
                            ? uploadStatus ||
                              "جاري الحفظ..."
                            : "➕ إضافة المحاضرة للدورة"}
                        </button>
                      </div>
                    </form>
                  </div>

                  <div
                    className="academy-card"
                    style={{ marginTop: 16 }}
                  >
                    <h3>
                      📋 المحتوى الموجود داخل
                      {` ${selectedCourseMaterials.title}`}
                    </h3>

                    {selectedCourseLectures.length ===
                      0 &&
                    selectedCourseBags.length ===
                      0 ? (
                      <div className="academy-empty">
                        لا يوجد محتوى داخل هذه
                        الدورة حتى الآن.
                      </div>
                    ) : (
                      <div className="academy-course-material-list">
                        {selectedCourseLectures.map(
                          (lecture) => (
                            <div
                              key={lecture.id}
                              className="academy-course-material-row"
                            >
                              <div>
                                <strong>
                                  🎥{" "}
                                  {lecture.title}
                                </strong>
                                <small>
                                  {lecture.description ||
                                    "بدون ملخص مكتوب."}
                                </small>
                              </div>

                              <div
                                style={{
                                  display: "flex",
                                  gap: 7,
                                  flexWrap: "wrap",
                                  alignItems: "center",
                                }}
                              >
                                <span className="academy-course-material-order">
                                  {lecture.sort_order ||
                                    "•"}
                                </span>

                                <span
                                  className={`academy-badge ${
                                    lecture.status ===
                                    "published"
                                      ? "green"
                                      : "muted"
                                  }`}
                                >
                                  {statusLabel(
                                    lecture.status
                                  )}
                                </span>

                                <button
                                  type="button"
                                  className={
                                    lecture.status ===
                                    "published"
                                      ? "academy-secondary"
                                      : "academy-primary"
                                  }
                                  disabled={isSaving}
                                  onClick={() =>
                                    updateTopicStatus(
                                      lecture.id,
                                      lecture.status ===
                                        "published"
                                        ? "draft"
                                        : "published"
                                    )
                                  }
                                >
                                  {lecture.status ===
                                  "published"
                                    ? "📝 مسودة"
                                    : "🚀 نشر"}
                                </button>

                                <button
                                  type="button"
                                  className="academy-secondary"
                                  disabled={isSaving}
                                  onClick={() =>
                                    openTopicEditor(
                                      lecture.id
                                    )
                                  }
                                >
                                  ✏️ تعديل
                                </button>

                                <button
                                  type="button"
                                  className="academy-danger"
                                  disabled={isSaving}
                                  onClick={() =>
                                    deleteTopic(
                                      lecture.id
                                    )
                                  }
                                >
                                  🗑 حذف
                                </button>
                              </div>
                            </div>
                          )
                        )}

                        {selectedCourseBags.map(
                          (bag) => (
                            <div
                              key={bag.id}
                              className="academy-course-material-row"
                            >
                              <div>
                                <strong>
                                  📚 {bag.title}
                                </strong>
                                <small>
                                  {bag.description ||
                                    "حقيبة تدريبية."}
                                </small>
                              </div>

                              <div
                                style={{
                                  display: "flex",
                                  gap: 7,
                                  flexWrap: "wrap",
                                  alignItems: "center",
                                }}
                              >
                                <span className="academy-badge green">
                                  ملف
                                </span>

                                <span
                                  className={`academy-badge ${
                                    bag.status ===
                                    "published"
                                      ? "green"
                                      : "muted"
                                  }`}
                                >
                                  {statusLabel(
                                    bag.status
                                  )}
                                </span>

                                <button
                                  type="button"
                                  className={
                                    bag.status ===
                                    "published"
                                      ? "academy-secondary"
                                      : "academy-primary"
                                  }
                                  disabled={isSaving}
                                  onClick={() =>
                                    updateTopicStatus(
                                      bag.id,
                                      bag.status ===
                                        "published"
                                        ? "draft"
                                        : "published"
                                    )
                                  }
                                >
                                  {bag.status ===
                                  "published"
                                    ? "📝 مسودة"
                                    : "🚀 نشر"}
                                </button>

                                <button
                                  type="button"
                                  className="academy-secondary"
                                  disabled={isSaving}
                                  onClick={() =>
                                    openTopicEditor(
                                      bag.id
                                    )
                                  }
                                >
                                  ✏️ تعديل
                                </button>

                                <button
                                  type="button"
                                  className="academy-danger"
                                  disabled={isSaving}
                                  onClick={() =>
                                    deleteTopic(
                                      bag.id
                                    )
                                  }
                                >
                                  🗑 حذف
                                </button>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="academy-empty">
                  يُرجى اختيار دورة من الأعلى لعرض
                  وإضافة محاضراتها وحقيبتها.
                </div>
              )}
            </>
          )}
        </div>
      ) : null}

      {tab === "content" ? (
        <form
          className="academy-card"
          onSubmit={createTopic}
        >
          <h2>
            ✨ إضافة موضوع تعليمي
          </h2>
          <p className="academy-card-lead">
            مثال: RSI ويكون داخله أربع
            أجزاء، PDF، صورة ملخصة وأسئلة
            وأجوبة.
          </p>

          <div className="academy-grid">
            <label className="academy-field">
              <span>عنوان الموضوع *</span>
              <input
                className="academy-input"
                name="title"
                placeholder="شرح مؤشر RSI"
                required
              />
            </label>

            <label className="academy-field">
              <span>القسم</span>
              <select
                className="academy-select"
                name="category"
                defaultValue="quick_lesson"
              >
                <option value="quick_lesson">
                  ⚡ شرح مبسط
                </option>
                <option value="course_lesson">
                  🎓 درس داخل دورة
                </option>
                <option value="recording">
                  🎥 تسجيل
                </option>
                <option value="training_bag">
                  📚 حقيبة تدريبية
                </option>
                <option value="visual_summary">
                  🖼️ ملخص بصري
                </option>
                <option value="live_session">
                  🔴 جلسة مباشرة
                </option>
                <option value="attachment">
                  📎 ملحق
                </option>
                <option value="other">
                  أخرى
                </option>
              </select>
            </label>

            <label className="academy-field">
              <span>الدورة / المستوى</span>
              <select
                className="academy-select"
                name="course_id"
                defaultValue=""
              >
                <option value="">
                  محتوى مستقل / مفتوح
                </option>
                {initialCourses.map(
                  (course) => (
                    <option
                      key={course.id}
                      value={course.id}
                    >
                      {course.title}
                    </option>
                  )
                )}
              </select>
            </label>

            <label className="academy-field">
              <span>قسم داخل الدورة</span>
              <select
                className="academy-select"
                name="section_id"
                defaultValue=""
              >
                <option value="">
                  بدون قسم فرعي
                </option>
                {initialSections.map(
                  (section) => (
                    <option
                      key={section.id}
                      value={section.id}
                    >
                      {
                        courseMap.get(
                          section.course_id
                        )?.title
                      }{" "}
                      — {section.title}
                    </option>
                  )
                )}
              </select>
            </label>

            <label className="academy-field">
              <span>المستوى</span>
              <select
                className="academy-select"
                name="difficulty"
                defaultValue="beginner"
              >
                <option value="beginner">
                  🟢 مبتدئ
                </option>
                <option value="intermediate">
                  🟡 متوسط
                </option>
                <option value="advanced">
                  🔴 متقدم
                </option>
              </select>
            </label>

            <label className="academy-field">
              <span>
                المدة الإجمالية التقريبية
              </span>
              <input
                className="academy-input"
                name="estimated_minutes"
                type="number"
                min="0"
                placeholder="30"
              />
            </label>

            <label className="academy-field">
              <span>صلاحية الموضوع</span>
              <select
                className="academy-select"
                name="access_type"
                defaultValue="open"
              >
                <option value="open">
                  🔓 مفتوح للمشتركات
                </option>
                <option value="course">
                  🔒 يتبع صلاحية الدورة
                </option>
              </select>
            </label>

            <label className="academy-field">
              <span>حالة النشر</span>
              <select
                className="academy-select"
                name="status"
                defaultValue="published"
              >
                <option value="published">
                  🚀 نشر الآن
                </option>
                <option value="draft">
                  📝 حفظ كمسودة
                </option>
                <option value="hidden">
                  🙈 مخفي
                </option>
              </select>
            </label>

            <label className="academy-field">
              <span>الترتيب</span>
              <input
                className="academy-input"
                name="sort_order"
                type="number"
                defaultValue="0"
              />
            </label>

            <div className="academy-field">
              <FilePicker
                label="🖼️ صورة الغلاف"
                accept="image/*"
                selection={topicCover}
                onChange={setTopicCover}
                hint="معاينة فورية مع زر ✕ لإزالة الصورة قبل الحفظ."
              />
            </div>

            <label className="academy-field full">
              <span>وصف الموضوع</span>
              <textarea
                className="academy-textarea"
                name="description"
                placeholder="مثال: شرح مؤشر RSI وأهميته ومناطق التشبع وكيفية استخدامه..."
              />
            </label>
          </div>

          <div
            className="academy-card"
            style={{ marginTop: 16 }}
          >
            <h3>
              🎬 أول عنصر داخل الموضوع
            </h3>
            <p className="academy-card-lead">
              يمكنك إنشاء الموضوع مع أول
              فيديو أو PDF أو صورة أو رابط،
              ثم إضافة بقية الأجزاء من تبويب
              «إضافة جزء / مرفق».
            </p>

            <div className="academy-grid">
              <label className="academy-field">
                <span>نوع المحتوى</span>
                <select
                  className="academy-select"
                  value={contentType}
                  onChange={(event) =>
                    setContentType(
                      event.target.value
                    )
                  }
                >
                  <option value="video">
                    🎥 فيديو / رابط تسجيل
                  </option>
                  <option value="youtube">
                    ▶️ YouTube
                  </option>
                  <option value="zoom_recording">
                    🎬 تسجيل Zoom
                  </option>
                  <option value="pdf">
                    📄 PDF
                  </option>
                  <option value="image">
                    🖼️ صورة
                  </option>
                  <option value="link">
                    🔗 رابط
                  </option>
                  <option value="qa">
                    ❓ أسئلة وأجوبة
                  </option>
                  <option value="live_zoom">
                    🔴 Zoom مباشر
                  </option>
                  <option value="live_youtube">
                    🔴 YouTube Live
                  </option>
                  <option value="file">
                    📎 ملف
                  </option>
                </select>
              </label>

              <label className="academy-field">
                <span>عنوان العنصر</span>
                <input
                  className="academy-input"
                  name="item_title"
                  placeholder="الجزء الأول: ما هو RSI؟"
                />
              </label>

              {isExternalType ? (
                <label className="academy-field full">
                  <span>
                    رابط الفيديو / Zoom /
                    YouTube
                  </span>
                  <input
                    className="academy-input"
                    name="external_url"
                    type="url"
                    placeholder="https://..."
                  />
                </label>
              ) : null}

              {needsMainFile ? (
                <div className="academy-field full">
                  <FilePicker
                    label={
                      contentType === "pdf"
                        ? "📄 رفع ملف PDF"
                        : contentType ===
                          "image"
                        ? "🖼️ رفع الصورة"
                        : "📎 رفع الملف"
                    }
                    accept={mainAccept}
                    selection={mainFile}
                    onChange={setMainFile}
                    hint="بعد الرفع يظهر اسم الملف أو معاينة الصورة ويمكن إزالته قبل الحفظ."
                  />
                </div>
              ) : null}

              <label className="academy-field">
                <span>مدة هذا الجزء بالدقائق</span>
                <input
                  className="academy-input"
                  name="duration_minutes"
                  type="number"
                  min="0"
                  placeholder="8"
                />
              </label>

              {(contentType ===
                "live_zoom" ||
                contentType ===
                  "live_youtube") ? (
                <>
                  <label className="academy-field">
                    <span>
                      موعد الجلسة
                    </span>
                    <input
                      className="academy-input"
                      name="scheduled_at"
                      type="datetime-local"
                    />
                  </label>

                  <label className="academy-field">
                    <span>
                      كود / كلمة مرور الجلسة
                    </span>
                    <input
                      className="academy-input"
                      name="meeting_code"
                      placeholder="اختياري"
                    />
                  </label>
                </>
              ) : null}

              <label className="academy-field full">
                <span>وصف العنصر</span>
                <textarea
                  className="academy-textarea"
                  name="item_description"
                  placeholder="شرح مختصر لهذا الجزء أو الملف..."
                />
              </label>
            </div>
          </div>

          {uploadStatus ? (
            <div className="academy-progress-message">
              {uploadStatus}
            </div>
          ) : null}

          <div className="academy-actions">
            <button
              type="submit"
              className="academy-primary"
              disabled={isSaving}
            >
              {isSaving
                ? uploadStatus ||
                  "جاري الحفظ..."
                : "🚀 حفظ / نشر المحتوى"}
            </button>
          </div>
        </form>
      ) : null}

      {tab === "part" ? (
        <form
          className="academy-card"
          onSubmit={addPart}
        >
          <h2>
            📎 إضافة جزء أو مرفق لموضوع
          </h2>
          <p className="academy-card-lead">
            هنا يُضاف الجزء الثاني والثالث
            والرابع، PDF مساعد، صورة ملخصة،
            أسئلة وأجوبة أو جلسة مباشرة إلى
            موضوع موجود مثل RSI.
          </p>

          {initialTopics.length === 0 ? (
            <div className="academy-empty">
              يُرجى إنشاء موضوع أولًا قبل إضافة
              الأجزاء.
            </div>
          ) : (
            <>
              <div className="academy-grid">
                <label className="academy-field">
                  <span>الموضوع *</span>
                  <select
                    className="academy-select"
                    name="topic_id"
                    required
                    defaultValue=""
                  >
                    <option value="" disabled>
                      — اختيار الموضوع —
                    </option>
                    {initialTopics.map(
                      (topic) => (
                        <option
                          key={topic.id}
                          value={topic.id}
                        >
                          {topic.title}
                        </option>
                      )
                    )}
                  </select>
                </label>

                <label className="academy-field">
                  <span>نوع الجزء</span>
                  <select
                    className="academy-select"
                    value={
                      partContentType
                    }
                    onChange={(event) =>
                      setPartContentType(
                        event.target.value
                      )
                    }
                  >
                    <option value="video">
                      🎥 فيديو / رابط تسجيل
                    </option>
                    <option value="youtube">
                      ▶️ YouTube
                    </option>
                    <option value="zoom_recording">
                      🎬 تسجيل Zoom
                    </option>
                    <option value="pdf">
                      📄 PDF
                    </option>
                    <option value="image">
                      🖼️ صورة
                    </option>
                    <option value="link">
                      🔗 رابط
                    </option>
                    <option value="qa">
                      ❓ أسئلة وأجوبة
                    </option>
                    <option value="live_zoom">
                      🔴 Zoom مباشر
                    </option>
                    <option value="live_youtube">
                      🔴 YouTube Live
                    </option>
                    <option value="file">
                      📎 ملف
                    </option>
                  </select>
                </label>

                <label className="academy-field">
                  <span>عنوان الجزء *</span>
                  <input
                    className="academy-input"
                    name="title"
                    placeholder="الجزء الثاني: التشبع الشرائي والبيعي"
                    required
                  />
                </label>

                <label className="academy-field">
                  <span>الترتيب</span>
                  <input
                    className="academy-input"
                    name="sort_order"
                    type="number"
                    min="0"
                    defaultValue="1"
                  />
                </label>

                {isPartExternalType ? (
                  <label className="academy-field full">
                    <span>
                      الرابط الخارجي
                    </span>
                    <input
                      className="academy-input"
                      name="external_url"
                      type="url"
                      placeholder="https://..."
                    />
                  </label>
                ) : null}

                {needsPartFile ? (
                  <div className="academy-field full">
                    <FilePicker
                      label={
                        partContentType ===
                        "pdf"
                          ? "📄 رفع PDF"
                          : partContentType ===
                            "image"
                          ? "🖼️ رفع الصورة"
                          : "📎 رفع الملف"
                      }
                      accept={partAccept}
                      selection={partFile}
                      onChange={setPartFile}
                      hint="معاينة الصورة أو اسم الملف يظهر فورًا، ويمكن إزالته بزر ✕."
                    />
                  </div>
                ) : null}

                <label className="academy-field">
                  <span>مدة الجزء بالدقائق</span>
                  <input
                    className="academy-input"
                    name="duration_minutes"
                    type="number"
                    min="0"
                    placeholder="7"
                  />
                </label>

                {(partContentType ===
                  "live_zoom" ||
                  partContentType ===
                    "live_youtube") ? (
                  <>
                    <label className="academy-field">
                      <span>
                        موعد الجلسة
                      </span>
                      <input
                        className="academy-input"
                        name="scheduled_at"
                        type="datetime-local"
                      />
                    </label>

                    <label className="academy-field">
                      <span>
                        كود / كلمة المرور
                      </span>
                      <input
                        className="academy-input"
                        name="meeting_code"
                        placeholder="اختياري"
                      />
                    </label>
                  </>
                ) : null}

                <label className="academy-field">
                  <span>الحالة</span>
                  <select
                    className="academy-select"
                    name="status"
                    defaultValue="published"
                  >
                    <option value="published">
                      منشور
                    </option>
                    <option value="draft">
                      مسودة
                    </option>
                    <option value="hidden">
                      مخفي
                    </option>
                  </select>
                </label>

                <label className="academy-field full">
                  <span>الوصف</span>
                  <textarea
                    className="academy-textarea"
                    name="description"
                    placeholder="وصف مختصر للجزء..."
                  />
                </label>
              </div>

              {uploadStatus ? (
                <div className="academy-progress-message">
                  {uploadStatus}
                </div>
              ) : null}

              <div className="academy-actions">
                <button
                  type="submit"
                  className="academy-primary"
                  disabled={isSaving}
                >
                  {isSaving
                    ? uploadStatus ||
                      "جاري الحفظ..."
                    : "➕ إضافة الجزء"}
                </button>
              </div>
            </>
          )}
        </form>
      ) : null}
    </section>
  );
}
