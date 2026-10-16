
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type JobKind =
  | "before_60"
  | "before_30"
  | "before_5"
  | "started"
  | "ended";

type NotificationJob = {
  id: string;
  meeting_id: string;
  kind: JobKind;
  due_at: string;
  scheduled_at_snapshot: string | null;
  event_at_snapshot: string | null;
  platform_sent: boolean;
  telegram_sent: boolean;
};

type Meeting = {
  id: string;
  topic_id: string;
  title: string | null;
  external_url: string | null;
  scheduled_at: string | null;
  status: string;
  content_type: string;
  live_state: string | null;
  live_started_at: string | null;
  live_ended_at: string | null;
};

type ResultStatus = "sent" | "retry" | "canceled";

function getDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Supabase server configuration is missing."
    );
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

type Database = ReturnType<typeof getDatabase>;

/**
 * Convert errors, including Supabase PostgrestError
 * objects, into readable diagnostic messages.
 */
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (error && typeof error === "object") {
    const details = error as Record<string, unknown>;

    try {
      return JSON.stringify({
        code: details.code ?? null,
        message: details.message ?? null,
        details: details.details ?? null,
        hint: details.hint ?? null,
      });
    } catch {
      return "Unable to serialize error details.";
    }
  }

  return String(error);
}

function sameTime(
  first: string | null,
  second: string | null
): boolean {
  if (!first || !second) {
    return first === second;
  }

  return (
    new Date(first).getTime() ===
    new Date(second).getTime()
  );
}

function formatSaudiDate(value: string | null): string {
  if (!value) {
    return "غير محدد";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "غير محدد";
  }

  return new Intl.DateTimeFormat(
    "ar-SA-u-ca-gregory-nu-latn",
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

function buildMessage(meeting: Meeting, kind: JobKind) {
  const title = meeting.title?.trim() || "لقاء مباشر";

  const date = formatSaudiDate(meeting.scheduled_at);

  const link = meeting.external_url?.trim() || "";

  let heading = "";
  let details = "";
  let includeLink = false;

  switch (kind) {
    case "before_60":
      heading = "⏰ تذكير: بقيت ساعة على اللقاء";
      details =
        "يسعدنا مشاركتكم في اللقاء القادم. نرجو الاستعداد للموعد.";
      break;

    case "before_30":
      heading = "⏰ تذكير: بقي نصف ساعة على اللقاء";
      details =
        "اقترب موعد اللقاء المباشر. نرحب بحضور الجميع.";
      break;

    case "before_5":
      heading = "🚨 بقيت 5 دقائق على اللقاء";
      details =
        "اللقاء على وشك البدء، ويمكن للجميع الاستعداد للانضمام.";
      includeLink = true;
      break;

    case "started":
      heading = "🔴 البث المباشر الآن";
      details =
        "بدأ البث المباشر الآن، ويمكن للجميع الانضمام عبر الرابط التالي.";
      includeLink = true;
      break;

    case "ended":
      heading = "🌷 شكرًا لجميع المشاركين في اللقاء";
      details =
        "انتهى اللقاء المباشر. شكرًا لجميع المشاركين على الحضور والتفاعل، ونتطلع إلى لقائكم مجددًا.";
      break;
  }

  const lines = [
    heading,
    "",
    `📚 ${title}`,
  ];

  if (kind !== "ended") {
    lines.push(`📅 الموعد: ${date}`);
  }

  lines.push("", details);

  if (includeLink && link) {
    lines.push(
      "",
      "🔗 رابط الانضمام:",
      link
    );
  }

  lines.push(
    "",
    "✨ منصة التداول الذهبي"
  );

  return {
    title: heading,
    text: lines.join("\n"),
  };
}

function isJobStillValid(
  job: NotificationJob,
  meeting: Meeting
): boolean {
  if (meeting.status !== "published") {
    return false;
  }

  if (
    !["live_zoom", "live_youtube"].includes(
      meeting.content_type
    )
  ) {
    return false;
  }

  const state = meeting.live_state || "scheduled";

  if (
    job.kind === "before_60" ||
    job.kind === "before_30" ||
    job.kind === "before_5"
  ) {
    if (state !== "scheduled") {
      return false;
    }

    if (
      !sameTime(
        meeting.scheduled_at,
        job.scheduled_at_snapshot
      )
    ) {
      return false;
    }

    if (
      !meeting.scheduled_at ||
      new Date(meeting.scheduled_at).getTime() <= Date.now()
    ) {
      return false;
    }

    const delay =
      Date.now() - new Date(job.due_at).getTime();

    return delay >= 0 && delay <= 3 * 60 * 1000;
  }

  if (job.kind === "started") {
    return (
      state === "live" &&
      (
        !job.event_at_snapshot ||
        sameTime(
          meeting.live_started_at,
          job.event_at_snapshot
        )
      )
    );
  }

  if (job.kind === "ended") {
    return (
      state === "ended" &&
      (
        !job.event_at_snapshot ||
        sameTime(
          meeting.live_ended_at,
          job.event_at_snapshot
        )
      )
    );
  }

  return false;
}

async function cancelJob(
  db: Database,
  jobId: string,
  reason: string
) {
  const { error } = await db
    .from("live_meeting_notification_jobs")
    .update({
      status: "canceled",
      claimed_until: null,
      last_error: reason,
    })
    .eq("id", jobId)
    .eq("status", "processing");

  if (error) {
    throw new Error(
      `Cancel job failed: ${getErrorMessage(error)}`
    );
  }
}

async function finishJob(
  db: Database,
  jobId: string,
  platformSent: boolean,
  telegramSent: boolean,
  errorMessage: string | null
) {
  const { error } = await db.rpc(
    "finish_live_meeting_job",
    {
      p_job_id: jobId,
      p_platform_sent: platformSent,
      p_telegram_sent: telegramSent,
      p_error: errorMessage,
    }
  );

  if (error) {
    throw new Error(
      `Finish job failed: ${getErrorMessage(error)}`
    );
  }
}

async function sendPlatformAlert(
  db: Database,
  job: NotificationJob,
  title: string,
  message: string
) {
  const {
    data: admin,
    error: adminError,
  } = await db
    .from("profiles")
    .select("id")
    .eq("role", "admin")
    .limit(1)
    .maybeSingle();

  if (adminError) {
    throw new Error(
      `Admin profile query failed: ${
        getErrorMessage(adminError)
      }`
    );
  }

  if (!admin) {
    throw new Error(
      "No admin profile available for alert creation."
    );
  }

  const { error: insertError } = await db
    .from("alerts")
    .upsert(
      {
        live_notification_job_id: job.id,
        symbol: null,
        alert_type: "custom",
        title,
        message,
        price: null,
        source: "manual",
        status: "published",
        publish_to_platform: true,
        publish_to_telegram: false,
        created_by: admin.id,
        published_at: new Date().toISOString(),
      },
      {
        onConflict: "live_notification_job_id",
        ignoreDuplicates: true,
      }
    );

  if (insertError) {
    throw new Error(
      `Platform alert error: ${
        getErrorMessage(insertError)
      }`
    );
  }
}

async function sendTelegram(text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    throw new Error(
      "Telegram configuration is missing."
    );
  }

  const response = await fetch(
    `https://api.telegram.org/bot${token}/sendMessage`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    }
  );

  const result = await response
    .json()
    .catch(() => null);

  if (!response.ok || !result?.ok) {
    throw new Error(
      result?.description ||
      `Telegram delivery failed: HTTP ${response.status}`
    );
  }
}

async function processJob(
  db: Database,
  job: NotificationJob
): Promise<ResultStatus> {
  let platformSent = job.platform_sent;
  let telegramSent = job.telegram_sent;

  try {
    const {
      data: meeting,
      error: meetingError,
    } = await db
      .from("academy_content_items")
      .select(
        [
          "id",
          "topic_id",
          "title",
          "external_url",
          "scheduled_at",
          "status",
          "content_type",
          "live_state",
          "live_started_at",
          "live_ended_at",
        ].join(",")
      )
      .eq("id", job.meeting_id)
      .maybeSingle();

    if (meetingError) {
      throw new Error(
        `Meeting query failed: ${
          getErrorMessage(meetingError)
        }`
      );
    }

    if (!meeting) {
      await cancelJob(
        db,
        job.id,
        "Meeting not found."
      );

      return "canceled";
    }

    const liveMeeting = meeting as unknown as Meeting;

    const {
      data: topic,
      error: topicError,
    } = await db
      .from("academy_topics")
      .select("access_type")
      .eq("id", liveMeeting.topic_id)
      .maybeSingle();

    if (topicError) {
      throw new Error(
        `Topic query failed: ${
          getErrorMessage(topicError)
        }`
      );
    }

    if (
      topic?.access_type !== "open" ||
      !isJobStillValid(job, liveMeeting)
    ) {
      await cancelJob(
        db,
        job.id,
        "Meeting changed or access is restricted."
      );

      return "canceled";
    }

    // Require a valid HTTPS link for join notifications.
    if (
      job.kind === "before_5" ||
      job.kind === "started"
    ) {
      try {
        const url = new URL(
          liveMeeting.external_url || ""
        );

        if (url.protocol !== "https:") {
          throw new Error("HTTPS required");
        }
      } catch {
        throw new Error(
          "A valid HTTPS meeting link is required."
        );
      }
    }

    const notification = buildMessage(
      liveMeeting,
      job.kind
    );

    // Send the platform notification once per job.
    if (!platformSent) {
      await sendPlatformAlert(
        db,
        job,
        notification.title,
        notification.text
      );

      platformSent = true;
    }

    // Recheck the meeting before Telegram delivery.
    const {
      data: latestMeeting,
      error: latestError,
    } = await db
      .from("academy_content_items")
      .select(
        [
          "id",
          "topic_id",
          "title",
          "external_url",
          "scheduled_at",
          "status",
          "content_type",
          "live_state",
          "live_started_at",
          "live_ended_at",
        ].join(",")
      )
      .eq("id", job.meeting_id)
      .maybeSingle();

    if (latestError) {
      throw new Error(
        `Meeting recheck failed: ${
          getErrorMessage(latestError)
        }`
      );
    }

    if (
      !latestMeeting ||
      !isJobStillValid(
        job,
        latestMeeting as unknown as Meeting
      )
    ) {
      await cancelJob(
        db,
        job.id,
        "Meeting changed before Telegram delivery."
      );

      return "canceled";
    }

    if (!telegramSent) {
      await sendTelegram(notification.text);
      telegramSent = true;
    }

    await finishJob(
      db,
      job.id,
      platformSent,
      telegramSent,
      null
    );

    return "sent";
  } catch (error) {
    const message = getErrorMessage(error);

    console.error(
      "LIVE MEETING NOTIFICATION ERROR:",
      {
        jobId: job.id,
        kind: job.kind,
        message,
      }
    );

    await finishJob(
      db,
      job.id,
      platformSent,
      telegramSent,
      message
    );

    return "retry";
  }
}

export async function POST(request: NextRequest) {
  const expectedSecret =
    process.env.LIVE_CRON_SECRET;

  const authorization =
    request.headers.get("authorization");

  if (
    !expectedSecret ||
    authorization !== `Bearer ${expectedSecret}`
  ) {
    return NextResponse.json(
      {
        ok: false,
        error: "Unauthorized",
      },
      {
        status: 401,
      }
    );
  }

  try {
    const db = getDatabase();

    const {
      data,
      error,
    } = await db.rpc(
      "claim_live_meeting_jobs",
      {
        p_limit: 5,
      }
    );

    if (error) {
      throw new Error(
        `Claim jobs failed: ${
          getErrorMessage(error)
        }`
      );
    }

    const jobs =
      (data || []) as NotificationJob[];

    const summary = {
      claimed: jobs.length,
      sent: 0,
      retry: 0,
      canceled: 0,
    };

    for (const job of jobs) {
      const result = await processJob(db, job);
      summary[result] += 1;
    }

    return NextResponse.json({
      ok: true,
      ...summary,
    });
  } catch (error) {
    console.error(
      "LIVE CRON ERROR:",
      getErrorMessage(error)
    );

    return NextResponse.json(
      {
        ok: false,
        error:
          "Live notification processing failed.",
      },
      {
        status: 500,
      }
    );
  }
}
