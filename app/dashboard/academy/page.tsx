import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { AcademyTraineeClient } from "@/components/academy-trainee-client";

export default async function AcademyPage({
  searchParams,
}: {
  searchParams?: Promise<{ locked?: string }>;
}) {
  const lockedNotice =
    (await searchParams)?.locked === "1";

  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, role, subscription_status, membership_status")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error("خطأ قراءة ملف المستخدم: " + profileError.message);
  }

  if (!profile) {
    throw new Error("لم يتم العثور على ملف المستخدم.");
  }

  if (profile.role === "admin") {
    redirect("/admin");
  }

  const membershipStatus = profile.membership_status || "pending";
  const subscriptionStatus = profile.subscription_status || "inactive";

  if (
    membershipStatus !== "approved" ||
    subscriptionStatus !== "active"
  ) {
    await supabase.auth.signOut();

    const reason =
      membershipStatus === "pending"
        ? "pending"
        : membershipStatus === "rejected"
        ? "rejected"
        : membershipStatus === "suspended"
        ? "suspended"
        : "inactive";

    redirect(`/login?membership=${reason}`);
  }

  const [
    coursesResult,
    topicsResult,
    contentItemsResult,
    accessResult,
    progressResult,
  ] = await Promise.all([
    supabase
      .from("academy_courses")
      .select("id,title,description,cover_image_url,course_type,access_type,status,sort_order,created_at,price_basic,price_basic_before,price_gold,price_gold_before,is_free,course_details")
      .eq("status", "published")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false }),

    supabase
      .from("academy_topics")
      .select("id,course_id,section_id,title,description,cover_image_url,category,difficulty,estimated_minutes,access_type,status,sort_order,published_at,created_at")
      .eq("status", "published")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false }),

    supabase
      .from("academy_content_items")
      .select(`
        id,
        topic_id,
        title,
        description,
        content_type,
        external_url,
        storage_path,
        file_name,
        mime_type,
        file_size,
        thumbnail_url,
        duration_minutes,
        scheduled_at,
        meeting_code,
        live_kind,
        live_state,
        live_started_at,
        live_ended_at,
        live_image_path,
        sort_order,
        status,
        created_at
      `)
      .eq("status", "published")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),

    supabase
      .from("academy_course_access")
      .select("course_id,is_active,expires_at")
      .eq("user_id", user.id)
      .eq("is_active", true),

    supabase
      .from("academy_progress")
      .select("id,topic_id,content_item_id,progress_status,progress_percent,first_opened_at,last_opened_at,completed_at,updated_at")
      .eq("user_id", user.id),
  ]);

  if (coursesResult.error) {
    throw new Error("تعذر قراءة الدورات: " + coursesResult.error.message);
  }
  if (topicsResult.error) {
    throw new Error("تعذر قراءة موضوعات الأكاديمية: " + topicsResult.error.message);
  }
  if (contentItemsResult.error) {
    throw new Error("تعذر قراءة محتوى الأكاديمية: " + contentItemsResult.error.message);
  }
  if (accessResult.error) {
    throw new Error("تعذر قراءة صلاحيات الدورات: " + accessResult.error.message);
  }
  if (progressResult.error) {
    throw new Error("تعذر قراءة التقدم: " + progressResult.error.message);
  }

  const now = Date.now();
  const activeCourseIds = new Set(
    (accessResult.data || [])
      .filter((item) => !item.expires_at || new Date(item.expires_at).getTime() > now)
      .map((item) => item.course_id)
  );

  const courses = (coursesResult.data || []).map((course) => ({
    ...course,
    has_access:
      course.access_type === "open" ||
      activeCourseIds.has(course.id),
  }));

  const visibleTopics = (topicsResult.data || []).filter((topic) => {
    if (!topic.course_id) return true;

    const course = courses.find((item) => item.id === topic.course_id);
    if (!course) return false;

    return topic.access_type === "open" || course.has_access;
  });

  const visibleTopicIds = new Set(visibleTopics.map((topic) => topic.id));

  const visibleContentItems = (contentItemsResult.data || []).filter((item) =>
    visibleTopicIds.has(item.topic_id)
  );

  const privatePaths = Array.from(
    new Set(
      [
        ...courses.map((course) => course.cover_image_url),
        ...visibleTopics.map((topic) => topic.cover_image_url),
        ...visibleContentItems.map((item) => item.storage_path),
        ...visibleContentItems.map((item) => item.live_image_path),
      ].filter(
        (path): path is string =>
          Boolean(path) && !path.startsWith("/")
      )
    )
  );

  const signedUrlMap = new Map<string, string>();

  if (privatePaths.length > 0) {
    const { data: signedData } = await supabase.storage
      .from("academy-files")
      .createSignedUrls(privatePaths, 60 * 60);

    (signedData || []).forEach((item, index) => {
      if (item?.signedUrl && privatePaths[index]) {
        signedUrlMap.set(privatePaths[index], item.signedUrl);
      }
    });
  }

  return (
    <AppShell
      name={profile.full_name || user.email || "عضو"}
      role="trainee"
    >
      {lockedNotice ? (
        <div
          role="status"
          style={{
            margin: "0 0 16px",
            padding: "14px 18px",
            borderRadius: 14,
            border: "1px solid rgba(190,150,255,.35)",
            background: "rgba(150,100,235,.08)",
            color: "#e6d6ff",
            fontWeight: 800,
            lineHeight: 1.8,
          }}
        >
          🔒 هذا القسم غير متاح في عضوية الدورات.
          <br />
          <span style={{ fontWeight: 600, opacity: 0.85 }}>
            للترقية إلى عضوية المنصة الكاملة تواصلوا مع الإدارة.
          </span>
        </div>
      ) : null}

      <AcademyTraineeClient
        userId={user.id}
        courses={courses.map((course) => ({
          ...course,
          cover_url: course.cover_image_url
            ? course.cover_image_url.startsWith("/")
              ? course.cover_image_url
              : signedUrlMap.get(course.cover_image_url) || null
            : null,
        }))}
        topics={visibleTopics.map((topic) => ({
          ...topic,
          cover_url: topic.cover_image_url
            ? signedUrlMap.get(topic.cover_image_url) || null
            : null,
        }))}
        contentItems={visibleContentItems.map((item) => ({
          ...item,
          signed_url: item.storage_path
            ? signedUrlMap.get(item.storage_path) || null
            : null,
          live_image_url:
            item.live_image_path
              ? signedUrlMap.get(
                  item.live_image_path
                ) || null
              : null,
        }))}
        initialProgress={progressResult.data || []}
      />
    </AppShell>
  );
}
