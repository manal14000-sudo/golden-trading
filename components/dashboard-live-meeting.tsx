"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type LiveMeeting = {
  id: string;
  title: string | null;
  description: string | null;
  external_url: string | null;
  scheduled_at: string | null;
  meeting_code: string | null;
  status: string;
  content_type: string;
  live_kind: string | null;
  live_state: string | null;
  live_started_at: string | null;
  live_ended_at: string | null;
  live_image_path: string | null;
  live_image_url: string | null;
};

type Props = {
  initialItems: LiveMeeting[];
};

const supabase = createClient();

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

function formatLiveDate(value: string | null) {
  if (!value) {
    return "سيتم إعلان الموعد قريبًا";
  }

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
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }
  ).format(date);
}

function pickVisibleMeeting(items: LiveMeeting[]) {
  const liveNow =
    items.find(
      (item) =>
        item.status === "published" &&
        item.live_state === "live"
    ) || null;

  if (liveNow) {
    return liveNow;
  }

  const now = Date.now();

  const upcoming = items
    .filter((item) => {
      if (item.status !== "published") {
        return false;
      }

      const state =
        item.live_state || "scheduled";

      if (state !== "scheduled") {
        return false;
      }

      if (!item.scheduled_at) {
        return true;
      }

      return (
        new Date(item.scheduled_at).getTime() >=
        now
      );
    })
    .sort((a, b) => {
      const aTime = a.scheduled_at
        ? new Date(a.scheduled_at).getTime()
        : Number.MAX_SAFE_INTEGER;

      const bTime = b.scheduled_at
        ? new Date(b.scheduled_at).getTime()
        : Number.MAX_SAFE_INTEGER;

      return aTime - bTime;
    })[0];

  return upcoming || null;
}

export function DashboardLiveMeeting({
  initialItems,
}: Props) {
  const [items, setItems] =
    useState<LiveMeeting[]>(initialItems);

  const [isRefreshing, setIsRefreshing] =
    useState(false);

  const [expandedImageUrl, setExpandedImageUrl] =
    useState<string | null>(null);

  const meeting = useMemo(
    () => pickVisibleMeeting(items),
    [items]
  );

  async function refreshMeetings() {
    if (isRefreshing) return;

    setIsRefreshing(true);

    try {
      const { data, error } = await supabase
        .from("academy_content_items")
        .select(
          "id, title, description, external_url, scheduled_at, meeting_code, status, content_type, live_kind, live_state, live_started_at, live_ended_at, live_image_path"
        )
        .in("content_type", [
          "live_zoom",
          "live_youtube",
        ])
        .eq("status", "published")
        .order("scheduled_at", {
          ascending: true,
          nullsFirst: false,
        })
        .limit(20);

      if (!error && data) {
        const imagePaths =
          Array.from(
            new Set(
              data
                .map(
                  (item) =>
                    item.live_image_path
                )
                .filter(
                  (path): path is string =>
                    Boolean(path)
                )
            )
          );

        const imageUrlMap =
          new Map<string, string>();

        if (imagePaths.length > 0) {
          const {
            data: signedImages,
          } = await supabase.storage
            .from("academy-files")
            .createSignedUrls(
              imagePaths,
              60 * 60
            );

          (signedImages || []).forEach(
            (signedItem, index) => {
              if (
                signedItem?.signedUrl &&
                imagePaths[index]
              ) {
                imageUrlMap.set(
                  imagePaths[index],
                  signedItem.signedUrl
                );
              }
            }
          );
        }

        setItems(
          data.map((item) => ({
            ...item,
            live_image_url:
              item.live_image_path
                ? imageUrlMap.get(
                    item.live_image_path
                  ) || null
                : null,
          }))
        );
      }
    } finally {
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    const channel = supabase
      .channel(
        "dashboard-academy-live-meetings"
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "academy_content_items",
        },
        () => {
          void refreshMeetings();
        }
      )
      .subscribe();

    const interval = window.setInterval(
      () => {
        void refreshMeetings();
      },
      30000
    );

    const handleFocus = () => {
      void refreshMeetings();
    };

    const handleVisibility = () => {
      if (
        document.visibilityState === "visible"
      ) {
        void refreshMeetings();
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
      window.clearInterval(interval);
      window.removeEventListener(
        "focus",
        handleFocus
      );
      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const state =
    meeting?.live_state || "scheduled";

  return (
    <div
      className={`member-live-card ${
        state === "live"
          ? "is-live"
          : "is-upcoming"
      }`}
      dir="rtl"
    >
      <style>{`
        .member-live-card {
          min-height: 235px;
          padding: 15px;
          border-radius: 15px;
          border: 1px solid rgba(216,170,25,.30);
          background:
            radial-gradient(
              circle at 90% 8%,
              rgba(216,170,25,.075),
              transparent 35%
            ),
            linear-gradient(
              180deg,
              rgba(22,24,29,.98),
              rgba(14,16,20,.98)
            );
          box-sizing: border-box;
          transition:
            border-color .2s ease,
            box-shadow .2s ease,
            background .2s ease;
        }

        .member-live-card.is-live {
          border-color: rgba(255,89,99,.72);
          background:
            radial-gradient(
              circle at 90% 8%,
              rgba(185,35,45,.20),
              transparent 38%
            ),
            linear-gradient(
              180deg,
              #1d1518,
              #100f13
            );
          box-shadow:
            0 0 0 1px rgba(255,89,99,.08),
            0 0 28px rgba(185,35,45,.15);
        }

        .member-live-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
        }

        .member-live-head h3 {
          margin: 0;
          color: #f4d35e;
          font-size: 16px;
          font-weight: 1000;
        }

        .member-live-card.is-live
        .member-live-head h3 {
          color: #ff8a92;
        }

        .member-live-status {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 6px 10px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 1000;
        }

        .member-live-status.upcoming {
          color: #f4d35e;
          border:
            1px solid rgba(244,211,94,.30);
          background:
            rgba(216,170,25,.07);
        }

        .member-live-status.live {
          color: #fff;
          border:
            1px solid rgba(255,115,123,.72);
          background: #a92f38;
          box-shadow:
            0 0 0 0 rgba(255,78,89,.44);
          animation:
            memberLivePulse 1.45s ease-out
            infinite;
        }

        @keyframes memberLivePulse {
          0% {
            box-shadow:
              0 0 0 0
              rgba(255,78,89,.44);
          }
          70% {
            box-shadow:
              0 0 0 10px
              rgba(255,78,89,0);
          }
          100% {
            box-shadow:
              0 0 0 0
              rgba(255,78,89,0);
          }
        }

        .member-live-title {
          margin-top: 14px;
          color: #fff;
          font-size: 17px;
          font-weight: 1000;
          line-height: 1.6;
        }

        .member-live-date {
          margin-top: 10px;
          color: #f4d35e;
          font-size: 14px;
          font-weight: 1000;
          line-height: 1.7;
        }

        .member-live-body {
          margin-top: 10px;
          color: #d8d9dd;
          line-height: 1.7;
          font-size: 13px;
        }

        .member-live-kind {
          display: inline-flex;
          margin-top: 11px;
          padding: 5px 9px;
          border-radius: 999px;
          border:
            1px solid rgba(244,211,94,.20);
          color: #d8bd67;
          background:
            rgba(216,170,25,.05);
          font-size: 11px;
          font-weight: 900;
        }

        .member-live-code {
          margin-top: 10px;
          padding: 8px 10px;
          border-radius: 9px;
          border:
            1px solid rgba(255,255,255,.08);
          background:
            rgba(255,255,255,.035);
          color: #e7e9ed;
          font-size: 11px;
          font-weight: 900;
          line-height: 1.6;
        }

        .member-live-link {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 42px;
          margin-top: 13px;
          padding: 9px 14px;
          border-radius: 10px;
          border: 1px solid #ff737b;
          background:
            linear-gradient(
              135deg,
              #912831,
              #bf3943
            );
          color: #fff;
          text-decoration: none;
          font-size: 13px;
          font-weight: 1000;
          transition:
            transform .12s ease,
            filter .18s ease;
        }

        .member-live-link:hover {
          transform: translateY(-1px);
          filter: brightness(1.12);
        }

        .member-live-locked {
          margin-top: 12px;
          color: #9ba0aa;
          font-size: 12px;
          line-height: 1.7;
        }

        .member-live-empty {
          margin-top: 16px;
          color: #8e949e;
          font-size: 13px;
          line-height: 1.7;
        }

        .member-live-image-button {
          display: block;
          width: 100%;
          margin-top: 12px;
          padding: 0;
          border: 0;
          border-radius: 12px;
          overflow: hidden;
          background: #090a0d;
          cursor: zoom-in;
        }

        .member-live-image {
          display: block;
          width: 100%;
          max-height: 240px;
          object-fit: cover;
          border:
            1px solid rgba(244,211,94,.25);
          border-radius: 12px;
          transition:
            transform .18s ease,
            filter .18s ease;
        }

        .member-live-image-button:hover
        .member-live-image {
          transform: scale(1.01);
          filter: brightness(1.06);
        }

        .member-live-image-hint {
          display: block;
          padding: 7px 10px;
          color: #aeb3bc;
          font-size: 10px;
          font-weight: 800;
        }

        .member-image-modal {
          position: fixed;
          inset: 0;
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: rgba(0,0,0,.90);
          backdrop-filter: blur(5px);
        }

        .member-image-modal-card {
          position: relative;
          width: min(1100px,96vw);
          max-height: 92vh;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .member-image-modal-card img {
          display: block;
          max-width: 100%;
          max-height: 88vh;
          object-fit: contain;
          border-radius: 14px;
          border:
            1px solid rgba(244,211,94,.32);
          box-shadow:
            0 20px 60px rgba(0,0,0,.55);
        }

        .member-image-modal-close {
          position: absolute;
          top: -12px;
          left: -12px;
          width: 42px;
          height: 42px;
          border-radius: 999px;
          border:
            1px solid rgba(255,255,255,.25);
          background: #17191e;
          color: #fff;
          font-size: 20px;
          font-weight: 1000;
          cursor: pointer;
        }
      `}</style>

      <div className="member-live-head">
        <h3>📡 اللقاءات المباشرة</h3>

        {meeting ? (
          <span
            className={`member-live-status ${
              state === "live"
                ? "live"
                : "upcoming"
            }`}
          >
            {state === "live"
              ? "🔴 مباشر الآن"
              : "📅 لقاء قادم"}
          </span>
        ) : null}
      </div>

      {meeting ? (
        <>
          <div className="member-live-title">
            {meeting.title ||
              "لقاء مباشر"}
          </div>

          <div className="member-live-date">
            🗓️{" "}
            {formatLiveDate(
              meeting.scheduled_at
            )}
          </div>

          {meeting.description ? (
            <div className="member-live-body">
              {meeting.description}
            </div>
          ) : null}

          <span className="member-live-kind">
            {liveKindLabel(
              meeting.live_kind
            )}
          </span>

          {meeting.live_image_url ? (
            <button
              type="button"
              className="member-live-image-button"
              onClick={() =>
                setExpandedImageUrl(
                  meeting.live_image_url
                )
              }
              title="عرض الصورة بحجم كبير"
            >
              <img
                className="member-live-image"
                src={meeting.live_image_url}
                alt={`أهداف ${meeting.title || "اللقاء"}`}
              />
              <span className="member-live-image-hint">
                🔍 اضغط على الصورة لعرضها بحجم كبير
              </span>
            </button>
          ) : null}

          {state === "live" &&
          meeting.meeting_code ? (
            <div className="member-live-code">
              🔐 كود / كلمة المرور:{" "}
              {meeting.meeting_code}
            </div>
          ) : null}

          {state === "live" &&
          meeting.external_url ? (
            <a
              className="member-live-link"
              href={meeting.external_url}
              target="_blank"
              rel="noreferrer"
            >
              🔴 دخول اللقاء الآن
            </a>
          ) : (
            <div className="member-live-locked">
              🔒 رابط الدخول يظهر عند بدء
              اللقاء وتفعيله.
            </div>
          )}
        </>
      ) : (
        <div className="member-live-empty">
          لا يوجد لقاء مباشر أو موعد قادم
          حاليًا.
        </div>
      )}

      {expandedImageUrl ? (
        <div
          className="member-image-modal"
          role="dialog"
          aria-modal="true"
          aria-label="عرض صورة أهداف اللقاء"
          onClick={() =>
            setExpandedImageUrl(null)
          }
        >
          <div
            className="member-image-modal-card"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <button
              type="button"
              className="member-image-modal-close"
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
    </div>
  );
}
