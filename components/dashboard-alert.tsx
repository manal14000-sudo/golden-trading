"use client";

import Link from "next/link";
import { createBrowserClient } from "@supabase/ssr";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

export type PlatformAlertItem = {
  id: string;
  symbol: string | null;
  alert_type: string;
  title: string | null;
  message: string;
  price: number | null;
  status: string;
  publish_to_platform: boolean;
  created_at: string;
  published_at: string | null;
};

type DashboardAlertProps = {
  initialAlerts: PlatformAlertItem[];
  href: string;
  hrefLabel?: string;
};

function alertTypeLabel(type: string) {
  switch (type) {
    case "entry":
      return "🟢 دخول";
    case "target1":
      return "🎯 الهدف الأول";
    case "target2":
      return "🎯 الهدف الثاني";
    case "target3":
      return "🏆 الهدف الثالث";
    case "exit":
      return "🟠 خروج";
    case "stop_loss":
      return "🛑 وقف خسارة";
    case "watch":
      return "👀 مراقبة";
    case "support_zone":
      return "🟢 منطقة دعم";
    case "resistance_zone":
      return "🔴 منطقة مقاومة";
    case "average_adjustment":
      return "⚖️ تعديل المتوسط";
    case "custom":
      return "🔔 تنبيه مخصص";
    default:
      return "🔔 تنبيه";
  }
}

function alertTimeValue(
  alert: PlatformAlertItem
) {
  const value =
    alert.published_at ||
    alert.created_at;

  const time = new Date(
    value
  ).getTime();

  return Number.isNaN(time)
    ? 0
    : time;
}

function formatAlertDate(
  alert: PlatformAlertItem
) {
  const value =
    alert.published_at ||
    alert.created_at;

  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "ar-SA-u-ca-gregory",
    {
      timeZone: "Asia/Riyadh",
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }
  ).format(date);
}

function mergeAlerts(
  current: PlatformAlertItem[],
  incoming: PlatformAlertItem[]
) {
  const map = new Map<
    string,
    PlatformAlertItem
  >();

  for (const alert of current) {
    map.set(alert.id, alert);
  }

  for (const alert of incoming) {
    map.set(alert.id, alert);
  }

  return Array.from(
    map.values()
  )
    .filter(
      (alert) =>
        alert.status ===
          "published" &&
        alert.publish_to_platform ===
          true
    )
    .sort(
      (a, b) =>
        alertTimeValue(b) -
        alertTimeValue(a)
    )
    .slice(0, 50);
}

const DISMISSED_ALERTS_STORAGE_KEY =
  "golden-trading-dismissed-platform-alerts";

function readDismissedAlertIds() {
  if (
    typeof window === "undefined"
  ) {
    return new Set<string>();
  }

  try {
    const raw =
      window.localStorage.getItem(
        DISMISSED_ALERTS_STORAGE_KEY
      );

    if (!raw) {
      return new Set<string>();
    }

    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return new Set<string>();
    }

    return new Set(
      parsed
        .map((value) =>
          String(value || "").trim()
        )
        .filter(Boolean)
    );
  } catch (error) {
    console.error(
      "DISMISSED ALERTS READ ERROR:",
      error
    );

    return new Set<string>();
  }
}

function saveDismissedAlertIds(
  ids: Set<string>
) {
  if (
    typeof window === "undefined"
  ) {
    return;
  }

  try {
    const values =
      Array.from(ids).slice(-500);

    window.localStorage.setItem(
      DISMISSED_ALERTS_STORAGE_KEY,
      JSON.stringify(values)
    );
  } catch (error) {
    console.error(
      "DISMISSED ALERTS SAVE ERROR:",
      error
    );
  }
}

export function DashboardAlert({
  initialAlerts,
  href,
  hrefLabel = "عرض التنبيهات",
}: DashboardAlertProps) {
  const [alerts, setAlerts] =
    useState<PlatformAlertItem[]>(
      initialAlerts
    );

  const [
    dismissedIds,
    setDismissedIds,
  ] = useState<Set<string>>(
    new Set()
  );

  const [
    dismissedIdsReady,
    setDismissedIdsReady,
  ] = useState(false);


  const [
    alertsExpanded,
    setAlertsExpanded,
  ] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadDismissedIds() {
      /*
        نبدأ بالنسخة المحلية حتى نحافظ على
        الإغلاقات الموجودة على هذا الجهاز.
      */
      const localDismissed =
        readDismissedAlertIds();

      const combined =
        new Set<string>(
          localDismissed
        );

      try {
        const supabase =
          createBrowserClient(
            process.env
              .NEXT_PUBLIC_SUPABASE_URL!,
            process.env
              .NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
          );

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) {
          console.error(
            "DASHBOARD ALERT USER ERROR:",
            userError
          );
        }

        if (user) {
          /*
            المصدر الدائم هو Supabase المرتبط
            بحساب المستخدم، وليس الجهاز.
          */
          const {
            data: dismissedRows,
            error: dismissedError,
          } = await supabase
            .from("user_alert_dismissals")
            .select("alert_id")
            .eq("user_id", user.id);

          if (dismissedError) {
            console.error(
              "DASHBOARD ALERT DISMISSALS READ ERROR:",
              dismissedError
            );
          } else {
            for (
              const row of dismissedRows || []
            ) {
              const alertId =
                String(
                  row.alert_id || ""
                ).trim();

              if (alertId) {
                combined.add(alertId);
              }
            }
          }

          /*
            ترحيل أي إغلاقات قديمة كانت محفوظة
            محليًا فقط إلى Supabase، حتى لا تضيع
            عند حذف التطبيق لاحقًا.
          */
          if (
            localDismissed.size > 0
          ) {
            const rows =
              Array.from(
                localDismissed
              ).map((alertId) => ({
                user_id: user.id,
                alert_id: alertId,
                dismissed_at:
                  new Date().toISOString(),
              }));

            const {
              error: migrateError,
            } = await supabase
              .from(
                "user_alert_dismissals"
              )
              .upsert(rows, {
                onConflict:
                  "user_id,alert_id",
              });

            if (migrateError) {
              console.error(
                "DASHBOARD ALERT DISMISSALS MIGRATION ERROR:",
                migrateError
              );
            }
          }
        }
      } catch (error) {
        console.error(
          "DASHBOARD ALERT DISMISSALS LOAD ERROR:",
          error
        );
      }

      if (cancelled) {
        return;
      }

      saveDismissedAlertIds(
        combined
      );
      setDismissedIds(
        combined
      );
      setDismissedIdsReady(true);
    }

    loadDismissedIds();

    const handleStorage = (
      event: StorageEvent
    ) => {
      if (
        event.key ===
          DISMISSED_ALERTS_STORAGE_KEY ||
        event.key === null
      ) {
        loadDismissedIds();
      }
    };

    window.addEventListener(
      "storage",
      handleStorage
    );

    return () => {
      cancelled = true;

      window.removeEventListener(
        "storage",
        handleStorage
      );
    };
  }, []);

  useEffect(() => {
    setAlerts((current) =>
      mergeAlerts(
        current,
        initialAlerts
      )
    );
  }, [initialAlerts]);


  const fetchPublishedAlerts =
    useCallback(async () => {
      const supabase =
        createBrowserClient(
          process.env
            .NEXT_PUBLIC_SUPABASE_URL!,
          process.env
            .NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
        );

      const {
        data,
        error,
      } = await supabase
        .from("alerts")
        .select(
          "id, symbol, alert_type, title, message, price, status, publish_to_platform, published_at, created_at"
        )
        .eq(
          "status",
          "published"
        )
        .eq(
          "publish_to_platform",
          true
        )
        .order(
          "published_at",
          {
            ascending: false,
            nullsFirst: false,
          }
        )
        .order(
          "created_at",
          {
            ascending: false,
          }
        )
        .limit(50);

      if (
        error ||
        !data
      ) {
        return;
      }

      setAlerts((current) =>
        mergeAlerts(
          current,
          data as PlatformAlertItem[]
        )
      );
    }, []);

  useEffect(() => {
    const supabase =
      createBrowserClient(
        process.env
          .NEXT_PUBLIC_SUPABASE_URL!,
        process.env
          .NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      );

    fetchPublishedAlerts();

    const channel = supabase
      .channel(
        "platform-alerts-stack"
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "alerts",
        },
        (payload) => {
          if (
            payload.eventType ===
            "DELETE"
          ) {
            const oldRow =
              payload.old as {
                id?: string;
              };

            if (!oldRow?.id) {
              return;
            }

            setAlerts((current) =>
              current.filter(
                (item) =>
                  item.id !== oldRow.id
              )
            );

            return;
          }

          const row =
            payload.new as PlatformAlertItem;

          if (!row?.id) {
            return;
          }

          const shouldShow =
            row.status ===
              "published" &&
            row.publish_to_platform ===
              true;

          setAlerts((current) => {
            const withoutCurrent =
              current.filter(
                (item) =>
                  item.id !== row.id
              );

            if (!shouldShow) {
              return withoutCurrent;
            }

            return mergeAlerts(
              withoutCurrent,
              [row]
            );
          });
        }
      )
      .subscribe();

    const pollInterval =
      window.setInterval(
        () => {
          fetchPublishedAlerts();
        },
        5000
      );

    const handleFocus = () => {
      fetchPublishedAlerts();
    };

    const handleVisibility =
      () => {
        if (
          document.visibilityState ===
          "visible"
        ) {
          fetchPublishedAlerts();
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
      window.clearInterval(
        pollInterval
      );

      window.removeEventListener(
        "focus",
        handleFocus
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );

      supabase.removeChannel(
        channel
      );
    };
  }, [fetchPublishedAlerts]);

  const visibleAlerts =
    useMemo(
      () =>
        alerts.filter(
          (alert) =>
            alert.status ===
              "published" &&
            alert.publish_to_platform ===
              true &&
            !dismissedIds.has(
              alert.id
            )
        ),
      [
        alerts,
        dismissedIds,
      ]
    );

  const recentAlerts =
    visibleAlerts.slice(0, 5);

  const displayedAlerts =
    alertsExpanded
      ? recentAlerts
      : recentAlerts.slice(0, 1);

  /*
    إغلاق كل التنبيهات الظاهرة الآن مرة واحدة.
    التنبيهات الجديدة بعد ذلك تظهر عادي.
  */
  async function dismissAllAlerts() {
    const ids = visibleAlerts
      .map((alert) => String(alert.id || "").trim())
      .filter(Boolean);
    if (!ids.length) return;

    setDismissedIds((current) => {
      const next = new Set(current);
      ids.forEach((id) => next.add(id));
      saveDismissedAlertIds(next);
      return next;
    });
    setAlertsExpanded(false);

    try {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      );
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const now = new Date().toISOString();
      const { error } = await supabase.from("user_alert_dismissals").upsert(
        ids.map((id) => ({ user_id: user.id, alert_id: id, dismissed_at: now })),
        { onConflict: "user_id,alert_id" }
      );
      if (error) console.error("DASHBOARD ALERT DISMISS ALL SAVE ERROR:", error);
    } catch (error) {
      console.error("DASHBOARD ALERT DISMISS ALL ERROR:", error);
    }
  }

  async function dismissAlert(
    alertId: string
  ) {
    const normalizedAlertId =
      String(alertId || "").trim();

    if (!normalizedAlertId) {
      return;
    }

    /*
      نخفي البنر فورًا ونحفظه محليًا.
    */
    setDismissedIds(
      (current) => {
        const next =
          new Set(current);

        next.add(
          normalizedAlertId
        );

        saveDismissedAlertIds(
          next
        );

        return next;
      }
    );

    /*
      ثم نحفظ الإغلاق على حساب المستخدم
      في Supabase، حتى يبقى مخفيًا بعد
      حذف التطبيق وإعادة تثبيته أو عند
      استخدام جهاز آخر.
    */
    try {
      const supabase =
        createBrowserClient(
          process.env
            .NEXT_PUBLIC_SUPABASE_URL!,
          process.env
            .NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
        );

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (
        userError ||
        !user
      ) {
        console.error(
          "DASHBOARD ALERT DISMISS USER ERROR:",
          userError
        );
        return;
      }

      const {
        error,
      } = await supabase
        .from(
          "user_alert_dismissals"
        )
        .upsert(
          {
            user_id: user.id,
            alert_id:
              normalizedAlertId,
            dismissed_at:
              new Date().toISOString(),
          },
          {
            onConflict:
              "user_id,alert_id",
          }
        );

      if (error) {
        console.error(
          "DASHBOARD ALERT DISMISS SAVE ERROR:",
          error
        );
      }
    } catch (error) {
      console.error(
        "DASHBOARD ALERT DISMISS ERROR:",
        error
      );
    }
  }

  if (
    !dismissedIdsReady ||
    visibleAlerts.length === 0
  ) {
    return null;
  }

  return (
    <div className="platform-alert-stack">
      {displayedAlerts.map(
        (alert, index) => (
          <div
            key={alert.id}
            className="platform-alert-banner"
            role="alert"
          >
            <div
              className="platform-alert-icon"
              aria-hidden="true"
            >
              🔴
            </div>

            <div className="platform-alert-content">
              <div className="platform-alert-heading">
                <strong>
                  {alert.title ||
                    "تنبيه عاجل"}
                </strong>

                <span className="platform-alert-type">
                  {alertTypeLabel(
                    alert.alert_type
                  )}
                </span>
              </div>

              <div className="platform-alert-message">
                {alert.symbol ? (
                  <span className="platform-alert-symbol">
                    {alert.symbol}
                  </span>
                ) : null}

                <span>
                  {alert.message}
                </span>

                {alert.price !==
                  null &&
                alert.price !==
                  undefined ? (
                  <span className="platform-alert-price">
                    السعر:{" "}
                    {alert.price}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="platform-alert-side">
              {index === 0 && visibleAlerts.length > 1 ? (
                <button
                  type="button"
                  className="platform-alert-close-all"
                  onClick={dismissAllAlerts}
                  title="إغلاق كل التنبيهات الحالية، والتنبيهات الجديدة تظهر عادي"
                >
                  ✕ إغلاق جميع التنبيهات ({visibleAlerts.length})
                </button>
              ) : null}

              <span className="platform-alert-date">
                {formatAlertDate(alert)}
              </span>

              <div className="platform-alert-actions">
                <Link
                  href={href}
                  className="platform-alert-link"
                >
                  {hrefLabel}
                </Link>

                <button
                  type="button"
                  className="platform-alert-close"
                  onClick={() =>
                    dismissAlert(
                      alert.id
                    )
                  }
                  aria-label="إغلاق التنبيه"
                  title="إغلاق التنبيه"
                >
                  ×
                </button>
              </div>
            </div>
          </div>
        )
      )}

      {recentAlerts.length > 1 ? (
        <div className="platform-alert-toolbar">
          <button
            type="button"
            className="platform-alert-toggle"
            onClick={() =>
              setAlertsExpanded(
                (current) => !current
              )
            }
            aria-expanded={alertsExpanded}
          >
            {alertsExpanded
              ? "إخفاء التنبيهات السابقة"
              : "عرض آخر 5 تنبيهات"}
          </button>

          <span className="platform-alert-count">
            {visibleAlerts.length} تنبيهات حديثة
          </span>
        </div>
      ) : null}

      <style jsx>{`
        .platform-alert-stack {
          display: grid;
          gap: 9px;
        }

        .platform-alert-close-all {
          align-self: flex-end;
          min-height: 30px;
          padding: 4px 12px;
          border-radius: 999px;
          border: 1px solid rgba(255, 140, 140, .6);
          background: rgba(255, 80, 80, .14);
          color: #ffd0d0;
          font-family: inherit;
          font-size: 12.5px;
          font-weight: 900;
          cursor: pointer;
          white-space: nowrap;
        }

        .platform-alert-close-all:hover {
          background: rgba(255, 80, 80, .28);
          color: #fff;
        }

        .platform-alert-banner {
          display: grid;
          grid-template-columns:
            auto minmax(0, 1fr) auto;
          align-items: center;
          gap: 12px;
          min-height: 64px;
          padding: 12px 14px;
          box-sizing: border-box;
          border-radius: 14px;
          border:
            1px solid
            rgba(255, 92, 92, .55);
          background:
            linear-gradient(
              90deg,
              rgba(91, 24, 29, .96),
              rgba(48, 17, 21, .96)
            );
          box-shadow:
            0 12px 28px
              rgba(0,0,0,.20),
            inset 0 0 22px
              rgba(255,75,75,.035);
          animation:
            platformAlertIn
            .24s ease-out;
        }

        @keyframes platformAlertIn {
          from {
            opacity: 0;
            transform:
              translateY(-6px);
          }

          to {
            opacity: 1;
            transform:
              translateY(0);
          }
        }

        .platform-alert-icon {
          font-size: 20px;
          line-height: 1;
        }

        .platform-alert-content {
          min-width: 0;
        }

        .platform-alert-heading {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          margin-bottom: 5px;
          min-width: 0;
        }

        .platform-alert-heading strong {
          color: #ff8b92;
          font-size: 15px;
          font-weight: 1000;
        }

        .platform-alert-type {
          padding: 3px 7px;
          border-radius: 999px;
          color: #ffd9dc;
          background:
            rgba(255,255,255,.06);
          border:
            1px solid
            rgba(255,255,255,.10);
          font-size: 10px;
          font-weight: 900;
        }

        .platform-alert-side {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          justify-content: center;
          gap: 9px;
          min-width: max-content;
          justify-self: start;
          align-self: center;
        }

        .platform-alert-date {
          display: block;
          width: 100%;
          color: #9fa4ad;
          font-size: 10px;
          font-weight: 900;
          line-height: 1.6;
          white-space: nowrap;
          text-align: left;
          direction: rtl;
        }

        .platform-alert-message {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          color: #fff2f2;
          font-size: 13px;
          font-weight: 850;
          line-height: 1.7;
        }

        .platform-alert-symbol {
          color: #fff;
          font-weight: 1000;
          direction: ltr;
        }

        .platform-alert-price {
          color: #ffd1d5;
          font-weight: 1000;
        }

        .platform-alert-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-top: 2px;
        }

        .platform-alert-link {
          color: #f4d35e;
          text-decoration: none;
          font-size: 11px;
          font-weight: 1000;
          white-space: nowrap;
          padding: 7px 10px;
          border-radius: 8px;
          border:
            1px solid
            rgba(244,211,94,.30);
          background:
            rgba(216,170,25,.065);
          transition:
            background .18s ease,
            border-color .18s ease,
            transform .12s ease;
        }

        .platform-alert-link:hover {
          background:
            rgba(216,170,25,.13);
          border-color:
            rgba(244,211,94,.62);
          transform:
            translateY(-1px);
        }

        .platform-alert-close {
          width: 34px;
          height: 34px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 9px;
          border:
            1px solid
            rgba(255,130,137,.36);
          background:
            rgba(255,255,255,.04);
          color: #ffb0b5;
          font-size: 22px;
          line-height: 1;
          cursor: pointer;
          transition:
            background .18s ease,
            color .18s ease,
            transform .12s ease;
        }

        .platform-alert-close:hover {
          background:
            rgba(255,100,110,.12);
          color: #fff;
        }

        .platform-alert-close:active {
          transform:
            scale(.94);
        }

        .platform-alert-toolbar {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          gap: 10px;
          flex-wrap: wrap;
          padding: 2px 4px 0;
        }

        .platform-alert-toggle {
          appearance: none;
          border:
            1px solid
            rgba(244,211,94,.32);
          background:
            rgba(216,170,25,.07);
          color: #f4d35e;
          padding: 7px 11px;
          border-radius: 9px;
          font-size: 11px;
          font-weight: 1000;
          cursor: pointer;
          transition:
            background .18s ease,
            border-color .18s ease,
            transform .12s ease;
        }

        .platform-alert-toggle:hover {
          background:
            rgba(216,170,25,.14);
          border-color:
            rgba(244,211,94,.62);
          transform:
            translateY(-1px);
        }

        .platform-alert-count {
          color: #aeb3bb;
          font-size: 11px;
          font-weight: 900;
        }

        @media (max-width: 700px) {
          .platform-alert-banner {
            grid-template-columns:
              auto minmax(0, 1fr);
            align-items: start;
          }

          .platform-alert-side {
            grid-column: 1 / -1;
            width: 100%;
            min-width: 0;
            flex-direction: row;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
          }

          .platform-alert-date {
            width: auto;
            white-space: normal;
          }

          .platform-alert-actions {
            margin-top: 0;
          }
        }
      `}</style>
    </div>
  );
}
