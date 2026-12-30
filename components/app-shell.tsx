"use client";

import Link from "next/link";
import { BackArrow } from "@/components/back-arrow";
import { usePathname, useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import {
  useEffect,
  useState,
} from "react";

import { LogoutButton } from "./logout-button";
import { TopbarCalendar } from "./topbar-calendar";
import { TopbarEarnings } from "./earnings-board";
import { NewCorner, NewTag } from "./new-tag";
import { EconomicNewsPopup } from "./economic-news-popup";
import { MarketDirectionReminder } from "./market-direction-reminder";
import { CalendarReviewReminder } from "./calendar-review-reminder";
import { EliteReviewReminder } from "./elite-review-reminder";
import { AdminNotificationsBell } from "./admin-notifications-bell";
import { MemberNotificationsBell } from "./member-notifications-bell";
import { ImageLightbox } from "./image-lightbox";
import { emitPlatformAlert } from "./ui-effects";
import { RealtimeAutoRefresh } from "./realtime-auto-refresh";
import { InstallAppButton } from "./install-app-button";
import { CoverReplay } from "./cover-replay";
import { FreePeriodNotice } from "./free-period-notice";
import { RenewalReminder } from "./renewal-reminder";
import { LOCK_FROM_KEY, isLockActive, isPaidActive } from "@/lib/membership/lock";

type Props = {
  name: string;
  role: "trainee" | "admin";
  children: React.ReactNode;
  previewMode?: boolean;
};

type NavItem = {
  key: string;
  href: string;
  icon: string;
  label: string;
};

type SectionKey =
  | "trading"
  | "alerts"
  | "watchlist"
  | "zones"
  | "lights"
  | "academy"
  | "magazine";

type SectionBadgeCounts =
  Record<SectionKey, number>;

const TRACKED_SECTION_KEYS: SectionKey[] = [
  "trading",
  "alerts",
  "watchlist",
  "zones",
  "lights",
  "academy",
  "magazine",
];

const EMPTY_SECTION_BADGES: SectionBadgeCounts = {
  trading: 0,
  alerts: 0,
  watchlist: 0,
  zones: 0,
  lights: 0,
  academy: 0,
  magazine: 0,
};

const NAV_SECTION_MAP: Record<string, SectionKey | undefined> = {
  "admin-trading": "trading",
  "admin-stocks": "trading",
  "admin-trades": "trading",
  "admin-alerts": "alerts",
  "admin-watchlist": "watchlist",
  "admin-zones": "zones",
  "admin-insights": "lights",
  "admin-academy": "academy",
  "admin-magazine": "magazine",

  "trainee-trading": "trading",
  "trainee-stocks": "trading",
  "trainee-alerts": "alerts",
  "trainee-watchlist": "watchlist",
  "trainee-zones": "zones",
  "trainee-insights": "lights",
  "trainee-academy": "academy",
  "trainee-magazine": "magazine",
};

type GlobalPlatformAlert = {
  id: string;
  symbol: string | null;
  alert_type: string | null;
  title: string | null;
  message: string | null;
  price: number | null;
  tradingview_payload: {
    target_price?: string | number | null;
  } | null;
  status: string | null;
  publish_to_platform: boolean | null;
  published_at: string | null;
  created_at: string | null;
};

/*
 * معرّفات التنبيهات التي ظهرت للمستخدم في هذه الجلسة.
 * أول تحميل يُسجَّل بصمت، وأي تنبيه جديد بعده يشغّل الصوت والمؤثر.
 */
let seenPlatformAlertIds: Set<string> | null = null;

function notifyNewPlatformAlerts(
  alerts: GlobalPlatformAlert[]
) {
  const ids = alerts
    .map((alert) => String(alert?.id || ""))
    .filter(Boolean);

  if (!seenPlatformAlertIds) {
    seenPlatformAlertIds = new Set(ids);
    return;
  }

  const fresh = alerts.filter(
    (alert) =>
      alert?.id &&
      !seenPlatformAlertIds!.has(String(alert.id))
  );

  for (const id of ids) {
    seenPlatformAlertIds.add(id);
  }

  if (fresh.length > 0) {
    // صوت واحد للدفعة، للأحدث
    emitPlatformAlert({
      alertType: fresh[0].alert_type,
      title: fresh[0].title,
    });
  }
}

const UI_THEME_STORAGE_KEY =
  "golden-trading-ui-theme";

const SIDEBAR_COLLAPSED_STORAGE_KEY =
  "golden-trading-sidebar-collapsed";

const DISMISSED_ALERTS_STORAGE_KEY =
  "golden-trading-dismissed-platform-alerts";

function getDismissedAlertsStorageKey(
  userId: string
) {
  return `${DISMISSED_ALERTS_STORAGE_KEY}:${userId}`;
}

function readLocalDismissedAlerts(
  userId: string
) {
  if (typeof window === "undefined") {
    return new Set<string>();
  }

  try {
    const raw = window.localStorage.getItem(
      getDismissedAlertsStorageKey(userId)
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
  } catch {
    return new Set<string>();
  }
}

function saveLocalDismissedAlerts(
  userId: string,
  ids: Set<string>
) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(
      getDismissedAlertsStorageKey(userId),
      JSON.stringify(Array.from(ids))
    );
  } catch {
    // Ignore localStorage errors.
  }
}

function addLocalDismissedAlert(
  userId: string,
  alertId: string
) {
  const ids =
    readLocalDismissedAlerts(userId);

  ids.add(alertId);

  saveLocalDismissedAlerts(
    userId,
    ids
  );
}

function resolveActiveItem(
  pathname: string,
  isAdmin: boolean
) {
  const routes: Array<[string, string]> =
    isAdmin
      ? [
          ["admin-trading", "/admin/trading"],
          ["admin-stocks", "/admin/stocks"],
          ["admin-trades", "/admin/manage-trades"],
          ["admin-members", "/admin/members"],
          ["admin-zones", "/admin/manage-zones"],
          ["admin-watchlist", "/admin/manage-watchlist"],
          ["admin-magazine", "/admin/manage-magazine"],
          ["admin-insights", "/admin/manage-lights"],
          ["admin-alerts", "/admin/manage-alerts"],
          ["admin-tradingview", "/admin/tradingview-tools"],
          ["admin-academy", "/admin/academy"],
          ["admin-favorites", "/admin/favorites"],
          ["admin-elite", "/admin/elite-companies"],
          ["admin-sharia", "/admin/sharia-filter"],
          ["admin-sites", "/admin/sites"],
          ["admin-archive", "/admin/archive"],
          ["admin-attachments", "/admin/attachments"],
          ["admin-reports", "/admin/reports"],
          ["admin-settings", "/admin/settings"],
        ]
      : [
          ["trainee-trading", "/dashboard/trading"],
          ["trainee-stocks", "/dashboard/stocks"],
          ["trainee-watchlist", "/dashboard/watchlist"],
          ["trainee-zones", "/dashboard/zones"],
          ["trainee-alerts", "/dashboard/alerts"],
          ["trainee-insights", "/dashboard/lights"],
          ["trainee-academy", "/dashboard/academy"],
          ["trainee-magazine", "/dashboard/magazine"],
          ["trainee-favorites", "/dashboard/favorites"],
          ["trainee-elite", "/dashboard/elite-companies"],
          ["trainee-sharia", "/dashboard/sharia-filter"],
          ["trainee-sites", "/dashboard/sites"],
          ["trainee-attachments", "/dashboard/attachments"],
          ["trainee-archive", "/dashboard/archive"],
          ["trainee-settings", "/dashboard/settings"],
        ];

  for (const [key, href] of routes) {
    if (
      pathname === href ||
      pathname.startsWith(`${href}/`)
    ) {
      return key;
    }
  }

  return isAdmin
    ? "admin-home"
    : "trainee-home";
}

const adminItems: NavItem[] = [
  {
    key: "admin-home",
    href: "/admin",
    icon: "⌂",
    label: "لوحة المدربة",
  },
  {
    key: "admin-trading",
    href: "/admin/trading",
    icon: "📜",
    label: "الأوبشن",
  },
  {
    key: "admin-stocks",
    href: "/admin/stocks",
    icon: "📈",
    label: "الأسهم",
  },
  {
    key: "admin-trades",
    href: "/admin/manage-trades",
    icon: "🚀",
    label: "إدارة الصفقات",
  },
  {
    key: "admin-watchlist",
    href: "/admin/manage-watchlist",
    icon: "👀",
    label: "إدارة المراقبة",
  },
  {
    key: "admin-zones",
    href: "/admin/manage-zones",
    icon: "📍",
    label: "إدارة المناطق",
  },
  {
    key: "admin-alerts",
    href: "/admin/manage-alerts",
    icon: "🔔",
    label: "إرسال التنبيهات",
  },
  {
    key: "admin-tradingview",
    href: "/admin/tradingview-tools",
    icon: "🧩",
    label: "TradingView",
  },
  {
    key: "admin-insights",
    href: "/admin/manage-lights",
    icon: "✨",
    label: "إدارة الإضاءات",
  },
  {
    key: "admin-academy",
    href: "/admin/academy",
    icon: "🎓",
    label: "إدارة الأكاديمية",
  },
  {
    key: "admin-magazine",
    href: "/admin/manage-magazine",
    icon: "📰",
    label: "إدارة المجلة",
  },
  {
    key: "admin-attachments",
    href: "/admin/attachments",
    icon: "🧰",
    label: "الأدوات المساعدة",
  },
  {
    key: "admin-members",
    href: "/admin/members",
    icon: "👥",
    label: "الأعضاء",
  },
  {
    key: "admin-subscriptions",
    href: "/admin/subscriptions",
    icon: "💳",
    label: "إدارة الاشتراكات",
  },
  {
    key: "admin-favorites",
    href: "/admin/favorites",
    icon: "⭐",
    label: "المفضلة",
  },
  {
    key: "admin-elite",
    href: "/admin/elite-companies",
    icon: "🏆",
    label: "قائمة النخبة",
  },
  {
    key: "admin-sharia",
    href: "/admin/sharia-filter",
    icon: "☪️",
    label: "فلتر شرعية الأسهم",
  },
  {
    key: "admin-sites",
    href: "/admin/sites",
    icon: "🌐",
    label: "مواقع تهمك",
  },
  {
    key: "admin-archive",
    href: "/admin/archive",
    icon: "🗂️",
    label: "الأرشيف",
  },
  {
    key: "admin-reports",
    href: "/admin/reports",
    icon: "▰",
    label: "التقارير",
  },
  {
    key: "admin-settings",
    href: "/admin/settings",
    icon: "⚙️",
    label: "الإعدادات",
  },
];

const traineeItems: NavItem[] = [
  {
    key: "trainee-home",
    href: "/dashboard",
    icon: "⌂",
    label: "الرئيسية",
  },
  {
    key: "trainee-trading",
    href: "/dashboard/trading",
    icon: "📜",
    label: "الأوبشن",
  },
  {
    key: "trainee-stocks",
    href: "/dashboard/stocks",
    icon: "📈",
    label: "الأسهم",
  },
  {
    key: "trainee-watchlist",
    href: "/dashboard/watchlist",
    icon: "👀",
    label: "قائمة المراقبة",
  },
  {
    key: "trainee-zones",
    href: "/dashboard/zones",
    icon: "📍",
    label: "المناطق",
  },
  {
    key: "trainee-alerts",
    href: "/dashboard/alerts",
    icon: "🔔",
    label: "التنبيهات",
  },
  {
    key: "trainee-insights",
    href: "/dashboard/lights",
    icon: "✨",
    label: "الإضاءات",
  },
  {
    key: "trainee-academy",
    href: "/dashboard/academy",
    icon: "🎓",
    label: "الأكاديمية",
  },
  {
    key: "trainee-magazine",
    href: "/dashboard/magazine",
    icon: "📰",
    label: "المجلة",
  },
  {
    key: "trainee-favorites",
    href: "/dashboard/favorites",
    icon: "⭐",
    label: "المفضلة",
  },
  {
    key: "trainee-elite",
    href: "/dashboard/elite-companies",
    icon: "🏆",
    label: "قائمة النخبة",
  },
  {
    key: "trainee-sharia",
    href: "/dashboard/sharia-filter",
    icon: "☪️",
    label: "فلتر شرعية الأسهم",
  },
  {
    key: "trainee-sites",
    href: "/dashboard/sites",
    icon: "🌐",
    label: "مواقع تهمك",
  },
  {
    key: "trainee-archive",
    href: "/dashboard/archive",
    icon: "🗂️",
    label: "الأرشيف",
  },
  {
    key: "trainee-attachments",
    href: "/dashboard/attachments",
    icon: "🧰",
    label: "الأدوات المساعدة",
  },
  {
    key: "trainee-membership",
    href: "/dashboard/membership",
    icon: "💎",
    label: "عضويتي والاشتراك",
  },
  {
    key: "trainee-settings",
    href: "/dashboard/settings",
    icon: "⚙️",
    label: "الإعدادات",
  },
];

function formatGlobalAlertDateTime(
  value: string | null | undefined
) {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return {
    date: new Intl.DateTimeFormat(
      "ar-SA-u-ca-gregory-nu-latn",
      {
        timeZone: "Asia/Riyadh",
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }
    )
      .format(date)
      .replace("،", ""),

    time: new Intl.DateTimeFormat(
      "ar-SA-u-ca-gregory-nu-latn",
      {
        timeZone: "Asia/Riyadh",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }
    ).format(date),
  };
}


type ParsedPlatformOption = {
  underlying: string;
  optionType: "CALL" | "PUT";
  strike: string;
};

function parsePlatformOptionSymbol(
  value: string | null | undefined
): ParsedPlatformOption | null {
  const raw = String(value || "")
    .trim()
    .toUpperCase();

  const match = raw.match(
    /^([A-Z][A-Z0-9.-]*?)(\\d{6})([CP])(\\d+(?:\\.\\d+)?)$/
  );

  if (!match) {
    return null;
  }

  const [, underlying, , optionCode, strikeRaw] =
    match;

  const strikeNumber = Number(strikeRaw);

  return {
    underlying,
    optionType:
      optionCode === "C" ? "CALL" : "PUT",
    strike: Number.isFinite(strikeNumber)
      ? String(strikeNumber)
      : strikeRaw,
  };
}

function formatPlatformAlertPrice(
  value: number | null | undefined
) {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(Number(value))
  ) {
    return null;
  }

  return String(Number(value));
}

function getPlatformAlertTargetPrice(
  alert: GlobalPlatformAlert
) {
  const rawTargetPrice =
    alert.tradingview_payload?.target_price;

  if (
    rawTargetPrice === null ||
    rawTargetPrice === undefined ||
    rawTargetPrice === "" ||
    !Number.isFinite(Number(rawTargetPrice))
  ) {
    return null;
  }

  return String(Number(rawTargetPrice));
}

// تاريخ اليوم تحت الترحيب (بتوقيت السعودية)، يُحسب في المتصفح ويتجدد كل دقيقة
function TopbarDate() {
  const [text, setText] = useState("");
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
      timeZone: "Asia/Riyadh",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const tick = () => setText(fmt.format(new Date()));
    tick();
    const t = window.setInterval(tick, 60000);
    return () => window.clearInterval(t);
  }, []);
  if (!text) return null;
  return <div className="gt-user-date">📅 {text}</div>;
}

export function AppShell({
  name,
  role,
  children,
  previewMode = false,
}: Props) {
  const pathname = usePathname();

  // شاشة التحميل لا تعرف الاسم: نعرض آخر اسم ظهر في نفس الجلسة
  const [shownName, setShownName] = useState(name);

  useEffect(() => {
    try {
      if (name) {
        window.sessionStorage.setItem("gt-shell-name", name);
        setShownName(name);
      } else {
        setShownName(
          window.sessionStorage.getItem("gt-shell-name") || ""
        );
      }
    } catch {
      setShownName(name);
    }
  }, [name]);
  const router = useRouter();

  const isAdmin = role === "admin";

  const items =
    isAdmin && previewMode
      ? traineeItems
      : isAdmin
        ? adminItems
        : traineeItems;

  const [menuOpen, setMenuOpen] =
    useState(false);

  const [sidebarCollapsed, setSidebarCollapsed] =
    useState(false);

  const [pendingActiveItem, setPendingActiveItem] =
    useState<string | null>(null);

  const routeActiveItem =
    resolveActiveItem(
      pathname,
      isAdmin
    );

  const activeItem =
    pendingActiveItem ||
    routeActiveItem;

  const [platformName, setPlatformName] =
    useState("التداول الذهبي");

  const [platformLogo, setPlatformLogo] =
    useState("/tiger-logo.png");

  const [uiTheme, setUiTheme] =
    useState<"dark" | "light">(() => {
      if (typeof window === "undefined") {
        return "dark";
      }

      return window.localStorage.getItem(
        UI_THEME_STORAGE_KEY
      ) === "light"
        ? "light"
        : "dark";
    });

  const [accessEnforced, setAccessEnforced] =
    useState(false);

  const [lockFrom, setLockFrom] = useState("");

  // عضوية مدفوعة وسارية (للقفل ونافذة انتهاء الفترة المجانية)
  const [paidActive, setPaidActive] =
    useState(true);

  const [memberLoaded, setMemberLoaded] =
    useState(false);

  const [subscriptionEnd, setSubscriptionEnd] =
    useState<string | null>(null);

  const [membershipTrial, setMembershipTrial] =
    useState(false);

  const [whatsappNumber, setWhatsappNumber] =
    useState("");

  const [membershipType, setMembershipType] =
    useState<
      "silver" | "gold" | "diamond" | "courses" | null
    >(null);

  const [telegramUrl, setTelegramUrl] =
    useState("");

  const [telegramVisible, setTelegramVisible] =
    useState(false);

  const [globalAlerts, setGlobalAlerts] =
    useState<GlobalPlatformAlert[]>([]);

  const [alertsExpanded, setAlertsExpanded] =
    useState(false);

  const [dismissStateReady, setDismissStateReady] =
    useState(false);

  const [sectionBadges, setSectionBadges] =
    useState<SectionBadgeCounts>(
      EMPTY_SECTION_BADGES
    );

  const [pendingMembersCount, setPendingMembersCount] =
    useState(0);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const savedValue =
      window.localStorage.getItem(
        SIDEBAR_COLLAPSED_STORAGE_KEY
      );

    setSidebarCollapsed(
      savedValue === "1"
    );
  }, []);

  useEffect(() => {
    let mounted = true;

    async function loadBrandSettings() {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      );

      const {
        data,
        error,
      } = await supabase
        .from("app_settings")
        .select("setting_key, setting_value")
        .in("setting_key", [
          "platform_name",
          "platform_logo_path",
          "telegram_channel_url",
          "telegram_channel_visible",
          "membership_access_enforced",
          "subscription_whatsapp",
          LOCK_FROM_KEY,
        ]);

      if (
        error ||
        !mounted ||
        !data
      ) {
        return;
      }

      const settingsMap = new Map(
        data.map((item) => [
          item.setting_key,
          item.setting_value,
        ])
      );

      setPlatformName(
        settingsMap.get("platform_name") ||
          "التداول الذهبي"
      );

      setPlatformLogo(
        settingsMap.get("platform_logo_path") ||
          "/tiger-logo.png"
      );

      const nextTelegramUrl =
        settingsMap.get("telegram_channel_url") ||
        "";

      const nextTelegramVisible =
        settingsMap.get(
          "telegram_channel_visible"
        ) !== "false";

      setLockFrom(String(settingsMap.get(LOCK_FROM_KEY) || ""));

      setAccessEnforced(
        isLockActive(
          settingsMap.get("membership_access_enforced"),
          settingsMap.get(LOCK_FROM_KEY)
        )
      );

      setWhatsappNumber(
        String(settingsMap.get("subscription_whatsapp") || "").replace(/[^\d]/g, "")
      );

      setTelegramUrl(nextTelegramUrl);
      setTelegramVisible(
        Boolean(
          nextTelegramVisible &&
          nextTelegramUrl
        )
      );

      const {
        data: {
          user: currentUser,
        },
      } = await supabase.auth.getUser();

      if (
        currentUser &&
        mounted
      ) {
        const {
          data: memberProfile,
        } = await supabase
          .from("profiles")
          .select(
            "membership_type, ui_theme, subscription_end_date, membership_trial"
          )
          .eq("id", currentUser.id)
          .maybeSingle();

        if (mounted) {
          const nextUiTheme =
            memberProfile?.ui_theme === "light"
              ? "light"
              : "dark";

          setUiTheme(nextUiTheme);

          if (typeof window !== "undefined") {
            window.localStorage.setItem(
              UI_THEME_STORAGE_KEY,
              nextUiTheme
            );
          }

          if (!isAdmin) {
            const value =
              memberProfile
                ?.membership_type;

            setMembershipType(
              value === "silver" ||
              value === "gold" ||
              value === "diamond" ||
              value === "courses"
                ? value
                : null
            );

            setPaidActive(
              isPaidActive(
                value,
                memberProfile?.subscription_end_date
              )
            );

            setMembershipTrial(!!memberProfile?.membership_trial);

            setSubscriptionEnd(
              memberProfile?.subscription_end_date
                ? String(memberProfile.subscription_end_date)
                : null
            );

            setMemberLoaded(true);
          }
        }
      }
    }

    loadBrandSettings();

    const handleFocus = () => {
      loadBrandSettings();
    };

    window.addEventListener(
      "focus",
      handleFocus
    );

    return () => {
      mounted = false;
      window.removeEventListener(
        "focus",
        handleFocus
      );
    };
  }, [isAdmin]);

  useEffect(() => {
    let mounted = true;

    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );

    async function loadGlobalAlerts() {
      const {
        data: { user: currentUser },
        error: userError,
      } = await supabase.auth.getUser();

      if (
        userError ||
        !currentUser ||
        !mounted
      ) {
        return;
      }

      const {
        data,
        error,
      } = await supabase
        .from("alerts")
        .select(`
          id,
          symbol,
          alert_type,
          title,
          message,
          price,
          tradingview_payload,
          status,
          publish_to_platform,
          published_at,
          created_at
        `)
        .eq("status", "published")
        .eq("publish_to_platform", true)
        .order("published_at", {
          ascending: false,
          nullsFirst: false,
        })
        .order("created_at", {
          ascending: false,
        })
        .limit(5);

      if (
        error ||
        !mounted
      ) {
        return;
      }

      const alertIds = ((data || []) as GlobalPlatformAlert[])
        .map((alert) => String(alert.id || "").trim())
        .filter(Boolean);

      const dismissedIds =
        readLocalDismissedAlerts(
          currentUser.id
        );

      if (alertIds.length > 0) {
        const {
          data: dismissedRows,
          error: dismissedError,
        } = await supabase
          .from("user_alert_dismissals")
          .select("alert_id")
          .eq("user_id", currentUser.id)
          .in("alert_id", alertIds);

        if (dismissedError) {
          console.error(
            "APP SHELL DISMISSED ALERTS DB READ ERROR:",
            dismissedError
          );
        } else {
          for (const row of dismissedRows || []) {
            const dismissedId =
              String(
                row.alert_id || ""
              ).trim();

            if (dismissedId) {
              dismissedIds.add(
                dismissedId
              );
            }
          }

          saveLocalDismissedAlerts(
            currentUser.id,
            dismissedIds
          );
        }
      }

      if (!mounted) {
        return;
      }

      const visibleAlerts =
        ((data || []) as GlobalPlatformAlert[])
          .filter(
            (alert) =>
              alert?.id &&
              !dismissedIds.has(
                String(alert.id)
              )
          )
          .slice(0, 5);

      setGlobalAlerts(visibleAlerts);
      setDismissStateReady(true);
      notifyNewPlatformAlerts(visibleAlerts);
    }

    loadGlobalAlerts();

    const alertsChannel = supabase
      .channel("app-shell-global-platform-alerts")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "alerts",
        },
        () => {
          loadGlobalAlerts();
        }
      )
      .subscribe();

    const fallbackTimer =
      window.setInterval(
        loadGlobalAlerts,
        30_000
      );

    const handleFocus = () => {
      loadGlobalAlerts();
    };

    const handleVisibility = () => {
      if (
        document.visibilityState ===
        "visible"
      ) {
        loadGlobalAlerts();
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
      mounted = false;

      window.clearInterval(
        fallbackTimer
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
        alertsChannel
      );
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );

    const audience =
      isAdmin && !previewMode
        ? "admin"
        : "trainee";

    async function loadSectionBadges() {
      const {
        data: { user: currentUser },
        error: userError,
      } = await supabase.auth.getUser();

      if (
        userError ||
        !currentUser ||
        !mounted
      ) {
        return;
      }

      const {
        data: badgeRows,
        error: badgeError,
      } = await supabase.rpc(
        "get_my_section_badges",
        {
          requested_audience:
            audience,
        }
      );

      if (
        badgeError ||
        !mounted
      ) {
        console.error(
          "SECTION BADGES RPC ERROR:",
          badgeError
        );
        return;
      }

      const nextBadges = {
        ...EMPTY_SECTION_BADGES,
      };

      for (const row of badgeRows || []) {
        const sectionKey =
          String(
            row.section_key || ""
          ) as SectionKey;

        if (
          TRACKED_SECTION_KEYS.includes(
            sectionKey
          )
        ) {
          nextBadges[sectionKey] =
            Number(
              row.unread_count || 0
            );
        }
      }

      setSectionBadges(
        nextBadges
      );

      if (
        isAdmin &&
        !previewMode
      ) {
        const {
          count: pendingCount,
          error: pendingError,
        } = await supabase
          .from("profiles")
          .select(
            "id",
            {
              count: "exact",
              head: true,
            }
          )
          .eq(
            "role",
            "trainee"
          )
          .eq(
            "membership_status",
            "pending"
          );

        if (
          !pendingError &&
          mounted
        ) {
          setPendingMembersCount(
            pendingCount || 0
          );
        } else if (pendingError) {
          console.error(
            "PENDING MEMBERS COUNT ERROR:",
            pendingError
          );
        }
      } else if (mounted) {
        setPendingMembersCount(0);
      }
    }

    async function markCurrentSectionSeen() {
      const currentSection =
        NAV_SECTION_MAP[
          routeActiveItem
        ];

      if (!currentSection) {
        return;
      }

      const {
        data: { user: currentUser },
        error: userError,
      } = await supabase.auth.getUser();

      if (
        userError ||
        !currentUser ||
        !mounted
      ) {
        return;
      }

      const {
        error,
      } = await supabase.rpc(
        "mark_my_section_seen",
        {
          requested_section:
            currentSection,
        }
      );

      if (error) {
        console.error(
          "SECTION READ RPC ERROR:",
          error
        );
        return;
      }

      if (!mounted) {
        return;
      }

      setSectionBadges(
        (current) => ({
          ...current,
          [currentSection]: 0,
        })
      );
    }

    async function refreshBadges() {
      await markCurrentSectionSeen();
      await loadSectionBadges();
    }

    refreshBadges();

    const activityChannel =
      supabase
        .channel(
          `section-activity-badges-${audience}`
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "section_activity",
          },
          () => {
            loadSectionBadges();
          }
        )
        .subscribe();

    let membersChannel:
      ReturnType<
        typeof supabase.channel
      > | null = null;

    if (
      isAdmin &&
      !previewMode
    ) {
      membersChannel =
        supabase
          .channel(
            "pending-members-badge"
          )
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "profiles",
            },
            () => {
              loadSectionBadges();
            }
          )
          .subscribe();
    }

    const fallbackTimer =
      window.setInterval(
        loadSectionBadges,
        10_000
      );

    const handleFocus = () => {
      loadSectionBadges();
    };

    const handleVisibility =
      () => {
        if (
          document.visibilityState ===
          "visible"
        ) {
          loadSectionBadges();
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
      mounted = false;

      window.clearInterval(
        fallbackTimer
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
        activityChannel
      );

      if (membersChannel) {
        supabase.removeChannel(
          membersChannel
        );
      }
    };
  }, [
    isAdmin,
    previewMode,
    routeActiveItem,
  ]);

  useEffect(() => {
    setMenuOpen(false);
    setPendingActiveItem(null);
  }, [pathname]);

  function selectItem(key: string) {
    setPendingActiveItem(key);

    if (
      typeof window !== "undefined" &&
      window.innerWidth <= 900
    ) {
      setMenuOpen(false);
    }
  }

  function toggleDesktopSidebar() {
    setSidebarCollapsed(
      (current) => {
        const next = !current;

        if (
          typeof window !== "undefined"
        ) {
          window.localStorage.setItem(
            SIDEBAR_COLLAPSED_STORAGE_KEY,
            next ? "1" : "0"
          );
        }

        return next;
      }
    );
  }

  async function dismissGlobalAlert(
    alertId: string
  ) {
    const normalizedId =
      String(alertId || "").trim();

    if (!normalizedId) {
      return;
    }

    // Hide immediately for a responsive UI.
    setGlobalAlerts(
      (current) =>
        current.filter(
          (alert) =>
            String(alert.id) !==
            normalizedId
        )
    );

    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );

    const {
      data: { user: currentUser },
      error: userError,
    } = await supabase.auth.getUser();

    if (
      userError ||
      !currentUser
    ) {
      console.error(
        "APP SHELL DISMISSED ALERT USER ERROR:",
        userError
      );
      return;
    }

    addLocalDismissedAlert(
      currentUser.id,
      normalizedId
    );

    const { error } = await supabase
      .from("user_alert_dismissals")
      .upsert(
        {
          user_id: currentUser.id,
          alert_id: normalizedId,
          dismissed_at: new Date().toISOString(),
        },
        {
          onConflict: "user_id,alert_id",
        }
      );

    if (error) {
      console.error(
        "APP SHELL DISMISSED ALERT DB SAVE ERROR:",
        error
      );
    }
  }

  function getNavBadgeCount(
    item: NavItem
  ) {
    if (
      isAdmin &&
      !previewMode &&
      item.key === "admin-members"
    ) {
      return pendingMembersCount;
    }

    const sectionKey =
      NAV_SECTION_MAP[item.key];

    if (!sectionKey) {
      return 0;
    }

    return (
      sectionBadges[
        sectionKey
      ] || 0
    );
  }

  function getItemHref(item: NavItem) {
    if (!isAdmin || !previewMode) {
      return item.href;
    }

    if (item.key === "trainee-home") {
      return "/admin/trainee-preview";
    }

    return `/admin/trainee-preview?section=${encodeURIComponent(
      item.key
    )}`;
  }

  function prefetchItem(item: NavItem) {
    const href = getItemHref(item);

    if (!href) {
      return;
    }

    router.prefetch(href);
  }

  const permanentMember =
    !!subscriptionEnd && new Date(subscriptionEnd).getUTCFullYear() >= 2099;

  function membershipTypeLabel() {
    if (permanentMember) return "🏆 عضوية دائمة";
    if (membershipTrial && paidActive) return "🎁 عضوية تجريبية";
    switch (membershipType) {
      case "silver":
        return "🥈 العضوية الفضية";
      case "gold":
        return "🥇 العضوية الذهبية";
      case "diamond":
        return "💎 العضوية الماسية";
      case "courses":
        return "📚 عضوية الدورات";
      default:
        return "⭐ العضوية";
    }
  }

  function membershipTypeDescription() {
    if (permanentMember) return "حساب نشط — عضوية دائمة لكل الأقسام.";
    if (membershipTrial && paidActive) return "حساب نشط — عضوية تجريبية مؤقتة.";
    switch (membershipType) {
      case "silver":
        return "حساب نشط — عضوية فضية.";
      case "gold":
        return "حساب نشط — عضوية ذهبية.";
      case "diamond":
        return "حساب نشط — عضوية ماسية.";
      case "courses":
        return "حساب نشط — الدورات فقط.";
      default:
        return "حساب نشط في التداول الذهبي.";
    }
  }

  function membershipTypeClass() {
    switch (membershipType) {
      case "silver":
        return "silver";
      case "gold":
        return "gold";
      case "diamond":
        return "diamond";
      case "courses":
        return "courses";
      default:
        return "unset";
    }
  }

  // عضوية الدورات فقط: الأكاديمية والإعدادات مفتوحة، وباقي الأقسام مقفلة
  const unpaidLocked =
    !isAdmin && accessEnforced && memberLoaded && !paidActive;

  const coursesOnly =
    !isAdmin && (membershipType === "courses" || unpaidLocked);

  // صلاحيات العضويات (عند تشغيلها): الفضية بدون الأوبشن، والذهبية بدون الأسهم
  function membershipLockedSection(item: NavItem): "options" | "stocks" | null {
    if (isAdmin || !accessEnforced) return null;
    if (item.key === "trainee-trading" && membershipType === "silver") return "options";
    if (item.key === "trainee-stocks" && membershipType === "gold") return "stocks";
    return null;
  }

  function isLockedItem(item: NavItem) {
    return (
      (coursesOnly &&
        item.key !== "trainee-academy" &&
        item.key !== "trainee-settings" &&
        item.key !== "trainee-sites" &&
        item.key !== "trainee-membership") ||
      membershipLockedSection(item) !== null
    );
  }

  function lockedHref(item: NavItem) {
    const section = membershipLockedSection(item);
    return section
      ? `/dashboard/membership?locked=${section}`
      : unpaidLocked
        ? "/dashboard/membership?locked=member"
        : "/dashboard/academy?locked=1";
  }

  function lockedTitle(item: NavItem) {
    const section = membershipLockedSection(item);
    return section === "options"
      ? "🔒 قسم الأوبشن متاح في العضوية الذهبية أو الماسية"
      : section === "stocks"
        ? "🔒 قسم الأسهم متاح في العضوية الفضية أو الماسية"
        : unpaidLocked
          ? "🔒 يتطلب عضوية مفعّلة — اختيار العضوية المناسبة من صفحة الاشتراك"
          : "🔒 غير متاح في عضوية الدورات";
  }

  return (
    <div
      className={`gt-shell ${
        uiTheme === "light"
          ? "gt-theme-light"
          : "gt-theme-dark"
      } ${
        sidebarCollapsed
          ? "gt-sidebar-collapsed"
          : ""
      }`}
      data-theme={uiTheme}
    >
      <ImageLightbox />

      <RealtimeAutoRefresh />
      <style>{`
.gt-shell {
          --gt-font-family:
            -apple-system,
            BlinkMacSystemFont,
            "Segoe UI Variable Text",
            "Segoe UI Semibold",
            "Segoe UI",
            "Noto Sans Arabic",
            "Helvetica Neue",
            Arial,
            Tahoma,
            sans-serif;

          --gt-font-xs: 15px;
          --gt-font-sm: 15px;
          --gt-font-md: 16px;
          --gt-font-lg: 18px;
          --gt-font-xl: 18px;
          --gt-font-2xl: 22px;

          font-family: var(--gt-font-family);
          font-size: var(--gt-font-md);
          line-height: 1.85;
          text-rendering: optimizeLegibility;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;

          --gt-bg: #090b0f;
          --gt-text: #ffffff;
          --gt-text-soft: #c7c8cc;
          --gt-muted: #94979f;
          --gt-accent: #f4d35e;
          --gt-accent-strong: #d8aa19;
          --gt-sidebar-top: rgba(18,19,22,.98);
          --gt-sidebar-bottom: rgba(9,10,13,.98);
          --gt-topbar: rgba(10,11,14,.88);
          --gt-border: rgba(216,170,25,.22);
          --gt-card: rgba(255,255,255,.025);

          height: 100vh;
          min-height: 100vh;
          overflow: hidden;
          background:
            radial-gradient(
              circle at 85% 10%,
              rgba(216,170,25,.08),
              transparent 28%
            ),
            var(--gt-bg);
          color: var(--gt-text);
          direction: rtl;
        }

        .gt-shell.gt-theme-light {
          --gt-bg: #F1F7F8;
          --gt-text: #17343A;
          --gt-text-soft: #3F5B5E;
          --gt-muted: #5A7176;
          --gt-accent: #4FBFC3;
          --gt-accent-strong: #2F7F86;
          --gt-sidebar-top: rgba(246,250,250,.99);
          --gt-sidebar-bottom: rgba(230,242,241,.99);
          --gt-topbar: rgba(255,255,255,.94);
          --gt-border: rgba(79,191,195,.30);
          --gt-card: rgba(255,255,255,.92);

          background:
            radial-gradient(
              circle at 82% 10%,
              rgba(79,191,195,.13),
              transparent 30%
            ),
            linear-gradient(
              135deg,
              #F6FAFB,
              #EDF6F7 48%,
              #F4F5E3
            );
          color: var(--gt-text);
        }

        .gt-shell.gt-theme-light .gt-sidebar {
          background:
            linear-gradient(
              180deg,
              #d9f2f3 0%,
              #c8e9eb 48%,
              #b9dfe2 100%
            );
          border-left:
            1px solid rgba(47,127,134,.28);
          box-shadow:
            -10px 0 30px rgba(47,127,134,.12);
        }

        .gt-shell.gt-theme-light .gt-brand {
          border-bottom:
            1px solid rgba(79,191,195,.22);
        }

        .gt-shell.gt-theme-light .gt-brand-logo {
          border-color:
            rgba(79,191,195,.42);
          box-shadow:
            0 0 18px rgba(79,191,195,.14);
        }

        .gt-shell.gt-theme-light .gt-brand h1 {
          color: #b8860b !important;
          font-size: 23px !important;
          font-weight: 900 !important;
        }

        .gt-shell.gt-theme-light .gt-brand small,
        .gt-shell.gt-theme-light .gt-user strong {
          color: var(--gt-text);
        }

        .gt-shell.gt-theme-light
        .gt-side-card.gt-membership.silver strong {
          color: #5a6268 !important;
          font-size: 16px !important;
          font-weight: 900 !important;
        }

        .gt-shell.gt-theme-light
        .gt-side-card.gt-membership.silver p {
          color: #4f666b !important;
          font-weight: 700 !important;
        }

        .gt-shell.gt-theme-light .gt-nav-link {
          color: #244b51;
          font-size: 19px;
          font-weight: 800;
        }

        .gt-shell.gt-theme-light .gt-brand small {
          color: #4f666b !important;
          font-size: 13px !important;
          font-weight: 700 !important;
        }

        .gt-shell.gt-theme-light .gt-nav-title {
          color: #315f66;
          font-size: 14px;
          font-weight: 900;
        }

        .gt-shell.gt-theme-light .gt-side-card p,
        .gt-shell.gt-theme-light .gt-global-alerts-count {
          color: var(--gt-muted);
        }

        .gt-shell.gt-theme-light .gt-role-link,
        .gt-shell.gt-theme-light .gt-side-card {
          background: rgba(255,255,255,.74);
          border-color:
            rgba(79,191,195,.22);
          color: #385D63;
        }

        .gt-shell.gt-theme-light .gt-role-link:hover,
        .gt-shell.gt-theme-light .gt-nav-link:hover {
          color: #17343a;
          background:
            rgba(255,255,255,.48);
          border-color:
            rgba(47,127,134,.26);
          box-shadow:
            0 6px 16px rgba(47,127,134,.08);
        }

        .gt-shell.gt-theme-light .gt-role-link.gt-role-active {
          color: #ffffff;
          background:
            linear-gradient(
              135deg,
              #63C9CC,
              #8ADBDD
            );
          border-color: #4FBFC3;
          box-shadow:
            0 0 18px rgba(79,191,195,.18);
        }

        .gt-shell.gt-theme-light .gt-nav-link.gt-active,
        .gt-shell.gt-theme-light .gt-nav-link.gt-active:hover {
          color: #17343a;
          background:
            linear-gradient(
              90deg,
              rgba(255,255,255,.78),
              rgba(255,255,255,.52)
            );
          border-color:
            rgba(47,127,134,.46);
          box-shadow:
            inset 4px 0 0 #2f7f86,
            0 6px 18px rgba(47,127,134,.10);
        }

        .gt-shell.gt-theme-light
        .gt-nav-link.gt-active::before,
        .gt-shell.gt-theme-light
        .gt-nav-link.gt-active:hover::before {
          background: #2f7f86;
          box-shadow:
            0 0 10px rgba(47,127,134,.32);
        }

        .gt-shell.gt-theme-light .gt-topbar {
          background: var(--gt-topbar);
          border-bottom:
            1px solid rgba(79,191,195,.22);
          box-shadow:
            0 5px 20px rgba(47,127,134,.06);
        }

        .gt-shell.gt-theme-light .gt-logout button,
        .gt-shell.gt-theme-light .gt-logout a {
          background:
            linear-gradient(
              180deg,
              #4FBFC3,
              #276D75
            ) !important;
          color: #ffffff !important;
          border-color: #276D75 !important;
          box-shadow:
            0 6px 16px
            rgba(39,109,117,.16) !important;
        }

        .gt-shell.gt-theme-light .gt-logout button:hover,
        .gt-shell.gt-theme-light .gt-logout a:hover {
          background:
            linear-gradient(
              180deg,
              #287f7b,
              #215C63
            ) !important;
          border-color: #215C63 !important;
          color: #ffffff !important;
        }

        .gt-shell.gt-theme-light .gt-mobile-menu {
          border-color:
            rgba(79,191,195,.34);
          background:
            rgba(79,191,195,.09);
          color: #2F7F86;
        }

        .gt-shell.gt-theme-light .gt-user-role.admin {
          color: #2F7F86;
        }

        .gt-shell.gt-theme-light .gt-user-role.trainee {
          color: #3b9d75;
        }

        .gt-shell.gt-theme-light .gt-telegram-link {
          border-color:
            rgba(91,170,225,.28);
          background:
            rgba(91,170,225,.10);
          color: #367fb3;
        }

        .gt-shell.gt-theme-light .gt-preview-banner {
          border-bottom:
            1px solid rgba(79,191,195,.30);
          background:
            linear-gradient(
              90deg,
              rgba(216,238,236,.97),
              rgba(238,242,205,.97)
            );
          color: #315F66;
        }

        .gt-shell.gt-theme-light .gt-preview-back {
          color: #2F7F86;
          border-color:
            rgba(79,191,195,.32);
          background:
            rgba(255,255,255,.58);
        }

        .gt-shell.gt-theme-light .gt-global-alerts-toggle {
          border-color:
            rgba(222,101,113,.24);
          background:
            rgba(255,235,237,.90);
          color: #a64e59;
        }

        /* ===== LIGHT THEME: INNER PAGES ===== */
        .gt-shell.gt-theme-light .gt-page-content {
          color: #17343A;
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        :is(h1,h2,h3,h4,h5,h6) {
          color: #2F7F86 !important;
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        :is(p,label,dt,dd,li) {
          color: #2E4F54;
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        :is(
          [class*="card"],
          [class*="panel"],
          [class*="box"],
          [class*="section"],
          [class*="summary"],
          [class*="widget"]
        ):not(.trading-page *)
         :not(.trainee-watchlist-page *)
         :not(.favorites-page *)
         :not([class*="alert"])
         :not([class*="danger"])
         :not([class*="error"])
         :not([class*="success"]) {
          background:
            #FFFFFF !important;
          border-color:
            rgba(79,191,195,.22) !important;
          color: #17343A;
          box-shadow:
            0 10px 26px
            rgba(47,127,134,.07);
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        :is(
          [class*="title"],
          [class*="heading"]
        ):not(.trading-page *)
         :not(.trainee-watchlist-page *)
         :not(.favorites-page *)
         :not([class*="alert"]) {
          color: #2F7F86 !important;
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        :is(
          [class*="subtitle"],
          [class*="description"],
          [class*="helper"],
          [class*="muted"],
          [class*="meta"],
          [class*="note"]
        ):not(.trainee-watchlist-page *)
         :not(.favorites-page *)
         :not([class*="danger"])
         :not([class*="error"]) {
          color: #506B70 !important;
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        :is(input,textarea,select) {
          background:
            #FFFFFF !important;
          color: #17343A !important;
          border-color:
            rgba(79,191,195,.30) !important;
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        :is(input,textarea,select):focus {
          border-color: #4FBFC3 !important;
          box-shadow:
            0 0 0 3px
            rgba(79,191,195,.11) !important;
          outline: none;
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        input::placeholder,
        .gt-shell.gt-theme-light
        .gt-page-content
        textarea::placeholder {
          color: #718689 !important;
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        table {
          background:
            rgba(255,255,255,.96) !important;
          color: #17343A !important;
          border-color:
            rgba(79,191,195,.18) !important;
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        :is(thead,tbody,tr,th,td) {
          border-color:
            rgba(79,191,195,.18) !important;
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        :is(thead,th) {
          background:
            rgba(210,232,230,.86) !important;
          color: #2F7F86 !important;
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        tbody tr:nth-child(even) {
          background:
            rgba(239,245,244,.84);
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        tbody tr:hover {
          background:
            rgba(219,237,235,.72);
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        :is(
          [class*="tab"],
          [class*="filter"],
          [class*="chip"],
          [class*="pill"]
        ):not([class*="active"])
         :not([class*="success"])
         :not([class*="danger"]) {
          background:
            rgba(230,242,241,.94) !important;
          border-color:
            rgba(79,191,195,.22) !important;
          color: #3A646A !important;
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        :is(
          [class*="tab"],
          [class*="filter"],
          [class*="chip"],
          [class*="pill"]
        )[class*="active"] {
          background:
            rgba(79,191,195,.12) !important;
          border-color:
            rgba(79,191,195,.34) !important;
          color: #2F7F86 !important;
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        :is(
          [class*="empty"],
          [class*="placeholder"]
        ) {
          background:
            rgba(244,248,248,.92) !important;
          border-color:
            rgba(79,191,195,.18) !important;
          color: #5A7176 !important;
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        :is(
          [class*="call"],
          [class*="profit"],
          [class*="positive"],
          [class*="success"]
        ) {
          color: #248a58;
        }

        .gt-shell.gt-theme-light
        .gt-page-content
        :is(
          [class*="put"],
          [class*="loss"],
          [class*="negative"],
          [class*="danger"],
          [class*="error"]
        ) {
          color: #c94f5d;
        }

        /* ===== GLOBAL TYPOGRAPHY ===== */
        .gt-shell,
        .gt-shell button,
        .gt-shell input,
        .gt-shell textarea,
        .gt-shell select {
          font-family: var(--gt-font-family) !important;
        }

        .gt-shell button,
        .gt-shell input,
        .gt-shell textarea,
        .gt-shell select {
          font-size: 16px;
        }

        .gt-nav-text {
          font-size: 16px !important;
          font-weight: 700 !important;
        }

        .gt-nav-title {
          font-size: 12px !important;
          font-weight: 700 !important;
        }

        .gt-brand h1 {
          font-size: 22px !important;
          font-weight: 700 !important;
        }

        .gt-brand small {
          font-size: 13px !important;
          font-weight: 500 !important;
        }

        .gt-user strong {
          font-size: 16px !important;
          font-weight: 700 !important;
        }

        .gt-user-date {
          margin-top: 2px;
          font-size: 11.5px;
          color: #c9b26a;
          white-space: nowrap;
        }

        .gt-shell.gt-theme-light .gt-user-date {
          color: #5b6b6e;
        }

        .gt-user-role {
          font-size: 13px !important;
          font-weight: 600 !important;
        }

        .gt-side-card strong {
          font-size: 14px !important;
          font-weight: 700 !important;
        }

        .gt-side-card p {
          font-size: 13px !important;
          line-height: 1.8 !important;
        }

        .gt-page-content {
          font-size: 16px;
        }

        .gt-page-content
        :is(p,li,label,td,th,button,input,textarea,select) {
          font-size: 16px;
        }

        .gt-page-content
        :is(
          [class*="helper"],
          [class*="muted"],
          [class*="meta"],
          [class*="note"],
          small
        ) {
          font-size: 14px !important;
          line-height: 1.8;
        }

        .gt-page-content
        :is(
          h1,
          .page-title,
          [class*="page-title"]
        ) {
          /* عناوين الصفحات بحجم معتدل في كل المنصة */
          font-size: clamp(24px,2.2vw,28px) !important;
          line-height: 1.35 !important;
          font-weight: 700 !important;
        }

        .gt-page-content
        :is(
          h2,
          [class*="section-title"]
        ) {
          font-size: clamp(19px,1.7vw,22px) !important;
          line-height: 1.45 !important;
          font-weight: 700 !important;
        }

        .gt-page-content
        :is(
          h3,
          [class*="card-title"],
          [class*="panel-title"]
        ) {
          font-size: 17px !important;
          line-height: 1.65 !important;
          font-weight: 700 !important;
        }

        .gt-page-content table th {
          font-size: 15px !important;
          font-weight: 700 !important;
        }

        .gt-page-content table td {
          font-size: 15px !important;
          font-weight: 500;
        }

        .gt-global-alert-title {
          font-size: 16px !important;
          font-weight: 700 !important;
        }

        .gt-global-alert-message {
          font-size: 13px !important;
          font-weight: 600 !important;
        }

        @media (max-width:600px) {
          .gt-nav-text {
            font-size: 17px !important;
          }

          .gt-user strong {
            font-size: 16px !important;
          }

          .gt-page-content
          :is(p,li,label,td,th,button,input,textarea,select) {
            font-size: 15px;
          }
        }

        .gt-sidebar {
          position: fixed;
          top: 0;
          right: 0;
          bottom: 0;
          width: 285px;
          z-index: 60;
          overflow-y: scroll;
          overflow-x: hidden;
          scrollbar-gutter: stable;
          direction: ltr;
          padding: 18px 14px;
          box-sizing: border-box;

          background:
            linear-gradient(
              180deg,
              rgba(18,19,22,.98),
              rgba(9,10,13,.98)
            );

          border-left:
            1px solid rgba(216,170,25,.22);

          box-shadow:
            -8px 0 30px rgba(0,0,0,.28);

          transition:
            transform .25s ease,
            box-shadow .25s ease;
        }

        .gt-sidebar > * {
          direction: rtl;
        }

        .gt-sidebar,
        .gt-content {
          scrollbar-width: thin;
          scrollbar-color:
            rgba(47,127,134,.72)
            rgba(255,255,255,.10);
        }

        .gt-sidebar::-webkit-scrollbar,
        .gt-content::-webkit-scrollbar {
          width: 11px;
        }

        .gt-sidebar::-webkit-scrollbar-track,
        .gt-content::-webkit-scrollbar-track {
          background: rgba(255,255,255,.08);
        }

        .gt-sidebar::-webkit-scrollbar-thumb,
        .gt-content::-webkit-scrollbar-thumb {
          background:
            linear-gradient(
              180deg,
              #63c9cc,
              #2f7f86
            );
          border-radius: 999px;
          border: 2px solid transparent;
          background-clip: padding-box;
        }

        .gt-sidebar::-webkit-scrollbar-thumb:hover,
        .gt-content::-webkit-scrollbar-thumb:hover {
          background:
            linear-gradient(
              180deg,
              #4fbfc3,
              #276d75
            );
          border: 2px solid transparent;
          background-clip: padding-box;
        }

        .gt-shell.gt-theme-dark .gt-sidebar,
        .gt-shell.gt-theme-dark .gt-content {
          scrollbar-color:
            rgba(216,170,25,.72)
            rgba(255,255,255,.05);
        }

        .gt-shell.gt-theme-dark
        .gt-sidebar::-webkit-scrollbar-thumb,
        .gt-shell.gt-theme-dark
        .gt-content::-webkit-scrollbar-thumb {
          background:
            linear-gradient(
              180deg,
              #f4d35e,
              #b78612
            );
          border: 2px solid transparent;
          background-clip: padding-box;
        }

        .gt-brand {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 5px 5px 18px;
          margin-bottom: 10px;

          border-bottom:
            1px solid rgba(216,170,25,.16);
        }

        .gt-brand > div {
          flex: 1;
          min-width: 0;
          text-align: center;
        }

        .gt-brand-logo {
          width: 64px;
          height: 64px;
          object-fit: contain;
          flex-shrink: 0;

          border-radius: 50%;
          border:
            1px solid rgba(216,170,25,.45);

          box-shadow:
            0 0 18px rgba(216,170,25,.14);
        }

        .gt-brand h1 {
          margin: 0;
          color: #c79a12;
          font-size: 23px;
          line-height: 1.3;
          font-weight: 900;
          text-align: center;
          white-space: nowrap;
          letter-spacing: 0;
        }

        .gt-brand small {
          display: block;
          width: 100%;
          margin-top: 5px;
          color: #8d939b;
          font-size: 13px;
          font-weight: 700;
          line-height: 1.45;
          text-align: center;
          white-space: nowrap;
        }

        .gt-role-switch {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
          margin: 12px 0 18px;
        }

        .gt-role-link {
          min-height: 42px;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 8px 10px;
          box-sizing: border-box;

          color: #d7d7d7;
          text-decoration: none;
          text-align: center;
          font-size: 13px;
          font-weight: 800;

          border-radius: 10px;
          border:
            1px solid rgba(216,170,25,.35);

          background:
            rgba(216,170,25,.035);

          transition:
            transform .14s ease,
            color .18s ease,
            background .18s ease,
            border-color .18s ease,
            box-shadow .18s ease;
        }

        .gt-role-link:hover {
          color: #ffe56c;
          background:
            rgba(216,170,25,.10);
          border-color:
            rgba(244,211,94,.75);
          transform: translateY(-1px);
        }

        .gt-role-link:active {
          transform: scale(.97);
        }

        .gt-role-link.gt-role-active {
          color: #15120a;
          background:
            linear-gradient(
              135deg,
              #c99508,
              #f4d35e
            );

          border-color: #f4d35e;

          box-shadow:
            0 0 20px
            rgba(216,170,25,.20);
        }

        .gt-nav-title {
          margin: 7px 10px 9px;
          color: #777b84;
          font-size: 11px;
          font-weight: 800;
        }

        .gt-nav {
          display: grid;
          gap: 5px;
        }

        .gt-nav-link {
          position: relative;

          display: flex;
          align-items: center;
          gap: 11px;

          width: 100%;
          min-height: 46px;
          padding: 9px 12px;
          box-sizing: border-box;

          color: #e8e8e8;
          text-decoration: none;

          border-radius: 10px;
          border:
            1px solid transparent;

          background: transparent;

          cursor: pointer;

          transition:
            color .18s ease,
            background .18s ease,
            border-color .18s ease,
            transform .12s ease,
            box-shadow .18s ease;
        }

        .gt-nav-link::before {
          content: "";
          position: absolute;
          right: 0;
          top: 25%;
          bottom: 25%;
          width: 3px;

          border-radius: 5px;

          background: transparent;

          transition:
            background .18s ease,
            box-shadow .18s ease;
        }

        .gt-nav-link:hover {
          color: #f7e7a2;

          background:
            rgba(255,255,255,.035);

          border-color:
            rgba(255,255,255,.08);

          transform:
            translateX(-1px);

          box-shadow:
            0 5px 18px
            rgba(0,0,0,.10);
        }

        .gt-nav-link:hover::before {
          background:
            rgba(255,255,255,.18);
        }

        .gt-nav-link.gt-active:hover {
          color: #f4d35e;

          background:
            linear-gradient(
              90deg,
              rgba(216,170,25,.04),
              rgba(216,170,25,.14)
            );

          border-color:
            rgba(244,211,94,.40);
        }

        .gt-nav-link.gt-active:hover::before {
          background: #f4d35e;
        }

        .gt-nav-link:active {
          transform:
            translateX(-1px)
            scale(.98);
        }

        .gt-nav-link.gt-active {
          color: #f4d35e;

          background:
            linear-gradient(
              90deg,
              rgba(216,170,25,.04),
              rgba(216,170,25,.14)
            );

          border-color:
            rgba(244,211,94,.40);

          box-shadow:
            inset 0 0 16px
            rgba(216,170,25,.035);
        }

        .gt-nav-link.gt-active::before {
          background: #f4d35e;

          box-shadow:
            0 0 10px
            rgba(244,211,94,.55);
        }

        .gt-nav-icon {
          width: 25px;
          flex: 0 0 25px;
          display: inline-flex;
          justify-content: center;
          align-items: center;

          font-size: 18px;

          transition:
            transform .18s ease,
            filter .18s ease;
        }

        .gt-nav-link:hover
        .gt-nav-icon {
          transform: scale(1.11);
          filter: brightness(1.18);
        }

        .gt-nav-text {
          font-size: 14px;
          font-weight: 800;
        }

        .gt-nav-text {
          font-size: 19px !important;
          font-weight: 900 !important;
          line-height: 1.45 !important;
        }

        .gt-nav-badge {
          min-width: 23px;
          height: 23px;
          margin-right: auto;
          padding: 0 6px;
          box-sizing: border-box;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
          border-radius: 999px;
          border: 1px solid rgba(255,122,134,.58);
          background:
            linear-gradient(
              180deg,
              #e54855,
              #b91f2d
            );
          color: #ffffff;
          font-size: 11px !important;
          line-height: 1;
          font-weight: 1000 !important;
          direction: ltr;
          font-variant-numeric:
            tabular-nums;
          box-shadow:
            0 0 0 2px rgba(229,72,85,.08),
            0 4px 10px rgba(139,20,31,.24);
        }

        .gt-shell.gt-theme-light
        .gt-nav-badge {
          border-color:
            rgba(179,63,76,.34);
          background:
            linear-gradient(
              180deg,
              #d95360,
              #b33f4c
            );
          color: #ffffff !important;
          box-shadow:
            0 4px 10px
            rgba(179,63,76,.18);
        }

        .gt-side-card {
          margin-top: 20px;
          padding: 14px;

          border-radius: 12px;

          border:
            1px solid rgba(216,170,25,.20);

          background:
            rgba(255,255,255,.025);
        }

        .gt-side-card strong {
          color: #f4d35e;
        }

        .gt-side-card.gt-membership.silver {
          border-color: rgba(210,215,222,.26);
          background: rgba(210,215,222,.035);
        }

        .gt-side-card.gt-membership.silver strong {
          color: #e2e5e9;
        }

        .gt-side-card.gt-membership.gold {
          border-color: rgba(244,211,94,.30);
          background: rgba(216,170,25,.05);
        }

        .gt-side-card.gt-membership.gold strong {
          color: #f4d35e;
        }

        .gt-nav-link.gt-nav-locked {
          opacity: 0.5;
        }

        .gt-nav-lock {
          margin-inline-start: auto;
          font-size: 13px;
        }

        .gt-side-card.gt-membership.courses {
          border-color: rgba(190,150,255,.30);
          background: rgba(150,100,235,.05);
        }

        .gt-side-card.gt-membership.courses strong {
          color: #d7b8ff;
        }

        .gt-side-card.gt-membership.diamond {
          border-color: rgba(120,205,255,.30);
          background: rgba(80,180,235,.045);
        }

        .gt-side-card.gt-membership.diamond strong {
          color: #9fdcff;
        }

        .gt-side-card.gt-membership.unset strong {
          color: #c8cbd1;
        }

        .gt-side-card p {
          margin: 7px 0 0;
          color: #94979f;
          line-height: 1.7;
          font-size: 12px;
        }

        .gt-telegram-link {
          margin-top: 10px;
          min-height: 43px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 9px 12px;
          box-sizing: border-box;
          border-radius: 11px;
          border: 1px solid rgba(60,170,255,.30);
          background: rgba(40,145,220,.07);
          color: #8fd3ff;
          text-decoration: none;
          font-size: 13px;
          font-weight: 900;
          transition:
            transform .14s ease,
            background .18s ease,
            border-color .18s ease,
            box-shadow .18s ease;
        }

        .gt-telegram-link:hover {
          transform: translateY(-1px);
          background: rgba(40,145,220,.14);
          border-color: rgba(100,195,255,.65);
          box-shadow:
            0 8px 20px rgba(20,120,200,.10);
        }

        .gt-telegram-link:active {
          transform: scale(.98);
        }

        .gt-telegram-icon {
          width: 22px;
          height: 22px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 22px;
          line-height: 1;
        }

        .gt-telegram-icon svg {
          display: block;
        }

        .gt-whatsapp-link {
          margin-top: 8px;
          min-height: 43px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 9px 12px;
          box-sizing: border-box;
          border-radius: 11px;
          border: 1px solid rgba(37,211,102,.38);
          background: rgba(37,211,102,.09);
          color: #5fe39a;
          text-decoration: none;
          font-size: 13px;
          font-weight: 900;
          transition: transform .14s ease, background .18s ease, border-color .18s ease;
        }

        .gt-whatsapp-link:hover {
          transform: translateY(-1px);
          background: rgba(37,211,102,.16);
          border-color: rgba(37,211,102,.7);
        }

        .gt-whatsapp-icon {
          width: 22px;
          height: 22px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 22px;
        }

        .gt-shell.gt-theme-light .gt-whatsapp-link {
          border-color: rgba(30,160,80,.35);
          background: rgba(37,211,102,.10);
          color: #1d8f4e;
        }

        .gt-content {
          height: 100vh;
          min-height: 0;
          margin-right: 285px;
          overflow-y: scroll;
          overflow-x: hidden;
          direction: ltr;
          scrollbar-gutter: stable;

          transition:
            margin-right .25s ease;
        }

        .gt-content > * {
          direction: rtl;
        }

        .gt-topbar {
          position: sticky;
          top: 0;
          z-index: 40;

          min-height: 72px;
          padding: 12px 22px;

          display: flex;
          align-items: center;
          gap: 15px;

          box-sizing: border-box;

          background:
            var(--gt-topbar);

          backdrop-filter: blur(14px);

          border-bottom:
            1px solid rgba(216,170,25,.16);
        }

        .gt-desktop-sidebar-toggle {
          width: 44px;
          height: 44px;
          flex: 0 0 44px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 10px;
          border:
            1px solid rgba(216,170,25,.42);
          background:
            rgba(216,170,25,.07);
          color: #f4d35e;
          font-size: 22px;
          line-height: 1;
          cursor: pointer;
          transition:
            transform .13s ease,
            background .18s ease,
            border-color .18s ease;
        }

        .gt-desktop-sidebar-toggle:hover {
          background:
            rgba(216,170,25,.15);
          border-color: #f4d35e;
        }

        .gt-desktop-sidebar-toggle:active {
          transform: scale(.94);
        }

        .gt-shell.gt-theme-light
        .gt-desktop-sidebar-toggle {
          border-color:
            rgba(79,191,195,.34);
          background:
            rgba(79,191,195,.09);
          color: #2F7F86;
        }

        @media (min-width: 901px) {
          .gt-shell.gt-sidebar-collapsed
          .gt-sidebar {
            transform: translateX(105%);
            box-shadow: none;
            pointer-events: none;
          }

          .gt-shell.gt-sidebar-collapsed
          .gt-content {
            margin-right: 0;
          }
        }

        .gt-mobile-menu {
          display: none;

          width: 44px;
          height: 44px;

          align-items: center;
          justify-content: center;

          border-radius: 10px;

          border:
            1px solid rgba(216,170,25,.42);

          background:
            rgba(216,170,25,.07);

          color: #f4d35e;

          font-size: 23px;
          cursor: pointer;

          transition:
            transform .13s ease,
            background .18s ease,
            border-color .18s ease;
        }

        .gt-mobile-menu:hover {
          background:
            rgba(216,170,25,.15);

          border-color: #f4d35e;
        }

        .gt-mobile-menu:active {
          transform: scale(.94);
        }

        .gt-user {
          min-width: 0;
        }

        .gt-user strong {
          display: block;
          color: var(--gt-text);
          font-size: 15px;

          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .gt-user-role {
          margin-top: 3px;
          font-size: 12px;
          font-weight: 800;
        }

        .gt-user-role.admin {
          color: #f4d35e;
        }

        .gt-user-role.trainee {
          color: #69e58c;
        }

        .gt-logout {
          margin-right: auto;
          flex-shrink: 0;
        }

        /* أيقونة التقويم في الشريط العلوي، قبل زر الخروج */
        .gt-topcal {
          margin-right: auto;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .gt-topcal + .gt-logout {
          margin-right: 0;
        }

        .gt-topcal-btn {
          width: 44px;
          height: 44px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          border: 1px solid rgba(216,170,25,.42);
          background: rgba(216,170,25,.07);
          color: #f4d35e;
          cursor: pointer;
          transition: transform .15s, background .15s;
        }

        .gt-topcal-btn:hover {
          transform: translateY(-1px);
          background: rgba(216,170,25,.16);
        }

        /* أربع لمعات ذهبية على أيقونة التقويم كلما فُتحت المنصة */
        .gt-topcal-btn {
          position: relative;
          overflow: hidden;
        }

        .gt-topcal-btn.shine {
          animation: gtCalGlow 1.6s ease-in-out 0.6s 4;
        }

        .gt-topcal-btn.shine::after {
          content: "";
          position: absolute;
          inset: -40% auto -40% -80%;
          width: 55%;
          transform: skewX(-22deg);
          background: linear-gradient(90deg, transparent, rgba(255,240,190,.95), transparent);
          animation: gtCalSweep 1.6s ease-in-out 0.6s 4 both;
          pointer-events: none;
        }

        @keyframes gtCalSweep {
          from { left: -80%; }
          to { left: 140%; }
        }

        @keyframes gtCalGlow {
          0%, 100% { box-shadow: none; }
          50% { box-shadow: 0 0 18px rgba(244,211,94,.75); }
        }

        @media (prefers-reduced-motion: reduce) {
          .gt-topcal-btn.shine,
          .gt-topcal-btn.shine::after {
            animation: none;
          }
        }

        .gt-shell.gt-theme-light .gt-topcal-btn {
          color: #8a6400;
          border-color: rgba(184,134,11,.4);
          background: rgba(184,134,11,.06);
        }

        /* سطر حقوق التصميم أسفل القائمة الجانبية */
        .gt-credit {
          margin-top: 14px;
          padding: 10px 6px 4px;
          border-top: 1px solid rgba(216,170,25,.18);
          text-align: center;
          font-size: 11px;
          font-weight: 700;
          line-height: 1.7;
          color: rgba(244,211,94,.72);
        }

        .gt-shell.gt-theme-light .gt-credit {
          color: #8a6400;
          border-top-color: rgba(184,134,11,.25);
        }

        .gt-shell.gt-sidebar-collapsed .gt-credit {
          display: none;
        }

        /* زر الخروج الذهبي تحت الاسم (باب وسهم) */
        .gt-user-row {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 3px;
        }

        .gt-user-row .gt-user-role {
          margin-top: 0;
        }

        .gt-logout-icon {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 0 9px 0 3px;
          min-height: 26px;
          border-radius: 999px;
          border: 1px solid rgba(244,211,94,.55);
          background: rgba(216,170,25,.12);
          color: #f4d35e;
          font-size: 11px;
          font-weight: 900;
          line-height: 1;
          cursor: pointer;
          transition:
            transform .12s ease,
            background .18s ease,
            box-shadow .18s ease;
        }

        .gt-logout-icon:hover {
          background: rgba(216,170,25,.22);
          box-shadow: 0 0 12px rgba(244,211,94,.28);
        }

        .gt-logout-icon:active {
          transform: scale(.95);
        }

        .gt-logout-icon:disabled {
          opacity: .7;
          cursor: wait;
        }

        .gt-logout-icon-circle {
          width: 22px;
          height: 22px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          background:
            linear-gradient(180deg, #f4d35e, #b8860b);
          color: #111;
          flex-shrink: 0;
        }

        .gt-shell.gt-theme-light .gt-logout-icon {
          color: #8a6400;
          border-color: rgba(184,134,11,.55);
          background: rgba(216,170,25,.12);
        }

        @media (max-width: 600px) {
          .gt-logout-icon {
            padding: 0 2px;
            border-color: transparent;
            background: transparent;
          }

          .gt-logout-icon-circle {
            width: 26px;
            height: 26px;
          }

          .gt-logout-icon-label {
            display: none;
          }

          .gt-shell.gt-theme-light .gt-logout-icon {
            background: transparent;
            border-color: transparent;
          }
        }

        .gt-page-content {
          width: 100%;
          min-width: 0;
        }

        .gt-global-alerts {
          display: grid;
          gap: 8px;
          padding: 10px 18px 0;
        }

        .gt-global-alerts-toolbar {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          gap: 8px;
        }

        .gt-global-alerts-toggle {
          min-height: 32px;
          padding: 6px 11px;
          border-radius: 9px;
          border:
            1px solid rgba(255,120,120,.28);
          background:
            rgba(105,18,24,.42);
          color: #ffd7d9;
          font-size: 11px;
          font-weight: 900;
          cursor: pointer;
          transition:
            transform .12s ease,
            background .18s ease,
            border-color .18s ease,
            color .18s ease;
        }

        .gt-global-alerts-toggle:hover {
          background:
            rgba(130,24,31,.58);
          border-color:
            rgba(255,150,150,.46);
          color: #fff;
          transform: translateY(-1px);
        }

        .gt-global-alerts-toggle:active {
          transform: scale(.97);
        }

        .gt-global-alerts-count {
          color: #b9bcc4;
          font-size: 12px;
          font-weight: 800;
        }

        .gt-global-alert {
          position: relative;
          display: flex;
          align-items: flex-start;
          gap: 12px;
          padding: 12px 46px 12px 14px;
          border-radius: 12px;
          border: 1px solid rgba(255,100,100,.38);
          background:
            linear-gradient(
              135deg,
              rgba(105,18,24,.97),
              rgba(58,12,17,.97)
            );
          box-shadow:
            0 10px 24px rgba(0,0,0,.20);
        }

        .gt-global-alert-icon {
          flex: 0 0 auto;
          width: 30px;
          height: 30px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 9px;
          background:
            rgba(255,255,255,.08);
          font-size: 16px;
        }

        .gt-global-alert-body {
          min-width: 0;
          flex: 1;
        }

        .gt-global-alert-title {
          color: #fff;
          font-size: 14px;
          font-weight: 1000;
          line-height: 1.5;
        }

        .gt-global-alert-message {
          margin-top: 3px;
          color: #ffd7d9;
          font-size: 12px;
          font-weight: 800;
          line-height: 1.7;
          white-space: pre-wrap;
        }

        .gt-global-alert-datetime {
          flex: 0 0 auto;
          min-width: 150px;
          margin-inline-start: auto;
          margin-left: 18px;
          padding: 2px 4px 0 10px;
          color: rgba(255,235,237,.82);
          text-align: left;
          direction: rtl;
          font-size: 10px;
          font-weight: 800;
          line-height: 1.65;
          white-space: nowrap;
        }

        .gt-global-alert-date,
        .gt-global-alert-time {
          display: block;
        }

        .gt-global-alert-time {
          color: rgba(255,215,217,.72);
        }

        .gt-global-alert-symbol {
          display: inline-flex;
          align-items: center;
          margin-inline-start: 6px;
          padding: 2px 7px;
          border-radius: 999px;
          border:
            1px solid rgba(255,255,255,.18);
          background:
            rgba(255,255,255,.06);
          color: #fff2f2;
          direction: ltr;
          font-size: 11px;
          font-weight: 1000;
        }

        .gt-global-alert-close {
          position: absolute;
          top: 9px;
          inset-inline-end: 9px;
          width: 29px;
          height: 29px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 8px;
          border:
            1px solid rgba(255,255,255,.16);
          background:
            rgba(0,0,0,.14);
          color: #fff;
          font-size: 14px;
          font-weight: 1000;
          cursor: pointer;
          transition:
            transform .12s ease,
            background .18s ease,
            border-color .18s ease;
        }

        .gt-global-alert-close:hover {
          background:
            rgba(255,255,255,.10);
          border-color:
            rgba(255,255,255,.32);
          transform:
            translateY(-1px);
        }

        .gt-global-alert-close:active {
          transform: scale(.94);
        }

        .gt-preview-banner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          padding: 10px 18px;
          border-bottom:
            1px solid rgba(244,211,94,.30);
          background:
            linear-gradient(
              90deg,
              rgba(91,70,12,.92),
              rgba(45,35,8,.94)
            );
          color: #fff3bf;
          font-size: 13px;
          font-weight: 900;
        }

        .gt-preview-back {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 34px;
          padding: 6px 11px;
          border-radius: 9px;
          border:
            1px solid rgba(244,211,94,.44);
          background:
            rgba(244,211,94,.08);
          color: #f4d35e;
          text-decoration: none;
          font-size: 12px;
          font-weight: 1000;
          transition:
            background .18s ease,
            border-color .18s ease,
            transform .12s ease;
        }

        .gt-preview-back:hover {
          background:
            rgba(244,211,94,.15);
          border-color: #f4d35e;
          transform: translateY(-1px);
        }

        .gt-overlay {
          display: none;
        }

        @media (max-width: 1100px) {
          .gt-sidebar {
            width: 270px;
          }

          .gt-content {
            margin-right: 270px;
          }

          .gt-brand h1 {
            font-size: 21px !important;
            white-space: nowrap;
          }
        }

        @media (max-width: 900px) {
          .gt-sidebar {
            width: min(86vw, 310px);

            transform:
              translateX(105%);

            box-shadow:
              -12px 0 35px
              rgba(0,0,0,.5);
          }

          .gt-sidebar.gt-open {
            transform:
              translateX(0);
          }

          .gt-content {
            margin-right: 0;
            height: 100vh;
            overflow-y: scroll;
          }

          .gt-desktop-sidebar-toggle {
            display: none;
          }

          .gt-mobile-menu {
            display: inline-flex;
          }

          .gt-overlay {
            position: fixed;
            inset: 0;
            z-index: 50;

            background:
              rgba(0,0,0,.58);

            backdrop-filter:
              blur(2px);

            cursor: pointer;
          }

          .gt-overlay.gt-show {
            display: block;
          }

          .gt-topbar {
            padding:
              10px 14px;
          }
        }

        @media (max-width: 600px) {
          .gt-topbar {
            min-height: 66px;
            gap: 10px;
          }

          .gt-user strong {
            max-width: 155px;
            font-size: 13px;
          }

          .gt-user-role {
            font-size: 11px;
          }

          .gt-mobile-menu {
            width: 40px;
            height: 40px;
          }

          .gt-brand-logo {
            width: 58px;
            height: 58px;
          }

          .gt-global-alerts {
            padding:
              8px 10px 0;
          }

          .gt-global-alert {
            padding:
              11px 42px 11px 11px;
            gap: 9px;
          }

          .gt-global-alert-title {
            font-size: 13px;
          }

          .gt-global-alert-message {
            font-size: 11px;
          }

          .gt-global-alert-datetime {
            flex-basis: 100%;
            min-width: 0;
            margin-inline-start: 39px;
            margin-left: 0;
            padding: 2px 0 0;
            text-align: right;
            font-size: 9px;
            white-space: normal;
          }

          .gt-role-switch {
            grid-template-columns:
              1fr;
          }
        }
      `}</style>

      <div
        className={
          menuOpen
            ? "gt-overlay gt-show"
            : "gt-overlay"
        }
        onClick={() =>
          setMenuOpen(false)
        }
        aria-hidden="true"
      />

      <aside
        className={
          menuOpen
            ? "gt-sidebar gt-open"
            : "gt-sidebar"
        }
      >
        <div className="gt-brand">
          <span className="gt-tiger" data-tiger>
            <img
              src={platformLogo}
              width={64}
              height={64}
              alt={`شعار ${platformName}`}
              className="gt-brand-logo"
            />
          </span>

          <div>
            <h1>
              {platformName}
            </h1>

            <small>
              تعلّم • تداول • احتراف
            </small>
          </div>
        </div>

        {isAdmin ? (
          <div className="gt-role-switch">
            <Link
              href="/admin/trainee-preview"
              className={
                previewMode
                  ? "gt-role-link gt-role-active"
                  : "gt-role-link"
              }
              onClick={() =>
                setMenuOpen(false)
              }
            >
              واجهة المتدرب
            </Link>

            <Link
              href="/admin"
              className={
                previewMode
                  ? "gt-role-link"
                  : "gt-role-link gt-role-active"
              }
              onClick={() =>
                setMenuOpen(false)
              }
            >
              لوحة المدربة
            </Link>
          </div>
        ) : null}

        <div className="gt-nav-title">
          القائمة الرئيسية
        </div>

        <nav className="gt-nav">
          {items.map((item) => {
            const active =
              activeItem === item.key;

            const locked =
              isLockedItem(item);

            const badgeCount = locked
              ? 0
              : getNavBadgeCount(
                  item
                );

            return (
              <Link
                key={item.key}
                href={
                  locked
                    ? lockedHref(item)
                    : getItemHref(item)
                }
                prefetch={!locked}
                title={
                  locked
                    ? lockedTitle(item)
                    : undefined
                }
                className={
                  locked
                    ? "gt-nav-link gt-nav-locked"
                    : active
                    ? "gt-nav-link gt-active"
                    : "gt-nav-link"
                }
                aria-current={
                  active
                    ? "page"
                    : undefined
                }
                onMouseEnter={() =>
                  prefetchItem(item)
                }
                onFocus={() =>
                  prefetchItem(item)
                }
                onPointerDown={() =>
                  prefetchItem(item)
                }
                onClick={() =>
                  selectItem(item.key)
                }
              >
                <span className="gt-nav-icon">
                  {item.icon}
                </span>

                <span className="gt-nav-text">
                  {item.label}
                  {item.key === "admin-sites" || item.key === "trainee-sites" ? <NewTag /> : null}
                </span>

                {locked ? (
                  <span
                    className="gt-nav-lock"
                    aria-label="مقفل"
                  >
                    🔒
                  </span>
                ) : null}

                {badgeCount > 0 ? (
                  <span
                    className="gt-nav-badge"
                    aria-label={`${badgeCount} جديد`}
                    title={`${badgeCount} جديد`}
                  >
                    {badgeCount > 99
                      ? "99+"
                      : badgeCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div
          className={
            !isAdmin
              ? `gt-side-card gt-membership ${membershipTypeClass()}`
              : "gt-side-card"
          }
        >
          <strong>
            {isAdmin && previewMode
              ? "👁️ وضع المعاينة"
              : isAdmin
                ? "🐯 حساب المدربة"
                : membershipTypeLabel()}
          </strong>

          <p>
            {isAdmin && previewMode
              ? "هذه الواجهة كما تظهر للمتدربين والمتدربات، بدون تغيير صلاحيات حسابك."
              : isAdmin
                ? "لديك صلاحيات إدارة المنصة والمحتوى والعضويات."
                : membershipTypeDescription()}
          </p>
        </div>

        {!isAdmin &&
        telegramVisible &&
        telegramUrl ? (
          <a
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="gt-telegram-link"
          >
            <span
              className="gt-telegram-icon"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="currentColor"
              >
                <path d="M21.7 2.3a1.2 1.2 0 0 0-1.24-.2L2.6 9.2c-.8.32-.78 1.46.03 1.75l4.56 1.64 1.78 5.5c.25.78 1.24.96 1.74.31l2.56-3.3 4.94 3.65c.69.5 1.67.13 1.84-.7l3.36-14.55a1.2 1.2 0 0 0-.71-1.2ZM9.47 12.06l8.62-5.34-6.94 6.57-.27 2.62-1.41-3.85Z"/>
              </svg>
            </span>
            <span>
              الانضمام إلى قناة التنبيهات
            </span>
          </a>
        ) : null}

        {!isAdmin && whatsappNumber ? (
          <a
            href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent("السلام عليكم، لدي استفسار عن منصة التداول الذهبي.")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="gt-whatsapp-link"
          >
            <span className="gt-whatsapp-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 18.15h-.01a8.23 8.23 0 0 1-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.21 8.21 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23a8.2 8.2 0 0 1 5.83 2.42 8.18 8.18 0 0 1 2.41 5.82c0 4.54-3.7 8.23-8.23 8.23Zm4.52-6.16c-.25-.12-1.46-.72-1.69-.8-.23-.08-.39-.12-.56.12-.16.25-.64.8-.78.97-.14.16-.29.19-.54.06-.25-.12-1.04-.38-1.99-1.22-.73-.65-1.23-1.46-1.37-1.71-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.16 0-.43.06-.66.31-.23.25-.86.84-.86 2.06 0 1.21.88 2.39 1 2.55.12.16 1.74 2.66 4.21 3.73.59.25 1.05.41 1.41.52.59.19 1.13.16 1.55.1.47-.07 1.46-.6 1.66-1.17.21-.58.21-1.07.14-1.17-.06-.1-.22-.16-.47-.29Z"/>
              </svg>
            </span>
            <span>تواصل عبر واتساب</span>
          </a>
        ) : null}

        <InstallAppButton />
        <CoverReplay />
        <EconomicNewsPopup />
        {isAdmin ? <MarketDirectionReminder /> : null}
        {isAdmin ? <CalendarReviewReminder /> : null}
        {isAdmin ? <EliteReviewReminder /> : null}
        {!isAdmin && memberLoaded && !paidActive && membershipType !== "courses" ? (
          <FreePeriodNotice lockActive={accessEnforced} lockFrom={lockFrom} account={name} />
        ) : null}
        {!isAdmin && memberLoaded && paidActive ? (
          <RenewalReminder endDate={subscriptionEnd} />
        ) : null}

        <div className="gt-credit">
          تصميم وتطوير: أ. منال محمود النمري © 2026
        </div>
      </aside>

      <main className="gt-content">
        {isAdmin && previewMode ? (
          <div className="gt-preview-banner">
            <span>
              👁️ معاينة واجهة المتدربين والمتدربات
            </span>

            <Link
              href="/admin"
              className="gt-preview-back gt-back-pill"
            >
              <BackArrow />
              العودة للوحة المدربة
            </Link>
          </div>
        ) : null}

        <header className="gt-topbar">
          <button
            type="button"
            className="gt-desktop-sidebar-toggle"
            onClick={toggleDesktopSidebar}
            aria-label={
              sidebarCollapsed
                ? "إظهار القائمة الجانبية"
                : "إخفاء القائمة الجانبية"
            }
            title={
              sidebarCollapsed
                ? "إظهار القائمة"
                : "إخفاء القائمة"
            }
            aria-pressed={sidebarCollapsed}
          >
            {sidebarCollapsed ? "☰" : "⟫"}
          </button>

          <button
            type="button"
            className="gt-mobile-menu"
            onClick={() =>
              setMenuOpen(
                (current) =>
                  !current
              )
            }
            aria-label={
              menuOpen
                ? "إغلاق القائمة"
                : "فتح القائمة"
            }
            aria-expanded={menuOpen}
          >
            {menuOpen ? "✕" : "☰"}
          </button>

          <div className="gt-user">
            <strong>
              مرحبًا، {shownName}
            </strong>

            <div
              className={
                isAdmin
                  ? "gt-user-role admin"
                  : "gt-user-role trainee"
              }
            >
              {isAdmin && previewMode
                ? "👁️ معاينة واجهة المتدرب"
                : isAdmin
                  ? "المدربة / الإدارة"
                  : "عضو نشط"}
            </div>
            <TopbarDate />
          </div>

          <div className="gt-topcal">
            {isAdmin && !previewMode ? <AdminNotificationsBell /> : null}
            {!isAdmin ? <MemberNotificationsBell subscriptionEnd={subscriptionEnd} paidActive={paidActive} /> : null}
            <NewCorner><TopbarCalendar isAdmin={isAdmin} /></NewCorner>
            <NewCorner><TopbarEarnings /></NewCorner>
          </div>

          <div className="gt-logout">
            <LogoutButton />
          </div>
        </header>

        {dismissStateReady &&
        globalAlerts.length > 0 &&
        pathname !== "/dashboard" &&
        pathname !== "/admin" ? (
          <div
            className="gt-global-alerts"
            aria-live="polite"
          >
            {(alertsExpanded
              ? globalAlerts
              : globalAlerts.slice(0, 1)
            ).map((alert) => (
              <div
                key={alert.id}
                className="gt-global-alert"
              >
                <span
                  className="gt-global-alert-icon"
                  aria-hidden="true"
                >
                  🔔
                </span>

                <div className="gt-global-alert-body">
                  <div className="gt-global-alert-title">
                    {alert.title ||
                      "تنبيه جديد"}

                    {alert.symbol ? (
                      (() => {
                        const option =
                          parsePlatformOptionSymbol(
                            alert.symbol
                          );

                        if (!option) {
                          const price =
                            formatPlatformAlertPrice(
                              alert.price
                            );

                          const targetPrice =
                            getPlatformAlertTargetPrice(
                              alert
                            );

                          return (
                            <span className="gt-global-alert-symbol">
                              📊 {alert.symbol}
                              {targetPrice
                                ? ` | 🎯$ الهدف ${targetPrice}$`
                                : ""}
                              {price
                                ? ` | 💵 وقت التنبيه ${price}$`
                                : ""}
                            </span>
                          );
                        }

                        const price =
                          formatPlatformAlertPrice(
                            alert.price
                          );

                        const targetPrice =
                          getPlatformAlertTargetPrice(
                            alert
                          );

                        return (
                          <span className="gt-global-alert-symbol">
                            📊 {option.underlying}
                            {" | "}
                            {option.optionType === "CALL"
                              ? "🟢"
                              : "🔴"}{" "}
                            {option.optionType}
                            {" | "}
                            🎯 Strike {option.strike}
                            {targetPrice
                              ? ` | 🎯$ الهدف ${targetPrice}$`
                              : ""}
                            {price
                              ? ` | 💵 وقت التنبيه ${price}$`
                              : ""}
                          </span>
                        );
                      })()
                    ) : null}
                  </div>

                  {alert.message ? (
                    <div className="gt-global-alert-message">
                      {alert.message}
                    </div>
                  ) : null}
                </div>

                {(() => {
                  const alertDateTime =
                    formatGlobalAlertDateTime(
                      alert.published_at ||
                        alert.created_at
                    );

                  return alertDateTime ? (
                    <div className="gt-global-alert-datetime">
                      <span className="gt-global-alert-date">
                        {alertDateTime.date}
                      </span>
                      <span className="gt-global-alert-time">
                        {alertDateTime.time}
                      </span>
                    </div>
                  ) : null;
                })()}

                <button
                  type="button"
                  className="gt-global-alert-close"
                  onClick={() =>
                    dismissGlobalAlert(
                      String(alert.id)
                    )
                  }
                  aria-label="إخفاء التنبيه"
                  title="إخفاء التنبيه"
                >
                  ✕
                </button>
              </div>
            ))}

            {globalAlerts.length > 1 ? (
              <div className="gt-global-alerts-toolbar">
                <button
                  type="button"
                  className="gt-global-alerts-toggle"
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

                <span className="gt-global-alerts-count">
                  {globalAlerts.length} تنبيهات حديثة
                </span>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="gt-page-content">
          {children}
        </div>
      </main>
    </div>
  );
}
