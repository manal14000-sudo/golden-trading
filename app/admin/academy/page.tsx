import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { AcademyAdminManager } from "@/components/academy-admin-manager";

export default async function AcademyAdminPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(
      "خطأ قراءة ملف الإدارة: " +
        profileError.message
    );
  }

  if (!profile) {
    throw new Error(
      "لم يتم العثور على ملف الإدارة."
    );
  }

  if (profile.role !== "admin") {
    redirect("/dashboard");
  }

  const [
    coursesResult,
    sectionsResult,
    topicsResult,
    contentResult,
    membersResult,
    courseAccessResult,
  ] = await Promise.all([
    supabase
      .from("academy_courses")
      .select(`
        id,
        title,
        description,
        cover_image_url,
        course_type,
        access_type,
        status,
        sort_order,
        created_at,
        updated_at,
        price_basic,
        price_basic_before,
        price_gold,
        price_gold_before,
        is_free,
        course_details
      `)
      .order("sort_order", {
        ascending: true,
      })
      .order("created_at", {
        ascending: false,
      }),

    supabase
      .from("academy_sections")
      .select(`
        id,
        course_id,
        title,
        description,
        sort_order,
        status,
        created_at
      `)
      .order("sort_order", {
        ascending: true,
      })
      .order("created_at", {
        ascending: true,
      }),

    supabase
      .from("academy_topics")
      .select(`
        id,
        course_id,
        section_id,
        title,
        description,
        cover_image_url,
        category,
        difficulty,
        estimated_minutes,
        access_type,
        status,
        sort_order,
        published_at,
        created_at,
        updated_at
      `)
      .order("sort_order", {
        ascending: true,
      })
      .order("created_at", {
        ascending: false,
      }),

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
        created_at,
        updated_at
      `)
      .order("sort_order", {
        ascending: true,
      })
      .order("created_at", {
        ascending: true,
      }),

    supabase
      .from("profiles")
      .select(`
        id,
        full_name,
        role,
        membership_status,
        subscription_status
      `)
      .neq("role", "admin")
      .order("full_name", {
        ascending: true,
        nullsFirst: false,
      }),

    supabase
      .from("academy_course_access")
      .select(`
        id,
        user_id,
        course_id,
        is_active,
        granted_at,
        expires_at
      `)
      .order("granted_at", {
        ascending: false,
      }),
  ]);

  if (coursesResult.error) {
    throw new Error(
      "تعذر قراءة الدورات: " +
        coursesResult.error.message
    );
  }

  if (sectionsResult.error) {
    throw new Error(
      "تعذر قراءة أقسام الأكاديمية: " +
        sectionsResult.error.message
    );
  }

  if (topicsResult.error) {
    throw new Error(
      "تعذر قراءة موضوعات الأكاديمية: " +
        topicsResult.error.message
    );
  }

  if (contentResult.error) {
    throw new Error(
      "تعذر قراءة محتوى الأكاديمية: " +
        contentResult.error.message
    );
  }

  if (membersResult.error) {
    throw new Error(
      "تعذر قراءة أعضاء الأكاديمية: " +
        membersResult.error.message
    );
  }

  if (courseAccessResult.error) {
    throw new Error(
      "تعذر قراءة صلاحيات الدورات: " +
        courseAccessResult.error.message
    );
  }

  const liveImagePaths = Array.from(
    new Set(
      (contentResult.data || [])
        .map((item) => item.live_image_path)
        .filter(
          (path): path is string =>
            Boolean(path)
        )
    )
  );

  const liveImageUrlMap =
    new Map<string, string>();

  if (liveImagePaths.length > 0) {
    const { data: signedLiveImages } =
      await supabase.storage
        .from("academy-files")
        .createSignedUrls(
          liveImagePaths,
          60 * 60
        );

    (signedLiveImages || []).forEach(
      (item, index) => {
        if (
          item?.signedUrl &&
          liveImagePaths[index]
        ) {
          liveImageUrlMap.set(
            liveImagePaths[index],
            item.signedUrl
          );
        }
      }
    );
  }

  const contentItemsWithLiveImages =
    (contentResult.data || []).map(
      (item) => ({
        ...item,
        live_image_url:
          item.live_image_path
            ? liveImageUrlMap.get(
                item.live_image_path
              ) || null
            : null,
      })
    );

  // صور أغلفة الدورات: الصور الجاهزة في الموقع تبدأ بـ "/"، والباقي من التخزين.
  const courseCoverPaths = Array.from(
    new Set(
      (coursesResult.data || [])
        .map((course) => course.cover_image_url)
        .filter(
          (path): path is string =>
            Boolean(path) && !path.startsWith("/")
        )
    )
  );

  const courseCoverUrlMap =
    new Map<string, string>();

  if (courseCoverPaths.length > 0) {
    const { data: signedCovers } =
      await supabase.storage
        .from("academy-files")
        .createSignedUrls(
          courseCoverPaths,
          60 * 60
        );

    (signedCovers || []).forEach(
      (item, index) => {
        if (
          item?.signedUrl &&
          courseCoverPaths[index]
        ) {
          courseCoverUrlMap.set(
            courseCoverPaths[index],
            item.signedUrl
          );
        }
      }
    );
  }

  const coursesWithCovers = (
    coursesResult.data || []
  ).map((course) => ({
    ...course,
    cover_url: course.cover_image_url
      ? course.cover_image_url.startsWith("/")
        ? course.cover_image_url
        : courseCoverUrlMap.get(
            course.cover_image_url
          ) || null
      : null,
  }));

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "الإدارة"
      }
      role="admin"
    >
      <AcademyAdminManager
        userId={user.id}
        initialCourses={
          coursesWithCovers
        }
        initialSections={
          sectionsResult.data || []
        }
        initialTopics={
          topicsResult.data || []
        }
        initialContentItems={
          contentItemsWithLiveImages
        }
        initialMembers={
          membersResult.data || []
        }
        initialCourseAccess={
          courseAccessResult.data || []
        }
      />
    </AppShell>
  );
}
