"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import {
useEffect,
useState,
} from "react";

import { LogoutButton } from "./logout-button";
import { RealtimeAutoRefresh } from "./realtime-auto-refresh";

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

type GlobalPlatformAlert = {
id: string;
symbol: string | null;
alert_type: string | null;
title: string | null;
message: string | null;
price: number | null;
status: string | null;
publish_to_platform: boolean | null;
published_at: string | null;
created_at: string | null;
};

const DISMISSED_ALERT_KEY_PREFIX =
"golden-trading-dismissed-alert:";

function resolveActiveItem(
pathname: string,
isAdmin: boolean
) {
const routes: Array<[string, string]> =
isAdmin
? [
["admin-trading", "/admin/trading"],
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
["admin-archive", "/admin/archive"],
["admin-attachments", "/admin/attachments"],
["admin-reports", "/admin/reports"],
["admin-settings", "/admin/settings"],
]
: [
["trainee-trading", "/dashboard/trading"],
["trainee-watchlist", "/dashboard/watchlist"],
["trainee-zones", "/dashboard/zones"],
["trainee-alerts", "/dashboard/alerts"],
["trainee-insights", "/dashboard/lights"],
["trainee-academy", "/dashboard/academy"],
["trainee-magazine", "/dashboard/magazine"],
["trainee-favorites", "/dashboard/favorites"],
["trainee-elite", "/dashboard/elite-companies"],
["trainee-sharia", "/dashboard/sharia-filter"],
["trainee-attachments", "/dashboard/attachments"],
["trainee-archive", "/dashboard/archive"],
["trainee-settings", "/dashboard/settings"],
];

for (const [key, href] of routes) {
if (
pathname === href ||
pathname.startsWith(${href}/)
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
icon: "📈",
label: "التداول",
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
icon: "📈",
label: "التداول",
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
key: "trainee-settings",
href: "/dashboard/settings",
icon: "⚙️",
label: "الإعدادات",
},
];

export function AppShell({
name,
role,
children,
previewMode = false,
}: Props) {
const pathname = usePathname();

const isAdmin = role === "admin";

const items =
isAdmin && previewMode
? traineeItems
: isAdmin
? adminItems
: traineeItems;

const [menuOpen, setMenuOpen] =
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
useState<"dark" | "light">("dark");

const [membershipType, setMembershipType] =
useState<
"silver" | "gold" | "diamond" | null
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
        "membership_type, ui_theme"
      )
      .eq("id", currentUser.id)
      .maybeSingle();

    if (mounted) {
      setUiTheme(
        memberProfile?.ui_theme ===
          "light"
          ? "light"
          : "dark"
      );

      if (!isAdmin) {
        const value =
          memberProfile
            ?.membership_type;

        setMembershipType(
          value === "silver" ||
          value === "gold" ||
          value === "diamond"
            ? value
            : null
        );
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

function isDismissed(alertId: string) {
  if (typeof window === "undefined") {
    return false;
  }

  return (
    window.localStorage.getItem(
      `${DISMISSED_ALERT_KEY_PREFIX}${alertId}`
    ) === "1"
  );
}

async function loadGlobalAlerts() {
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

  const visibleAlerts =
    ((data || []) as GlobalPlatformAlert[])
      .filter(
        (alert) =>
          alert?.id &&
          !isDismissed(
            String(alert.id)
          )
      )
      .slice(0, 5);

  setGlobalAlerts(visibleAlerts);
  setDismissStateReady(true);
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

function dismissGlobalAlert(
alertId: string
) {
if (
typeof window !== "undefined"
) {
window.localStorage.setItem(
${DISMISSED_ALERT_KEY_PREFIX}${alertId},
"1"
);
}

setGlobalAlerts(
  (current) =>
    current.filter(
      (alert) =>
        String(alert.id) !==
        String(alertId)
    )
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

function membershipTypeLabel() {
switch (membershipType) {
case "silver":
return "🥈 العضوية الفضية";
case "gold":
return "🥇 العضوية الذهبية";
case "diamond":
return "💎 العضوية الماسية";
default:
return "⭐ العضوية";
}
}

function membershipTypeDescription() {
switch (membershipType) {
case "silver":
return "حساب نشط — عضوية فضية.";
case "gold":
return "حساب نشط — عضوية ذهبية.";
case "diamond":
return "حساب نشط — عضوية ماسية.";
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
default:
return "unset";
}
}

return (
<div
className={gt-shell ${
        uiTheme === "light"
          ? "gt-theme-light"
          : "gt-theme-dark"
      }}
data-theme={uiTheme}
>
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
    ):not([class*="danger"])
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
      font-size: clamp(34px,3.4vw,42px) !important;
      line-height: 1.3 !important;
      font-weight: 700 !important;
    }

    .gt-page-content
    :is(
      h2,
      [class*="section-title"]
    ) {
      font-size: clamp(26px,2.5vw,32px) !important;
      line-height: 1.4 !important;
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

    .gt-content {
      height: 100vh;
      min-height: 0;
      margin-right: 285px;
      overflow-y: scroll;
      overflow-x: hidden;
      direction: ltr;
      scrollbar-gutter: stable;

      transition:
