"use server";

import { ensureWatermarkedContract, watermarkContractImage, WATERMARK_SUFFIX } from "@/lib/trading/contract-watermark-server";
import { US_CLOSED } from "@/lib/market-calendar";
import { redirect } from "next/navigation";
import { formatExpectedProfit } from "@/lib/format/percent";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { getArabicCompanyNameBySymbol } from "@/lib/company-names";
import {
  closeTradeIfAllTargetsHit,
  requiredTargets,
  sendManualCloseProfitCard,
  sendOptionProfitCard,
} from "@/lib/trading/all-targets";
import {
  copySavedCompanyLogo,
  savedCompanyLogoDataUrl,
} from "@/lib/trading/company-logo";
import {
  contractCardDefaults,
  parseContractCardData,
  type ContractCardData,
} from "@/lib/ui/contract-card";
import { englishCompanyName } from "@/lib/trading/company-names-en";
import {
  renderContractCardPng,
  withCurrentClock,
} from "@/lib/trading/contract-card-server";
import { telegramReplyParameters } from "@/lib/trading/telegram-reply";

async function checkAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const {
    data: adminProfile,
    error: adminProfileError,
  } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (
    adminProfileError ||
    !adminProfile ||
    adminProfile.role !== "admin"
  ) {
    throw new Error(
      "ليس لديك صلاحية إدارة الصفقات."
    );
  }

  return {
    supabase,
    user,
  };
}

type PushPayload = {
  title: string;
  body: string;
  url?: string;
};

async function sendPushToAllDevices(
  payload: PushPayload
) {
  const publicKey =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  const privateKey =
    process.env.VAPID_PRIVATE_KEY;

  const subject =
    process.env.VAPID_SUBJECT;

  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (
    !publicKey ||
    !privateKey ||
    !subject ||
    !supabaseUrl ||
    !serviceRoleKey
  ) {
    console.error(
      "PUSH ENV ERROR: Missing VAPID or Supabase server settings"
    );

    return {
      sent: 0,
      failed: 0,
    };
  }

  webpush.setVapidDetails(
    subject,
    publicKey,
    privateKey
  );

  const adminSupabase =
    createAdminClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

  const {
    data: allSubscriptions,
    error: subscriptionsError,
  } = await adminSupabase
    .from("push_subscriptions")
    .select(
      "id, user_id, endpoint, p256dh, auth"
    );

  if (subscriptionsError) {
    console.error(
      "PUSH SUBSCRIPTIONS READ ERROR:",
      subscriptionsError
    );

    return {
      sent: 0,
      failed: 0,
    };
  }

  // أعضاء «دورات فقط» لا تصلهم إشعارات الصفقات والتنبيهات
  const { data: coursesOnlyMembers, error: coursesOnlyError } =
    await adminSupabase
      .from("profiles")
      .select("id")
      .eq("membership_type", "courses");

  if (coursesOnlyError) {
    console.error(
      "PUSH COURSES MEMBERS READ ERROR:",
      coursesOnlyError.message
    );
  }

  const coursesOnlyIds = new Set(
    (coursesOnlyMembers || []).map((member) =>
      String(member.id)
    )
  );

  const subscriptions = (
    allSubscriptions || []
  ).filter(
    (subscription) =>
      !coursesOnlyIds.has(
        String(subscription.user_id || "")
      )
  );

  if (
    !subscriptions ||
    subscriptions.length === 0
  ) {
    console.log(
      "PUSH DEBUG: no subscriptions found"
    );

    return {
      sent: 0,
      failed: 0,
      total: 0,
    };
  }

  console.log(
    `PUSH DEBUG: total subscriptions = ${subscriptions.length}`
  );

  let sent = 0;
  let failed = 0;
  const expiredSubscriptionIds: number[] = [];

  const badgeCountByUser =
    new Map<string, number>();

  async function getUserAppBadgeCount(
    userId: string
  ) {
    if (!userId) {
      return 1;
    }

    const cached =
      badgeCountByUser.get(userId);

    if (cached !== undefined) {
      return cached;
    }

    try {
      const {
        data,
        error,
      } = await adminSupabase.rpc(
        "get_user_app_badge_count",
        {
          target_user_id: userId,
        }
      );

      if (error) {
        console.error(
          "PUSH APP BADGE RPC ERROR:",
          userId,
          error
        );

        badgeCountByUser.set(
          userId,
          1
        );

        return 1;
      }

      const count = Math.max(
        0,
        Number(data || 0)
      );

      badgeCountByUser.set(
        userId,
        count
      );

      return count;
    } catch (error) {
      console.error(
        "PUSH APP BADGE RPC UNEXPECTED ERROR:",
        userId,
        error
      );

      badgeCountByUser.set(
        userId,
        1
      );

      return 1;
    }
  }

  // الإرسال لكل الأجهزة على دفعات متوازية بدل جهاز بعد جهاز
  const sendToDevice = async (
    subscription: (typeof subscriptions)[number]
  ) => {
    const userId = String(
      subscription.user_id || ""
    );

    const badgeCount =
      await getUserAppBadgeCount(
        userId
      );

    console.log(
      "PUSH DEBUG: sending to device",
      {
        subscriptionId: subscription.id,
        userId: subscription.user_id,
        badgeCount,
      }
    );

    const pushBody = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || "/dashboard",
      badgeCount,
    });

    try {
      await webpush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: {
            p256dh: subscription.p256dh,
            auth: subscription.auth,
          },
        },
        pushBody
      );

      sent += 1;

      console.log(
        "PUSH DEBUG: device success",
        {
          subscriptionId: subscription.id,
          userId: subscription.user_id,
          badgeCount,
        }
      );
    } catch (error: any) {
      failed += 1;

      if (
        error?.statusCode === 404 ||
        error?.statusCode === 410
      ) {
        expiredSubscriptionIds.push(
          subscription.id
        );
      }

      console.error(
        "PUSH DEBUG: device failed",
        {
          subscriptionId: subscription.id,
          userId: subscription.user_id,
          statusCode: error?.statusCode ?? null,
          message: error?.message ?? String(error),
        }
      );
    }
  };

  const PUSH_BATCH_SIZE = 10;

  for (
    let index = 0;
    index < subscriptions.length;
    index += PUSH_BATCH_SIZE
  ) {
    await Promise.all(
      subscriptions
        .slice(index, index + PUSH_BATCH_SIZE)
        .map(sendToDevice)
    );
  }

  if (expiredSubscriptionIds.length > 0) {
    const { error: deleteError } =
      await adminSupabase
        .from("push_subscriptions")
        .delete()
        .in(
          "id",
          expiredSubscriptionIds
        );

    if (deleteError) {
      console.error(
        "PUSH EXPIRED SUBSCRIPTIONS DELETE ERROR:",
        deleteError
      );
    }
  }

  console.log(
    "PUSH DEBUG: send summary",
    {
      total: subscriptions.length,
      sent,
      failed,
    }
  );

  return {
    sent,
    failed,
    total: subscriptions.length,
  };
}

async function sendNewTradePush(
  trade: {
    symbol: string;
    company_name?: string | null;
    asset_type?: string | null;
    option_type?: string | null;
  }
) {
  const symbol = String(
    trade.symbol || ""
  )
    .trim()
    .toUpperCase();

  const companyName =
    getArabicCompanyNameBySymbol(
      symbol,
      trade.company_name
    );

  const typeLabel =
    trade.asset_type === "option"
      ? trade.option_type === "put"
        ? "PUT ⬇️"
        : "CALL ⬆️"
      : "سهم 📈";

  const companyText =
    companyName && companyName !== symbol
      ? `${symbol} — ${companyName}`
      : symbol;

  return sendPushToAllDevices({
    title: "📣 صفقة تدريبية جديدة",
    body: `${companyText} • ${typeLabel}`,
    url: "/dashboard/trading",
  });
}

function numberOrNull(
  value: FormDataEntryValue | null
) {
  if (
    !value ||
    String(value).trim() === ""
  ) {
    return null;
  }

  const number = Number(value);

  return Number.isNaN(number)
    ? null
    : number;
}

function roundToTwo(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

// أسباب الإغلاق في نافذة الإغلاق السريع: القيمة المحفوظة + النص الظاهر للمتدربين
const QUICK_CLOSE_REASONS: Record<
  string,
  { stored: string; label: string }
> = {
  plan_end: { stored: "plan_end", label: "انتهاء الخطة" },
  all_targets: { stored: "target", label: "تحقيق جميع الأهداف" },
  resistance: { stored: "manual_exit", label: "الشركة عند مقاومة" },
  support: { stored: "manual_exit", label: "الشركة عند دعم" },
  stop_loss: { stored: "stop_loss", label: "إيقاف الخسارة" },
  manual_exit: { stored: "manual_exit", label: "خروج يدوي" },
};

function closeReasonSuffix(trade: {
  close_reason_text?: string | null;
  close_note?: string | null;
}) {
  const parts = [
    trade.close_reason_text,
    trade.close_note,
  ].filter(Boolean);

  return parts.length ? ` — ${parts.join(" — ")}` : "";
}

function closeReasonLabel(
  reason: string | null | undefined
) {
  switch (reason) {
    case "target":
      return "تحقق هدف";
    case "stop_loss":
      return "وقف خسارة";
    case "plan_end":
      return "انتهاء الخطة";
    default:
      return "خروج يدوي";
  }
}

function checked(
  formData: FormData,
  field: string
) {
  const value = formData.get(field);

  return (
    value === "on" ||
    value === "true" ||
    value === "1"
  );
}

function normalizeRiskLevel(
  value: FormDataEntryValue | null
) {
  const risk = String(
    value || "medium"
  ).trim();

  if (
    risk === "low" ||
    risk === "medium" ||
    risk === "high"
  ) {
    return risk;
  }

  return "medium";
}

function escapeHtml(
  value: string | number | null | undefined
) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function displayValue(
  value: string | number | null | undefined
) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "—";
  }

  return escapeHtml(value);
}

function displayDollar(
  value: string | number | null | undefined
) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "—";
  }

  return `$${displayValue(value)}`;
}

function displayDollarRange(
  value: string | null | undefined
) {
  if (!value || !value.trim()) {
    return "—";
  }

  const safe = escapeHtml(value.trim());

  return safe.replace(
    /(^|[^\w$])(-?\d+(?:\.\d+)?)/g,
    (_match, before, number) =>
      `${before}$${number}`
  );
}

function formatExpirationDate(
  value: string | null | undefined
) {
  if (!value) return "—";

  const parts = value.split("-");

  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day}-${month}-${year}`;
  }

  return escapeHtml(value);
}

function telegramRiskLabel(
  value: string | null | undefined
) {
  switch (value) {
    case "low":
      return "🟢 منخفضة";
    case "high":
      return "🔴 عالية";
    case "medium":
    default:
      return "🟡 متوسطة";
  }
}

function riyadhDateKey() {
  const parts =
    new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone: "Asia/Riyadh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }
    ).formatToParts(new Date());

  const map =
    new Map(
      parts.map((part) => [
        part.type,
        part.value,
      ])
    );

  return `${map.get("year")}-${map.get("month")}-${map.get("day")}`;
}

function parseDateOnly(
  value: string
) {
  const [
    year,
    month,
    day,
  ] = value
    .slice(0, 10)
    .split("-")
    .map(Number);

  if (!year || !month || !day) {
    return null;
  }

  return new Date(
    Date.UTC(
      year,
      month - 1,
      day
    )
  );
}

function tradingDaysRemaining(
  expirationDate:
    | string
    | null
    | undefined
) {
  if (!expirationDate) {
    return null;
  }

  const today =
    parseDateOnly(
      riyadhDateKey()
    );

  const expiry =
    parseDateOnly(
      expirationDate
    );

  if (!today || !expiry) {
    return null;
  }

  if (
    expiry.getTime() <
    today.getTime()
  ) {
    return -1;
  }

  if (
    expiry.getTime() ===
    today.getTime()
  ) {
    return 0;
  }

  let count = 0;
  const cursor =
    new Date(today);

  cursor.setUTCDate(
    cursor.getUTCDate() + 1
  );

  while (
    cursor.getTime() <=
    expiry.getTime()
  ) {
    const day =
      cursor.getUTCDay();

    // Monday-Friday only.
    if (
      day !== 0 &&
      day !== 6 &&
      // أيام إغلاق السوق الأمريكي (الإجازات الرسمية) لا تُحتسب من أيام التداول
      !US_CLOSED[cursor.toISOString().slice(0, 10)]
    ) {
      count += 1;
    }

    cursor.setUTCDate(
      cursor.getUTCDate() + 1
    );
  }

  return count;
}

function telegramTradingDaysLabel(
  expirationDate:
    | string
    | null
    | undefined
) {
  const days =
    tradingDaysRemaining(
      expirationDate
    );

  if (days === null) {
    return "—";
  }

  if (days < 0) {
    return "انتهى العقد";
  }

  if (days === 0) {
    return "ينتهي اليوم";
  }

  if (days === 1) {
    return "يوم تداول واحد";
  }

  if (days === 2) {
    return "يومان تداول";
  }

  return `${days} يوم تداول`;
}

function riyadhTelegramDate() {
  return new Intl.DateTimeFormat(
    "ar-SA-u-ca-gregory-nu-latn",
    {
      timeZone: "Asia/Riyadh",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }
  )
    .format(new Date())
    .replace("،", "");
}

function riyadhTime() {
  return new Intl.DateTimeFormat(
    "ar-SA-u-ca-gregory-nu-latn",
    {
      timeZone: "Asia/Riyadh",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }
  ).format(new Date());
}

function optionTypeLine(
  assetType: string | null | undefined,
  optionType: string | null | undefined
) {
  if (assetType !== "option") {
    return "📈 النوع: سهم";
  }

  if (optionType === "put") {
    return "⬇️ النوع: PUT";
  }

  return "⬆️ النوع: CALL";
}

function tradingStyleLine(
  tradingStyle: string | null | undefined
) {
  if (tradingStyle === "investment") {
    return "💎 الأسلوب: استثمار";
  }

  if (tradingStyle === "weekly") {
    return "📅 الأسلوب: مضاربة أسبوعية";
  }

  if (tradingStyle === "swing") {
    return "📆 الأسلوب: مضاربة شهرية";
  }

  return "⚡ الأسلوب: مضاربة لحظية";
}

type TelegramTrade = {
  symbol: string;
  // رقم رسالة الصفقة الأصلية: رسائل الحالة تنزل كرد عليها
  telegram_message_id?: number | null;
  asset_type?: string | null;
  trading_style?: string | null;
  option_type?: string | null;
  strike_price?: number | null;
  expiration_date?: string | null;
  risk_level?: string | null;
  entry_price?: number | null;
  entry_zone?: string | null;
  chart_entry_price?: number | null;
  chart_entry_zone?: string | null;
  // النظام الجديد — أهداف الشارت
  chart_target_1?: number | null;
  chart_target_2?: number | null;
  chart_target_3?: number | null;
  chart_target_4?: number | null;
  chart_target_5?: number | null;
  chart_target_6?: number | null;

  // النظام الجديد — أهداف العقد
  contract_target_1?: number | null;
  contract_target_2?: number | null;
  contract_target_3?: number | null;
  contract_target_4?: number | null;
  contract_target_5?: number | null;
  contract_target_6?: number | null;

  stop_loss?: number | null;
  status?: string | null;
  notes?: string | null;
  company_logo_path?: string | null;
  chart_image_path?: string | null;
  contract_image_path?: string | null;
  expected_success_rate?: number | null;
  expected_profit?: string | null;
  option_entry_price?: number | null;
  actual_exit_price?: number | null;
  realized_return_percent?: number | null;
  realized_profit_loss?: number | null;
  quantity?: number | null;
  close_reason?: string | null;
  // نص سبب الإغلاق المختار من نافذة الإغلاق السريع، وملاحظة المدربة
  close_reason_text?: string | null;
  close_note?: string | null;
};

// وقت انتهاء صلاحية الدخول. "manual" = بدون انتهاء تلقائي (التغيير يدوي فقط)
function entryValidUntil(value: FormDataEntryValue | null) {
  const raw = String(value ?? "60").trim();
  if (raw === "manual") return null;

  const minutes = Number(raw);
  const safeMinutes =
    Number.isFinite(minutes) && minutes >= 5 && minutes <= 24 * 60
      ? minutes
      : 60;

  return new Date(Date.now() + safeMinutes * 60 * 1000).toISOString();
}

// سبب آخر فشل في إرسال التليجرام، يُحفظ مع التنبيه في لوحة الإدارة
let lastTelegramSendError: string | null = null;

// يحفظ نتيجة إرسال التليجرام على تنبيه المنصة (أُرسل / فشل وسببه)
async function saveAlertTelegramStatus(
  alertId: string | null,
  sent: boolean
) {
  if (!alertId) return;

  const admin = createTelegramStatusClient();
  if (!admin) return;

  const { error } = await admin
    .from("alerts")
    .update({
      telegram_status: sent ? "sent" : "failed",
      telegram_error: sent ? null : lastTelegramSendError,
    })
    .eq("id", alertId);

  if (error) {
    console.error(
      "TELEGRAM STATUS SAVE ERROR:",
      error.message
    );
  }
}

function createTelegramStatusClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) return null;

  return createAdminClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

// رابط الموقع لصورة بطاقة تنبيه المضاربة اللحظية (public/scalp-alert.jpg)
function scalpAlertSiteUrl() {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "https://golden-trading-xi.vercel.app");
  return configured.replace(/\/+$/, "");
}

// يرسل للتليجرام ويرجع رقم الرسالة (أو null عند الفشل).
async function telegramSendGetId(
  method: "sendMessage" | "sendPhoto",
  body: Record<string, unknown>
): Promise<number | null> {
  const token =
    process.env.TELEGRAM_BOT_TOKEN;

  const chatId =
    process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.error(
      "TELEGRAM ENV ERROR: Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID"
    );
    lastTelegramSendError = "إعدادات التليجرام غير موجودة في الخادم";
    return null;
  }

  let response: Response;

  try {
    response = await fetch(
      `https://api.telegram.org/bot${token}/${method}`,
      {
        method: "POST",
        headers: {
          "Content-Type":
            "application/json",
        },
        body: JSON.stringify({
          chat_id: chatId,
          ...body,
        }),
        cache: "no-store",
      }
    );
  } catch (networkError) {
    console.error(
      "TELEGRAM NETWORK ERROR:",
      networkError
    );
    lastTelegramSendError = "تعذر الاتصال بالتليجرام";
    return null;
  }

  const result = await response
    .json()
    .catch(() => null);

  if (!response.ok || !result?.ok) {
    console.error(
      "TELEGRAM SEND ERROR:",
      result
    );
    lastTelegramSendError = String(
      result?.description ||
        `HTTP ${response.status}`
    ).slice(0, 300);
    return null;
  }

  lastTelegramSendError = null;

  const messageId = Number(
    result?.result?.message_id
  );

  return Number.isFinite(messageId) &&
    messageId > 0
    ? messageId
    : 0;
}

async function telegramRequest(
  method: "sendMessage" | "sendPhoto",
  body: Record<string, unknown>
) {
  const messageId =
    await telegramSendGetId(
      method,
      body
    );

  return messageId !== null;
}

// يحفظ رقم رسالة الصفقة الأولى حتى تصل التحديثات كرد عليها.
async function saveTradeTelegramMessageId(
  supabase: Awaited<
    ReturnType<typeof createClient>
  >,
  tradeId: string | number | null | undefined,
  messageId: number | null
) {
  if (!tradeId || !messageId) {
    return;
  }

  const { error } = await supabase
    .from("trades")
    .update({
      telegram_message_id: messageId,
    })
    .eq("id", tradeId);

  if (error) {
    console.error(
      "SAVE TELEGRAM MESSAGE ID ERROR:",
      error.message
    );
  }
}

// 💯 عقد 100: صورة العقد أولًا مع رسالة قصيرة (الهدف 100$ + الدخول والخروج والوقف + تنبيه المخاطرة)
async function sendContract100Telegram(
  supabase: Awaited<ReturnType<typeof createClient>>,
  trade: TelegramTrade,
  tradeId: string | number | null
) {
  const { data, error } = await supabase.storage
    .from("trade-charts")
    .createSignedUrl(String(trade.contract_image_path), 60 * 10);
  if (error || !data?.signedUrl) return false;

  const usd = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? `$${n.toFixed(2)}` : "—";
  };
  const qty = Math.max(1, Math.floor(Number(trade.quantity) || 1));
  const entry = Number(trade.entry_price);
  const type = String(trade.option_type || "").toUpperCase();
  const expiry = String(trade.expiration_date || "").replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3-$2-$1");

  const lines = [
    `💯 <b>عقد 100 — ${displayValue(trade.symbol)} ${type}</b>`,
    `📌 السترايك: <b>${displayValue(trade.strike_price)}</b> · الانتهاء: <b>${displayValue(expiry)}</b>`,
    `💵 الدخول: <b>${usd(entry)}</b> للعقد × ${qty}${Number.isFinite(entry) && entry > 0 ? ` = <b>${usd(entry * qty)}</b>` : ""}`,
    `🎯 الهدف: <b>ربح 100$</b> — الخروج عند <b>${usd(trade.contract_target_1)}</b> للعقد`,
    `🛑 وقف الخسارة: <b>${usd(trade.stop_loss)}</b>`,
    "",
    "⚠️ <b>تنبيه مخاطرة:</b> عقد قصير الأجل عالي المخاطرة وقد يفقد قيمته بسرعة، فالدخول يكون بمبلغ يمكن تحمّل خسارته.",
    "لأغراض تعليمية وتدريبية وليست توصية شراء أو بيع.",
  ];

  const messageId = await telegramSendGetId("sendPhoto", {
    photo: data.signedUrl,
    caption: lines.join("\n"),
    parse_mode: "HTML",
  });
  if (messageId === null) return false;
  await saveTradeTelegramMessageId(supabase, tradeId, messageId);
  return true;
}

async function sendNewTradeTelegram(
  supabase: Awaited<
    ReturnType<typeof createClient>
  >,
  trade: TelegramTrade,
  mode: "new" | "update" = "new",
  tradeId: string | number | null = null
) {
  const lines = [
    mode === "update"
      ? "✏️ <b>تحديث على صفقة تدريبية</b>"
      : "📣 <b>فتح صفقة تدريبية جديدة</b>",
    "",
    `📊 الرمز: <b>${displayValue(
      trade.symbol
    )}</b>`,
    optionTypeLine(
      trade.asset_type,
      trade.option_type
    ),
    tradingStyleLine(
      trade.trading_style
    ),
  ];

  if (
    trade.asset_type === "option" &&
    trade.strike_price !== null &&
    trade.strike_price !== undefined
  ) {
    lines.push(
      `🎟️ <b>الاسترايك: ${displayValue(
        trade.strike_price
      )}</b>`
    );
  }

  lines.push(
    "",
    "🟢 <b>بيانات الدخول</b>"
  );

  if (
    trade.chart_entry_price !== null &&
    trade.chart_entry_price !== undefined
  ) {
    lines.push(
      "",
      "📊 <b>دخول الشارت</b>",
      `السعر: ${displayValue(
        trade.chart_entry_price
      )}`
    );

    if (trade.chart_entry_zone) {
      lines.push(
        `المنطقة: ${displayValue(
          trade.chart_entry_zone
        )}`
      );
    }
  }

  if (trade.asset_type === "option") {
    lines.push(
      "",
      "💰 <b>دخول عقد الأوبشن</b>"
    );

    if (
      trade.entry_price !== null &&
      trade.entry_price !== undefined
    ) {
      lines.push(
        `سعر الدخول: ${displayDollar(
          trade.entry_price
        )}`
      );
    }

    if (trade.entry_zone) {
      lines.push(
        `منطقة الدخول: ${displayDollarRange(
          trade.entry_zone
        )}`
      );
    }

    if (
      trade.option_entry_price !== null &&
      trade.option_entry_price !== undefined
    ) {
      lines.push(
        `سعر الشراء الفعلي: ${displayDollar(
          trade.option_entry_price
        )}`
      );
    }
  } else {
    if (
      trade.entry_price !== null &&
      trade.entry_price !== undefined
    ) {
      lines.push(
        "",
        `📈 سعر الدخول: ${displayValue(
          trade.entry_price
        )}`
      );
    }

    if (trade.entry_zone) {
      lines.push(
        `📍 منطقة الدخول: ${displayValue(
          trade.entry_zone
        )}`
      );
    }
  }


  const chartTargets = [
    trade.chart_target_1,
    trade.chart_target_2,
    trade.chart_target_3,
    trade.chart_target_4,
    trade.chart_target_5,
    trade.chart_target_6,
  ];

  if (
    chartTargets.some(
      (value) =>
        value !== null &&
        value !== undefined
    )
  ) {
    lines.push(
      "",
      "📊 <b>أهداف الشارت</b>"
    );

    const chartTargetLabels = [
      "الأول",
      "الثاني",
      "الثالث",
      "الرابع",
      "الخامس",
      "السادس",
    ];

    chartTargets.forEach(
      (value, index) => {
        if (
          value !== null &&
          value !== undefined
        ) {
          lines.push(
            `🎯 هدف الشارت ${chartTargetLabels[index]}: ${displayValue(
              value
            )}`
          );
        }
      }
    );
  }

  if (
    trade.asset_type === "option"
  ) {
    const contractTargets = [
      trade.contract_target_1,
      trade.contract_target_2,
      trade.contract_target_3,
      trade.contract_target_4,
      trade.contract_target_5,
      trade.contract_target_6,
    ];

    if (
      contractTargets.some(
        (value) =>
          value !== null &&
          value !== undefined
      )
    ) {
      lines.push(
        "",
        "💰 <b>أهداف عقد الأوبشن</b>"
      );

      const contractTargetLabels = [
        "الأول",
        "الثاني",
        "الثالث",
        "الرابع",
        "الخامس",
        "السادس",
      ];

      contractTargets.forEach(
        (value, index) => {
          if (
            value !== null &&
            value !== undefined
          ) {
            lines.push(
              `💵 هدف العقد ${contractTargetLabels[index]}: ${displayDollar(
                value
              )}`
            );
          }
        }
      );
    }
  }

  if (trade.asset_type === "option") {
    lines.push(
      "",
      "📅 <b>بيانات العقد</b>",
      `انتهاء العقد: ${formatExpirationDate(
        trade.expiration_date
      )}`,
      `المتبقي: ${telegramTradingDaysLabel(
        trade.expiration_date
      )}`
    );
  }

  lines.push(
    "",
    "🛡️ <b>المخاطر والتوقعات</b>",
    `المخاطرة: ${telegramRiskLabel(
      trade.risk_level
    )}`,
    `🛑 وقف الخسارة: ${displayDollar(
      trade.stop_loss
    )}`
  );

  if (
    trade.expected_success_rate !== null &&
    trade.expected_success_rate !== undefined
  ) {
    lines.push(
      `🎯 نسبة النجاح: ${displayValue(
        trade.expected_success_rate
      )}%`
    );
  }

  if (trade.expected_profit) {
    lines.push(
      `📈 متوسط الربح المتوقع: ${displayValue(
        formatExpectedProfit(trade.expected_profit)
      )}`
    );
  }

  if (trade.notes) {
    lines.push(
      "",
      `📝 ${displayValue(
        trade.notes
      )}`
    );
  }

  lines.push(
    "",
    `🗓️ ${riyadhTelegramDate()}`,
    `🕒 ${riyadhTime()}`,
    "",
    "📚 المحتوى والصفقات المعروضة ضمن البرنامج التدريبي ولأغراض تعليمية."
  );

  const caption = lines.join("\n");

  // 💯 عقد 100: صورة العقد (بشكل تطبيق الوسيط) أولًا وتحتها رسالة قصيرة،
  // بدون بطاقة التنبيه الحمراء ولا البطاقة الكبيرة.
  if (
    mode === "new" &&
    trade.asset_type === "option" &&
    trade.trading_style === "scalp" &&
    String(trade.notes || "").includes("عقد 100") &&
    trade.contract_image_path
  ) {
    const sent = await sendContract100Telegram(supabase, trade, tradeId);
    if (sent) return true;
  }

  // مضاربة لحظية على عقد: بطاقة تنبيه حمراء قبل رسالة العقد،
  // حتى لا يُفهم العقد على أنه أسبوعي أو شهري.
  if (
    mode === "new" &&
    trade.asset_type === "option" &&
    trade.trading_style === "scalp"
  ) {
    const riskLabel =
      normalizeRiskLevel(trade.risk_level || "high") === "low"
        ? "منخفضة"
        : normalizeRiskLevel(trade.risk_level || "high") === "medium"
          ? "متوسطة"
          : "عالية";

    await telegramRequest("sendPhoto", {
      photo: `${scalpAlertSiteUrl()}/scalp-alert.jpg`,
      caption: [
        `🔴 <b>انتباه: مضاربة لحظية — ${displayValue(trade.symbol)}</b>`,
        "",
        "العقد التالي <b>لحظي</b> ومدته قصيرة جدًا، وليس عقدًا أسبوعيًا أو شهريًا.",
        `⚠️ درجة المخاطرة: <b>${riskLabel}</b>`,
      ].join("\n"),
      parse_mode: "HTML",
    });
  }

  let mainMessageId: number | null = null;

  if (trade.chart_image_path) {
    const {
      data,
      error,
    } = await supabase.storage
      .from("trade-charts")
      .createSignedUrl(
        trade.chart_image_path,
        60 * 10
      );

    if (
      !error &&
      data?.signedUrl
    ) {
      mainMessageId =
        await telegramSendGetId(
          "sendPhoto",
          {
            photo: data.signedUrl,
            caption,
            parse_mode: "HTML",
          }
        );
    }
  }

  if (mainMessageId === null) {
    mainMessageId =
      await telegramSendGetId(
        "sendMessage",
        {
          text: caption,
          parse_mode: "HTML",
        }
      );
  }

  const mainMessageSent =
    mainMessageId !== null;

  if (mode === "new") {
    await saveTradeTelegramMessageId(
      supabase,
      tradeId,
      mainMessageId
    );
  }

  if (
    mainMessageSent &&
    trade.asset_type === "option" &&
    trade.contract_image_path
  ) {
    const {
      data: contractData,
      error: contractError,
    } = await supabase.storage
      .from("trade-charts")
      .createSignedUrl(
        trade.contract_image_path,
        60 * 10
      );

    if (
      !contractError &&
      contractData?.signedUrl
    ) {
      await telegramRequest(
        "sendPhoto",
        {
          photo: contractData.signedUrl,
          caption:
            `🧾 <b>صورة عقد الأوبشن — ${displayValue(
              trade.symbol
            )}</b>\n` +
            "للتأكد من بيانات العقد والاسترايك وتاريخ الانتهاء.",
          parse_mode: "HTML",
        }
      );
    } else {
      console.error(
        "CONTRACT IMAGE SIGNED URL ERROR:",
        contractError
      );
    }
  }

  return mainMessageSent;
}


async function sendStatusTelegram(
  trade: TelegramTrade,
  status: string
) {
  const symbol =
    displayValue(trade.symbol);

  let title = "";
  let detail = "";

  switch (status) {
    case "entered":
      title = `🟢 <b>تم الدخول — ${symbol}</b>`;
      detail = `الدخول: ${displayDollar(
        trade.entry_price
      )}`;
      break;

    case "waiting":
      title = `👀 <b>للمراقبة — ${symbol}</b>`;
      detail =
        "الصفقة حاليًا تحت المراقبة. يُرجى انتظار تأكيد الدخول أو التحديث القادم قبل اتخاذ أي إجراء.";
      break;

    case "open":
      title = `🚀 <b>الصفقة مفتوحة — ${symbol}</b>`;
      detail =
        "تم تحديث حالة الصفقة التدريبية إلى مفتوحة.";
      break;

    case "average_adjustment":
      title = `⚖️ <b>تعديل المتوسط — ${symbol}</b>`;
      detail =
        "يمكن شراء عقد جديد أو سهم جديد لتعديل متوسط سعر الدخول، وفق خطة الصفقة وإدارة المخاطر.";
      break;

    case "target1":
      title = `✅ <b>تحقق الهدف الأول — ${symbol}</b>`;
      detail = "🎯 تم تحقيق الهدف الأول.";
      break;

    case "target2":
      title = `✅✅ <b>تحقق الهدف الثاني — ${symbol}</b>`;
      detail = "🎯 تم تحقيق الهدف الثاني.";
      break;

    case "target3":
      title = `🏆 <b>تحقق الهدف الثالث — ${symbol}</b>`;
      detail = "🎯 تم تحقيق الهدف الثالث.";
      break;

    case "stopped":
      title = `🛑 <b>وقف خسارة — ${symbol}</b>`;
      detail =
        "تم إغلاق الصفقة التدريبية على وقف الخسارة.";
      break;

    case "closed":
      title = `🔒 <b>تم إغلاق الصفقة — ${symbol}</b>`;
      detail =
        "تم إنهاء تحديثات هذه الصفقة التدريبية.";
      break;

    default:
      return false;
  }

  const lines = [
    title,
    "",
    detail,
  ];


  if (
    (status === "closed" ||
      status === "stopped") &&
    trade.actual_exit_price !== null &&
    trade.actual_exit_price !== undefined
  ) {
    lines.push(
      "",
      `💵 سعر الخروج الفعلي: ${displayDollar(
        trade.actual_exit_price
      )}`
    );

    if (
      trade.realized_return_percent !== null &&
      trade.realized_return_percent !== undefined
    ) {
      const returnPrefix =
        trade.realized_return_percent > 0
          ? "+"
          : "";

      lines.push(
        `📊 العائد المحقق: ${returnPrefix}${displayValue(
          trade.realized_return_percent
        )}%`
      );
    }

    if (
      trade.realized_profit_loss !== null &&
      trade.realized_profit_loss !== undefined
    ) {
      const profitPrefix =
        trade.realized_profit_loss > 0
          ? "+"
          : "";

      lines.push(
        `💰 الربح/الخسارة الفعلية: ${profitPrefix}$${displayValue(
          trade.realized_profit_loss
        )}`
      );
    }

    lines.push(
      `📌 سبب الإغلاق: ${escapeHtml(
        trade.close_reason_text ||
          closeReasonLabel(trade.close_reason)
      )}`
    );

    if (trade.close_note) {
      lines.push(
        `📝 ${escapeHtml(trade.close_note)}`
      );
    }
  }

  if (
    trade.asset_type === "option"
  ) {
    lines.push(
      "",
      `🛡️ المخاطرة: ${telegramRiskLabel(
        trade.risk_level
      )}`,
      `⏳ المتبقي للعقد: ${telegramTradingDaysLabel(
        trade.expiration_date
      )}`
    );
  }

  lines.push(
    "",
    `🗓️ ${riyadhTelegramDate()}`,
    `🕒 ${riyadhTime()}`
  );

  return telegramRequest(
    "sendMessage",
    {
      text: lines.join("\n"),
      parse_mode: "HTML",
      ...telegramReplyParameters(trade.telegram_message_id),
    }
  );
}

type PlatformTradeAlert = {
  id?: string | number | null;
  symbol: string;
  status?: string | null;
  entry_price?: number | null;
  stop_loss?: number | null;
  actual_exit_price?: number | null;
  realized_return_percent?: number | null;
  realized_profit_loss?: number | null;
  close_reason?: string | null;
  // نص سبب الإغلاق المختار من نافذة الإغلاق السريع، وملاحظة المدربة
  close_reason_text?: string | null;
  close_note?: string | null;
};

function platformAlertPayload(
  trade: PlatformTradeAlert,
  status: string
) {
  const symbol = trade.symbol;

  switch (status) {
    case "entered":
      return {
        alert_type: "entry",
        title: `تم الدخول — ${symbol}`,
        message:
          trade.entry_price !== null &&
          trade.entry_price !== undefined
            ? `تم الدخول على ${symbol} عند $${trade.entry_price}`
            : `تم الدخول على ${symbol}`,
        price:
          trade.entry_price ?? null,
      };

    case "open":
      return {
        alert_type: "custom",
        title: `الصفقة مفتوحة — ${symbol}`,
        message:
          `تم تحديث حالة صفقة ${symbol} إلى مفتوحة.`,
        price:
          trade.entry_price ?? null,
      };

    case "average_adjustment":
      return {
        alert_type: "average_adjustment",
        title: `تعديل المتوسط — ${symbol}`,
        message:
          "يمكن شراء عقد جديد أو سهم جديد لتعديل متوسط سعر الدخول، وفق خطة الصفقة وإدارة المخاطر.",
        price:
          trade.entry_price ?? null,
      };

    case "waiting":
      return {
        alert_type: "custom",
        title: `للمراقبة — ${symbol}`,
        message:
          "الصفقة حاليًا تحت المراقبة. يُرجى انتظار تأكيد الدخول أو التحديث القادم قبل اتخاذ أي إجراء.",
        price:
          trade.entry_price ?? null,
      };

    case "target1":
      return {
        alert_type: "target1",
        title: `تحقق الهدف الأول — ${symbol}`,
        message: `تحقق الهدف الأول لـ ${symbol}`,
        price: null,
      };

    case "target2":
      return {
        alert_type: "target2",
        title: `تحقق الهدف الثاني — ${symbol}`,
        message: `تحقق الهدف الثاني لـ ${symbol}`,
        price: null,
      };

    case "target3":
      return {
        alert_type: "target3",
        title: `تحقق الهدف الثالث — ${symbol}`,
        message: `تحقق الهدف الثالث لـ ${symbol}`,
        price: null,
      };

    case "stopped": {
      const realizedText =
        trade.realized_return_percent !== null &&
        trade.realized_return_percent !== undefined
          ? ` — العائد المحقق ${
              trade.realized_return_percent > 0
                ? "+"
                : ""
            }${trade.realized_return_percent}%`
          : "";

      return {
        alert_type: "stop_loss",
        title: `وقف خسارة — ${symbol}`,
        message:
          trade.actual_exit_price !== null &&
          trade.actual_exit_price !== undefined
            ? `تم إغلاق صفقة ${symbol} عند سعر خروج فعلي $${trade.actual_exit_price}${realizedText}`
            : `تم إغلاق صفقة ${symbol} على وقف الخسارة${realizedText}.`,
        price:
          trade.actual_exit_price ??
          trade.stop_loss ??
          null,
      };
    }

    case "closed": {
      const realizedText =
        trade.realized_return_percent !== null &&
        trade.realized_return_percent !== undefined
          ? ` — العائد المحقق ${
              trade.realized_return_percent > 0
                ? "+"
                : ""
            }${trade.realized_return_percent}%`
          : "";

      return {
        alert_type: "exit",
        title: `تم إغلاق الصفقة — ${symbol}`,
        message:
          trade.actual_exit_price !== null &&
          trade.actual_exit_price !== undefined
            ? `تم الخروج من صفقة ${symbol} عند $${trade.actual_exit_price}${realizedText}${closeReasonSuffix(trade)}`
            : `تم إنهاء تحديثات صفقة ${symbol}${realizedText}.${closeReasonSuffix(trade)}`,
        price:
          trade.actual_exit_price ?? null,
      };
    }

    default:
      return null;
  }
}

// رقم الصفقة في جدول التنبيهات (bigint): يربط كل تنبيه بصفقته حتى لا تختلط
// تنبيهات صفقتين مفتوحتين على نفس الشركة.
function alertTradeId(value: unknown) {
  const id = Number(value);

  return Number.isFinite(id) && id > 0
    ? id
    : null;
}

async function publishTradeStatusToPlatform(
  supabase: Awaited<
    ReturnType<typeof createClient>
  >,
  createdBy: string,
  trade: PlatformTradeAlert,
  status: string
) {
  const payload =
    platformAlertPayload(
      trade,
      status
    );

  if (!payload) {
    return null;
  }

  const {
    data: insertedStatusAlert,
    error,
  } = await supabase
    .from("alerts")
    .insert({
      symbol: trade.symbol,
      trade_id: alertTradeId(trade.id),
      alert_type:
        payload.alert_type,
      title:
        payload.title,
      message:
        payload.message,
      price:
        payload.price,
      status:
        "published",
      source:
        "manual",
      publish_to_platform:
        true,
      publish_to_telegram:
        false,
      created_by:
        createdBy,
      published_at:
        new Date().toISOString(),
    })
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(
      "تم تحديث حالة الصفقة، لكن تعذر إنشاء تنبيه المنصة: " +
        error.message
    );
  }

  return insertedStatusAlert?.id
    ? String(insertedStatusAlert.id)
    : null;
}


async function sendTradeUpdateTelegram(
  trade: {
    symbol?: string | null;
    company_name?: string | null;
    telegram_message_id?: number | null;
  },
  note: string
) {
  const symbol = escapeHtml(
    trade.symbol || ""
  );

  const companyName = escapeHtml(
    getArabicCompanyNameBySymbol(
      trade.symbol || "",
      trade.company_name
    )
  );

  const companyLine =
    companyName &&
    companyName !== symbol
      ? `${symbol} — ${companyName}`
      : symbol;

  const lines = [
    "📢 <b>تحديث الصفقة</b>",
    "",
    `<b>${companyLine || "صفقة"}</b>`,
    "",
    escapeHtml(note),
    "",
    `🗓️ ${riyadhTelegramDate()}`,
    `🕒 ${riyadhTime()}`,
  ];

  return telegramRequest(
    "sendMessage",
    {
      text: lines.join("\n"),
      parse_mode: "HTML",
      ...telegramReplyParameters(trade.telegram_message_id),
    }
  );
}

async function publishTradeUpdateToPlatform(
  supabase: Awaited<
    ReturnType<typeof createClient>
  >,
  createdBy: string,
  trade: {
    id?: string | number | null;
    symbol?: string | null;
    company_name?: string | null;
  },
  note: string
) {
  const symbol =
    String(trade.symbol || "")
      .trim()
      .toUpperCase();

  const title = symbol
    ? `تحديث الصفقة — ${symbol}`
    : "تحديث الصفقة";

  const { data: insertedStatusAlert, error } = await supabase
    .from("alerts")
    .insert({
      symbol: symbol || null,
      trade_id: alertTradeId(trade.id),
      alert_type: "custom",
      title,
      message: note,
      price: null,
      source: "manual",
      status: "published",
      publish_to_platform: true,
      publish_to_telegram: true,
      created_by: createdBy,
      published_at:
        new Date().toISOString(),
    })
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(
      "تم حفظ تحديث الصفقة، لكن تعذر نشره في تنبيهات المنصة: " +
        error.message
    );
  }

  return insertedStatusAlert?.id
    ? String(insertedStatusAlert.id)
    : null;
}


// صورة العقد التلقائية: ترسم في الخادم وتُرفع مع الصفقة، وترجع مسارها أو null.
async function uploadAutoContractImage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  card: ContractCardData
): Promise<string | null> {
  try {
    const raw = renderContractCardPng(withCurrentClock(card));

    if (!raw) return null;

    // شعار التداول الذهبي في منتصف صورة العقد
    const png = (await watermarkContractImage(raw)) || raw;

    const path = `${userId}/contracts/${Date.now()}-auto-${card.symbol.replace(/[^A-Z0-9]/g, "")}${png === raw ? ".png" : WATERMARK_SUFFIX}`;

    const { error } = await supabase.storage
      .from("trade-charts")
      .upload(path, png, {
        contentType: "image/png",
        cacheControl: "3600",
        upsert: false,
      });

    if (error) {
      console.error("AUTO CONTRACT IMAGE UPLOAD ERROR:", error);
      return null;
    }

    return path;
  } catch (error) {
    console.error("AUTO CONTRACT IMAGE ERROR:", error);
    return null;
  }
}

// من نموذج الصفقة الجديدة: الرمز والنوع والاسترايك والانتهاء من حقول الصفقة نفسها،
// والباقي (اسم الشركة، العرض والطلب، آخر سعر) من بطاقة المعاينة.
async function createAutoContractImage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  formData: FormData,
  symbol: string,
  optionType: string | null
): Promise<string | null> {
  const card = parseContractCardData(
    String(formData.get("contract_card_data") || "").slice(0, 2000)
  );
  const strike = numberOrNull(formData.get("strike_price"));
  const expiry = String(formData.get("expiration_date") || "").trim();

  if (!card || strike === null || !/^\d{4}-\d{2}-\d{2}$/.test(expiry)) {
    return null;
  }

  return uploadAutoContractImage(supabase, userId, {
    ...card,
    companyName: card.companyName || englishCompanyName(symbol),
    symbol,
    optionType: optionType === "put" ? "put" : "call",
    strike,
    expiry,
  });
}

// لصفقة محفوظة بدون صورة عقد (مثلاً عند إعادة النشر): قيم تقريبية من بيانات الصفقة
async function createAutoContractImageForTrade(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  trade: Record<string, unknown>
): Promise<string | null> {
  const symbol = String(trade.symbol || "").trim().toUpperCase();
  const strike = Number(trade.strike_price);
  const expiry = String(trade.expiration_date || "").slice(0, 10);

  if (!symbol || !(strike > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(expiry)) {
    return null;
  }

  const card = contractCardDefaults({
    symbol,
    companyName: englishCompanyName(symbol),
    optionType: String(trade.option_type || "call"),
    strike,
    expiry,
    entry: trade.option_entry_price ?? trade.entry_price,
    entryZone: String(trade.entry_zone || ""),
  });

  return uploadAutoContractImage(supabase, userId, card);
}

async function createTradeInternal(
  formData: FormData
): Promise<string | number | null> {
  const {
    supabase,
    user,
  } = await checkAdmin();

  const assetType = String(
    formData.get("asset_type") ||
      "option"
  );

  const optionType =
    assetType === "option"
      ? String(
          formData.get("option_type") ||
            "call"
        )
      : null;

  const symbol = String(
    formData.get("symbol") || ""
  )
    .trim()
    .toUpperCase();

  if (!symbol) {
    throw new Error(
      "رمز الشركة مطلوب."
    );
  }

  const companyName =
    getArabicCompanyNameBySymbol(symbol);

  let companyLogoPath =
    String(
      formData.get(
        "company_logo_path"
      ) || ""
    ).trim() || null;

  if (
    companyLogoPath &&
    !companyLogoPath.startsWith(
      `${user.id}/`
    )
  ) {
    throw new Error(
      "مسار شعار الشركة غير صالح."
    );
  }

  // لا يوجد شعار مرفوع؟ نستخدم الشعار المحفوظ للشركة تلقائياً
  if (!companyLogoPath) {
    companyLogoPath =
      await copySavedCompanyLogo(
        symbol,
        user.id
      );
  }

  const chartImagePath =
    String(
      formData.get(
        "chart_image_path"
      ) || ""
    ).trim() || null;

  if (
    chartImagePath &&
    !chartImagePath.startsWith(
      `${user.id}/`
    )
  ) {
    throw new Error(
      "مسار صورة الشارت غير صالح."
    );
  }

  let contractImagePath =
    String(
      formData.get(
        "contract_image_path"
      ) || ""
    ).trim() || null;

  if (
    contractImagePath &&
    !contractImagePath.startsWith(
      `${user.id}/`
    )
  ) {
    throw new Error(
      "مسار صورة العقد غير صالح."
    );
  }

  // صورة عقد مرفوعة: نضع عليها شعار التداول الذهبي في المنتصف
  if (contractImagePath && assetType === "option") {
    contractImagePath = await ensureWatermarkedContract(supabase, contractImagePath);
  }

  // لا توجد صورة عقد مرفوعة؟ نرسم صورة العقد التلقائية من بيانات الصفقة ونرفعها
  if (
    !contractImagePath &&
    assetType === "option" &&
    formData.get("auto_contract_card") === "on"
  ) {
    contractImagePath =
      await createAutoContractImage(
        supabase,
        user.id,
        formData,
        symbol,
        optionType
      );
  }

  const expectedSuccessRate =
    numberOrNull(
      formData.get(
        "expected_success_rate"
      )
    );

  if (
    expectedSuccessRate !== null &&
    (
      expectedSuccessRate < 20 ||
      expectedSuccessRate > 100
    )
  ) {
    throw new Error(
      "نسبة النجاح المتوقعة يجب أن تكون بين 20% و100%."
    );
  }

  const expectedProfit =
    String(
      formData.get(
        "expected_profit"
      ) || ""
    ).trim() || null;

  const optionEntryPrice =
    assetType === "option"
      ? numberOrNull(
          formData.get(
            "option_entry_price"
          )
        )
      : null;

  if (
    optionEntryPrice !== null &&
    optionEntryPrice <= 0
  ) {
    throw new Error(
      "سعر شراء عقد الأوبشن يجب أن يكون أكبر من صفر."
    );
  }

  const quantity = numberOrNull(
    formData.get("quantity")
  );

  if (
    quantity !== null &&
    quantity <= 0
  ) {
    throw new Error(
      "الكمية يجب أن تكون أكبر من صفر."
    );
  }

  const sendToSite = checked(
    formData,
    "send_to_site"
  );

  // خيار Telegram محدد افتراضيًا في الصفقة الجديدة، لكن «حفظ كمسودة» لا يرسل للقناة
  const sendToTelegram =
    checked(
      formData,
      "send_to_telegram"
    ) &&
    formData.get("save_draft") !== "1";

  const tradePayload = {
    symbol,

    company_name:
      companyName,

    asset_type: assetType,

    trading_style: String(
      formData.get(
        "trading_style"
      ) || "scalp"
    ),

    option_type: optionType,

    strike_price: numberOrNull(
      formData.get(
        "strike_price"
      )
    ),

    expiration_date:
      String(
        formData.get(
          "expiration_date"
        ) || ""
      ) || null,

    // المضاربة اللحظية مخاطرتها عالية تلقائيًا ما لم تُختر درجة أخرى
    risk_level:
      normalizeRiskLevel(
        formData.get(
          "risk_level"
        ) ||
          (String(formData.get("trading_style") || "scalp") === "scalp"
            ? "high"
            : "medium")
      ),

    entry_price: numberOrNull(
      formData.get(
        "entry_price"
      )
    ),

    option_entry_price:
      optionEntryPrice,

    quantity,

    entry_zone:
      String(
        formData.get(
          "entry_zone"
        ) || ""
      ).trim() || null,

    chart_entry_price: numberOrNull(
      formData.get(
        "chart_entry_price"
      )
    ),

    chart_entry_zone:
      String(
        formData.get(
          "chart_entry_zone"
        ) || ""
      ).trim() || null,

    ...supportResistanceFields(formData),

    // 🎯 أهداف الشارت الجديدة
    chart_target_1: numberOrNull(
      formData.get("chart_target_1")
    ),
    chart_target_2: numberOrNull(
      formData.get("chart_target_2")
    ),
    chart_target_3: numberOrNull(
      formData.get("chart_target_3")
    ),
    chart_target_4: numberOrNull(
      formData.get("chart_target_4")
    ),
    chart_target_5: numberOrNull(
      formData.get("chart_target_5")
    ),
    chart_target_6: numberOrNull(
      formData.get("chart_target_6")
    ),

    // 💰 أهداف العقد الجديدة
    contract_target_1:
      assetType === "option"
        ? numberOrNull(
            formData.get("contract_target_1")
          )
        : null,
    contract_target_2:
      assetType === "option"
        ? numberOrNull(
            formData.get("contract_target_2")
          )
        : null,
    contract_target_3:
      assetType === "option"
        ? numberOrNull(
            formData.get("contract_target_3")
          )
        : null,
    contract_target_4:
      assetType === "option"
        ? numberOrNull(
            formData.get("contract_target_4")
          )
        : null,
    contract_target_5:
      assetType === "option"
        ? numberOrNull(
            formData.get("contract_target_5")
          )
        : null,
    contract_target_6:
      assetType === "option"
        ? numberOrNull(
            formData.get("contract_target_6")
          )
        : null,

    stop_loss: numberOrNull(
      formData.get(
        "stop_loss"
      )
    ),

    // صلاحية الدخول التلقائية: تصبح غير صالحة بعد المدة المختارة أو عند تحقق أول هدف
    entry_status: "valid",
    entry_valid_until: entryValidUntil(
      formData.get("entry_valid_minutes")
    ),

    status: String(
      formData.get("status") ||
        "waiting"
    ),

    notes:
      String(
        formData.get(
          "notes"
        ) || ""
      ).trim() || null,

    company_logo_path:
      companyLogoPath,

    chart_image_path:
      chartImagePath,

    contract_image_path:
      contractImagePath,

    expected_success_rate:
      expectedSuccessRate,

    expected_profit:
      expectedProfit,

    send_to_site:
      sendToSite,

    send_to_telegram:
      sendToTelegram,

    created_by: user.id,

    updated_at:
      new Date().toISOString(),
  };

  const {
    data: createdTrade,
    error,
  } = await supabase
    .from("trades")
    .insert(tradePayload)
    .select("id")
    .single();

  if (error) {
    const filesToRemove = [
      companyLogoPath,
      chartImagePath,
      contractImagePath,
    ].filter(
      (path): path is string =>
        Boolean(path)
    );

    if (filesToRemove.length > 0) {
      await supabase.storage
        .from("trade-charts")
        .remove(filesToRemove);
    }

    throw new Error(
      "تعذر حفظ الصفقة: " +
        error.message
    );
  }

  if (sendToTelegram) {
    await sendNewTradeTelegram(
      supabase,
      tradePayload,
      "new",
      createdTrade?.id ?? null
    );
  }

  if (sendToSite && createdTrade?.id) {
    const pushTradeId = createdTrade.id;

    // إشعارات الأجهزة تُرسل بعد الرد، فلا تنتظر المدربة انتهاءها
    after(async () => {
      try {
        const pushResult =
          await sendNewTradePush(
            tradePayload
          );

        console.log(
          "NEW TRADE PUSH RESULT",
          {
            symbol: tradePayload.symbol,
            total: pushResult.total ?? null,
            sent: pushResult.sent,
            failed: pushResult.failed,
          }
        );

        if (pushResult.sent > 0) {
          const { error: pushMarkError } =
            await supabase
              .from("trades")
              .update({
                push_sent_at:
                  new Date().toISOString(),
              })
              .eq("id", pushTradeId);

          if (pushMarkError) {
            console.error(
              "NEW TRADE PUSH MARK ERROR:",
              pushMarkError
            );
          }
        }
      } catch (pushError) {
        console.error(
          "NEW TRADE PUSH AFTER ERROR:",
          pushError
        );
      }
    });
  }

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath("/admin");
  revalidatePath(
    "/dashboard"
  );
  revalidatePath(
    "/dashboard/trading"
  );

  return createdTrade?.id ?? null;
}

// الدعم والمقاومة: نص حر مثل «690 / 680».
// نرسلها بس إذا النموذج فيه الحقلين، عشان نموذج ما فيه الحقول ما يمسح القيم المحفوظة.
function supportResistanceFields(
  formData: FormData
) {
  const fields: {
    support_levels?: string | null;
    resistance_levels?: string | null;
  } = {};

  if (formData.has("support_levels")) {
    fields.support_levels =
      String(
        formData.get("support_levels") || ""
      ).trim() || null;
  }

  if (formData.has("resistance_levels")) {
    fields.resistance_levels =
      String(
        formData.get("resistance_levels") || ""
      ).trim() || null;
  }

  return fields;
}

export async function createTrade(
  formData: FormData
) {
  await createTradeInternal(formData);
}

export async function updateTrade(
  formData: FormData
) {
  const {
    supabase,
    user,
  } = await checkAdmin();

  const tradeId = String(
    formData.get("trade_id") || ""
  );

  if (!tradeId) {
    throw new Error(
      "معرّف الصفقة غير موجود."
    );
  }

  const {
    data: existingTrade,
    error: existingTradeError,
  } = await supabase
    .from("trades")
    .select(`
      symbol,
      company_name,
      asset_type,
      trading_style,
      option_type,
      strike_price,
      expiration_date,
      risk_level,
      entry_price,
      entry_zone,
      chart_entry_price,
      chart_entry_zone,
      chart_target_1,
      chart_target_2,
      chart_target_3,
      chart_target_4,
      chart_target_5,
      chart_target_6,
      contract_target_1,
      contract_target_2,
      contract_target_3,
      contract_target_4,
      contract_target_5,
      contract_target_6,
      stop_loss,
      status,
      notes,
      company_logo_path,
      chart_image_path,
      contract_image_path,
      expected_success_rate,
      expected_profit,
      option_entry_price,
      actual_exit_price,
      realized_return_percent,
      realized_profit_loss,
      quantity,
      close_reason,
      closed_at,
      send_to_site,
      send_to_telegram
    `)
    .eq("id", tradeId)
    .maybeSingle();

  if (
    existingTradeError ||
    !existingTrade
  ) {
    throw new Error(
      "تعذر قراءة الصفقة الحالية: " +
        (
          existingTradeError?.message ||
          "الصفقة غير موجودة."
        )
    );
  }

  const companyName =
    getArabicCompanyNameBySymbol(
      existingTrade.symbol,
      existingTrade.company_name
    );

  const oldCompanyLogoPath =
    existingTrade.company_logo_path ||
    null;

  const newCompanyLogoPath =
    String(
      formData.get(
        "company_logo_path"
      ) || ""
    ).trim() || null;

  const companyLogoWasReplaced =
    newCompanyLogoPath !==
    oldCompanyLogoPath;

  if (
    newCompanyLogoPath &&
    companyLogoWasReplaced &&
    !newCompanyLogoPath.startsWith(
      `${user.id}/`
    )
  ) {
    throw new Error(
      "مسار شعار الشركة الجديد غير صالح."
    );
  }

  const oldChartPath =
    existingTrade.chart_image_path ||
    null;

  const newChartPath =
    String(
      formData.get(
        "chart_image_path"
      ) || ""
    ).trim() || null;

  const chartWasReplaced =
    newChartPath &&
    newChartPath !==
      oldChartPath;

  if (
    chartWasReplaced &&
    !newChartPath.startsWith(
      `${user.id}/`
    )
  ) {
    throw new Error(
      "مسار صورة الشارت الجديدة غير صالح."
    );
  }

  const oldContractPath =
    existingTrade.contract_image_path ||
    null;

  let newContractPath =
    String(
      formData.get(
        "contract_image_path"
      ) || ""
    ).trim() || null;

  const contractWasReplaced =
    newContractPath &&
    newContractPath !==
      oldContractPath;

  if (
    contractWasReplaced &&
    newContractPath &&
    !newContractPath.startsWith(
      `${user.id}/`
    )
  ) {
    throw new Error(
      "مسار صورة العقد الجديدة غير صالح."
    );
  }

  // صورة عقد جديدة: نضع عليها شعار التداول الذهبي في المنتصف
  if (contractWasReplaced) {
    newContractPath = await ensureWatermarkedContract(supabase, newContractPath);
  }

  const expectedSuccessRate =
    numberOrNull(
      formData.get(
        "expected_success_rate"
      )
    );

  if (
    expectedSuccessRate !== null &&
    (
      expectedSuccessRate < 20 ||
      expectedSuccessRate > 100
    )
  ) {
    throw new Error(
      "نسبة النجاح المتوقعة يجب أن تكون بين 20% و100%."
    );
  }

  const expectedProfit =
    String(
      formData.get(
        "expected_profit"
      ) || ""
    ).trim() || null;

  const optionEntryPrice =
    existingTrade.asset_type === "option"
      ? numberOrNull(
          formData.get(
            "option_entry_price"
          )
        )
      : null;

  if (
    optionEntryPrice !== null &&
    optionEntryPrice <= 0
  ) {
    throw new Error(
      "سعر شراء عقد الأوبشن يجب أن يكون أكبر من صفر."
    );
  }

  const quantity = numberOrNull(
    formData.get("quantity")
  );

  if (
    quantity !== null &&
    quantity <= 0
  ) {
    throw new Error(
      "الكمية يجب أن تكون أكبر من صفر."
    );
  }

  const newStatus = String(
    formData.get("status") ||
      "waiting"
  );

  const sendToTelegram =
    checked(
      formData,
      "send_to_telegram"
    );

  const updatePayload = {
    company_name:
      companyName,

    trading_style: String(
      formData.get(
        "trading_style"
      ) ||
        existingTrade.trading_style ||
        "scalp"
    ),

    risk_level:
      normalizeRiskLevel(
        formData.get(
          "risk_level"
        ) ||
          existingTrade.risk_level ||
          "medium"
      ),

    entry_price: numberOrNull(
      formData.get(
        "entry_price"
      )
    ),

    option_entry_price:
      optionEntryPrice,

    quantity,

    entry_zone:
      String(
        formData.get(
          "entry_zone"
        ) || ""
      ).trim() || null,

    chart_entry_price: numberOrNull(
      formData.get(
        "chart_entry_price"
      )
    ),

    chart_entry_zone:
      String(
        formData.get(
          "chart_entry_zone"
        ) || ""
      ).trim() || null,

    ...supportResistanceFields(formData),

    // 🎯 أهداف الشارت الجديدة
    chart_target_1: numberOrNull(
      formData.get("chart_target_1")
    ),
    chart_target_2: numberOrNull(
      formData.get("chart_target_2")
    ),
    chart_target_3: numberOrNull(
      formData.get("chart_target_3")
    ),
    chart_target_4: numberOrNull(
      formData.get("chart_target_4")
    ),
    chart_target_5: numberOrNull(
      formData.get("chart_target_5")
    ),
    chart_target_6: numberOrNull(
      formData.get("chart_target_6")
    ),

    // 💰 أهداف العقد الجديدة
    contract_target_1:
      existingTrade.asset_type === "option"
        ? numberOrNull(
            formData.get("contract_target_1")
          )
        : null,
    contract_target_2:
      existingTrade.asset_type === "option"
        ? numberOrNull(
            formData.get("contract_target_2")
          )
        : null,
    contract_target_3:
      existingTrade.asset_type === "option"
        ? numberOrNull(
            formData.get("contract_target_3")
          )
        : null,
    contract_target_4:
      existingTrade.asset_type === "option"
        ? numberOrNull(
            formData.get("contract_target_4")
          )
        : null,
    contract_target_5:
      existingTrade.asset_type === "option"
        ? numberOrNull(
            formData.get("contract_target_5")
          )
        : null,
    contract_target_6:
      existingTrade.asset_type === "option"
        ? numberOrNull(
            formData.get("contract_target_6")
          )
        : null,

    stop_loss: numberOrNull(
      formData.get(
        "stop_loss"
      )
    ),

    status: newStatus,

    notes:
      String(
        formData.get(
          "notes"
        ) || ""
      ).trim() || null,

    company_logo_path:
      newCompanyLogoPath,

    chart_image_path:
      newChartPath,

    contract_image_path:
      newContractPath,

    expected_success_rate:
      expectedSuccessRate,

    expected_profit:
      expectedProfit,

    send_to_site:
      checked(
        formData,
        "send_to_site"
      ),

    send_to_telegram:
      sendToTelegram,

    updated_at:
      new Date().toISOString(),
  };

  const { error } = await supabase
    .from("trades")
    .update(updatePayload)
    .eq("id", tradeId);

  if (error) {
    const uploadedReplacementFiles = [
      companyLogoWasReplaced &&
      newCompanyLogoPath
        ? newCompanyLogoPath
        : null,
      chartWasReplaced
        ? newChartPath
        : null,
      contractWasReplaced
        ? newContractPath
        : null,
    ].filter(
      (path): path is string =>
        Boolean(path)
    );

    if (
      uploadedReplacementFiles.length >
      0
    ) {
      await supabase.storage
        .from("trade-charts")
        .remove(
          uploadedReplacementFiles
        );
    }

    throw new Error(
      "تعذر تعديل الصفقة: " +
        error.message
    );
  }

  if (
    companyLogoWasReplaced &&
    oldCompanyLogoPath
  ) {
    await supabase.storage
      .from("trade-charts")
      .remove([
        oldCompanyLogoPath,
      ]);
  }

  if (
    chartWasReplaced &&
    oldChartPath
  ) {
    await supabase.storage
      .from("trade-charts")
      .remove([
        oldChartPath,
      ]);
  }

  if (
    contractWasReplaced &&
    oldContractPath
  ) {
    await supabase.storage
      .from("trade-charts")
      .remove([
        oldContractPath,
      ]);
  }

  if (sendToTelegram) {
    await sendNewTradeTelegram(
      supabase,
      {
        ...existingTrade,
        ...updatePayload,
      },
      "update"
    );
  }

  if (
    updatePayload.send_to_site &&
    newStatus !==
      existingTrade.status
  ) {
    await publishTradeStatusToPlatform(
      supabase,
      user.id,
      {
        ...existingTrade,
        ...updatePayload,
        id: tradeId,
      },
      newStatus
    );
  }

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath("/admin");
  revalidatePath(
    "/dashboard"
  );
  revalidatePath(
    "/dashboard/trading"
  );
  revalidatePath(
    "/dashboard/alerts"
  );
}

type TargetAchievementConfig = {
  alertType: string;
  hitColumn: string;
  priceColumn: string;
  title: string;
  shortLabel: string;
  kind: "chart" | "contract";
};

function targetAchievementConfig(
  alertType: string
): TargetAchievementConfig | null {
  const configs: Record<
    string,
    TargetAchievementConfig
  > = {
    chart_target1: {
      alertType: "chart_target1",
      hitColumn: "chart_target_1_hit_at",
      priceColumn: "chart_target_1",
      title: "🎯 تحقق هدف الشارت الأول",
      shortLabel: "هدف الشارت الأول",
      kind: "chart",
    },
    chart_target2: {
      alertType: "chart_target2",
      hitColumn: "chart_target_2_hit_at",
      priceColumn: "chart_target_2",
      title: "🎯 تحقق هدف الشارت الثاني",
      shortLabel: "هدف الشارت الثاني",
      kind: "chart",
    },
    chart_target3: {
      alertType: "chart_target3",
      hitColumn: "chart_target_3_hit_at",
      priceColumn: "chart_target_3",
      title: "🎯 🏆 تحقق هدف الشارت الثالث",
      shortLabel: "هدف الشارت الثالث",
      kind: "chart",
    },
    chart_target4: {
      alertType: "chart_target4",
      hitColumn: "chart_target_4_hit_at",
      priceColumn: "chart_target_4",
      title: "🎯 🚀 تحقق هدف الشارت الرابع",
      shortLabel: "هدف الشارت الرابع",
      kind: "chart",
    },
    chart_target5: {
      alertType: "chart_target5",
      hitColumn: "chart_target_5_hit_at",
      priceColumn: "chart_target_5",
      title: "🎯 ✈️ تحقق هدف الشارت الخامس",
      shortLabel: "هدف الشارت الخامس",
      kind: "chart",
    },
    chart_target6: {
      alertType: "chart_target6",
      hitColumn: "chart_target_6_hit_at",
      priceColumn: "chart_target_6",
      title: "🎯 🔥 تحقق هدف الشارت السادس",
      shortLabel: "هدف الشارت السادس",
      kind: "chart",
    },

    contract_target1: {
      alertType: "contract_target1",
      hitColumn: "contract_target_1_hit_at",
      priceColumn: "contract_target_1",
      title: "💰 تحقق هدف العقد الأول",
      shortLabel: "هدف العقد الأول",
      kind: "contract",
    },
    contract_target2: {
      alertType: "contract_target2",
      hitColumn: "contract_target_2_hit_at",
      priceColumn: "contract_target_2",
      title: "💰 تحقق هدف العقد الثاني",
      shortLabel: "هدف العقد الثاني",
      kind: "contract",
    },
    contract_target3: {
      alertType: "contract_target3",
      hitColumn: "contract_target_3_hit_at",
      priceColumn: "contract_target_3",
      title: "💰 🏆 تحقق هدف العقد الثالث",
      shortLabel: "هدف العقد الثالث",
      kind: "contract",
    },
    contract_target4: {
      alertType: "contract_target4",
      hitColumn: "contract_target_4_hit_at",
      priceColumn: "contract_target_4",
      title: "💰 🚀 تحقق هدف العقد الرابع",
      shortLabel: "هدف العقد الرابع",
      kind: "contract",
    },
    contract_target5: {
      alertType: "contract_target5",
      hitColumn: "contract_target_5_hit_at",
      priceColumn: "contract_target_5",
      title: "💰 ✈️ تحقق هدف العقد الخامس",
      shortLabel: "هدف العقد الخامس",
      kind: "contract",
    },
    contract_target6: {
      alertType: "contract_target6",
      hitColumn: "contract_target_6_hit_at",
      priceColumn: "contract_target_6",
      title: "💰 🔥 تحقق هدف العقد السادس",
      shortLabel: "هدف العقد السادس",
      kind: "contract",
    },
  };

  return configs[alertType] || null;
}

async function sendTargetAchievementTelegram(
  trade: {
    symbol?: string | null;
    telegram_message_id?: number | null;
  },
  config: TargetAchievementConfig,
  targetPrice: number | null
) {
  const symbol = displayValue(
    trade.symbol || ""
  );

  const lines = [
    `<b>${config.title}</b>`,
    "",
    `📊 الرمز: <b>${symbol}</b>`,
  ];

  if (targetPrice !== null) {
    lines.push(
      `💰 السعر: ${displayDollar(
        targetPrice
      )}`
    );
  }

  lines.push(
    "",
    `🗓️ ${riyadhTelegramDate()}`,
    `🕒 ${riyadhTime()}`
  );

  return telegramRequest(
    "sendMessage",
    {
      text: lines.join("\n"),
      parse_mode: "HTML",
      ...telegramReplyParameters(trade.telegram_message_id),
    }
  );
}

async function publishTargetAchievementToPlatform(
  supabase: Awaited<
    ReturnType<typeof createClient>
  >,
  createdBy: string,
  tradeId: string,
  symbol: string,
  config: TargetAchievementConfig,
  targetPrice: number | null
) {
  const message =
    targetPrice !== null
      ? `${config.shortLabel} لـ ${symbol} تحقق عند $${targetPrice}`
      : `${config.shortLabel} لـ ${symbol} تحقق`;

  const { data: insertedTargetAlert, error } = await supabase
    .from("alerts")
    .insert({
      symbol: symbol || null,
      trade_id: alertTradeId(tradeId),
      alert_type: config.alertType,
      title: config.title,
      message,
      price: targetPrice,
      source: "manual",
      status: "published",
      publish_to_platform: true,
      publish_to_telegram: false,
      tradingview_payload: {
        trade_id: tradeId,
        manual_target_fallback: true,
        source_page: "manage_trades",
      },
      created_by: createdBy,
      published_at:
        new Date().toISOString(),
    })
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(
      "تم تسجيل تحقق الهدف داخل الصفقة، لكن تعذر إنشاء تنبيه المنصة: " +
        error.message
    );
  }

  return insertedTargetAlert?.id
    ? String(insertedTargetAlert.id)
    : null;
}

export async function updateTradeTargetAchievement(
  formData: FormData
) {
  const { supabase, user } = await checkAdmin();

  const tradeId = String(
    formData.get("trade_id") || ""
  ).trim();

  const alertType = String(
    formData.get("target_alert_type") || ""
  ).trim();

  if (!tradeId) {
    throw new Error("معرّف الصفقة غير موجود.");
  }

  const config = targetAchievementConfig(alertType);

  if (!config) {
    throw new Error(
      "نوع هدف الشارت أو العقد غير صالح."
    );
  }

  const { data: trade, error: tradeError } =
    await supabase
      .from("trades")
      .select(`
        symbol,
        asset_type,
        chart_target_1,
        chart_target_2,
        chart_target_3,
        chart_target_4,
        chart_target_5,
        chart_target_6,
        contract_target_1,
        contract_target_2,
        contract_target_3,
        contract_target_4,
        contract_target_5,
        contract_target_6,
        chart_target_1_hit_at,
        chart_target_2_hit_at,
        chart_target_3_hit_at,
        chart_target_4_hit_at,
        chart_target_5_hit_at,
        chart_target_6_hit_at,
        contract_target_1_hit_at,
        contract_target_2_hit_at,
        contract_target_3_hit_at,
        contract_target_4_hit_at,
        contract_target_5_hit_at,
        contract_target_6_hit_at,
        send_to_site,
        telegram_message_id,
        send_to_telegram
      `)
      .eq("id", tradeId)
      .maybeSingle();

  if (tradeError || !trade) {
    throw new Error(
      "تعذر قراءة الصفقة: " +
        (tradeError?.message || "الصفقة غير موجودة.")
    );
  }

  if (
    config.kind === "contract" &&
    trade.asset_type !== "option"
  ) {
    throw new Error(
      "لا يمكن تسجيل هدف عقد لصفقة سهم."
    );
  }

  const tradeRecord =
    trade as unknown as Record<string, unknown>;

  const existingHit =
    tradeRecord[config.hitColumn];

  // إذا كان الهدف متحققًا، فالضغط عليه مرة أخرى يلغي التحقق.
  if (existingHit) {
    const now = new Date().toISOString();

    const { error: resetError } =
      await supabase
        .from("trades")
        .update({
          [config.hitColumn]: null,
          updated_at: now,
        })
        .eq("id", tradeId);

    if (resetError) {
      throw new Error(
        "تعذر إلغاء تحقق الهدف: " +
          resetError.message
      );
    }

    revalidatePath("/admin/manage-trades");
    revalidatePath("/admin/trading");
    revalidatePath("/admin");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/trading");
    revalidatePath("/dashboard/alerts");
    revalidatePath("/dashboard/alerts/archive");

    return;
  }

  const rawTargetPrice =
    tradeRecord[config.priceColumn];

  const targetPrice =
    rawTargetPrice === null ||
    rawTargetPrice === undefined
      ? null
      : Number(rawTargetPrice);

  if (
    targetPrice === null ||
    !Number.isFinite(targetPrice)
  ) {
    throw new Error(
      `لا توجد قيمة محفوظة لـ ${config.shortLabel}.`
    );
  }

  const now = new Date().toISOString();

  const { error: updateError } =
    await supabase
      .from("trades")
      .update({
        [config.hitColumn]: now,
        updated_at: now,
        // أي هدف تحقق: الصفقة لم تعد صالحة للدخول
        entry_status: "invalid",
      })
      .eq("id", tradeId);

  if (updateError) {
    throw new Error(
      "تعذر تسجيل تحقق الهدف داخل الصفقة: " +
        updateError.message
    );
  }

  // التنبيهات ترسل عند تسجيل التحقق فقط، وليس عند إلغائه.
  let targetAlertId: string | null = null;

  if (trade.send_to_site) {
    targetAlertId = await publishTargetAchievementToPlatform(
      supabase,
      user.id,
      tradeId,
      String(trade.symbol || "")
        .trim()
        .toUpperCase(),
      config,
      targetPrice
    );
  }

  if (trade.send_to_telegram) {
    const targetTelegramSent =
      await sendTargetAchievementTelegram(
        trade,
        config,
        targetPrice
      );

    await saveAlertTelegramStatus(
      targetAlertId,
      Boolean(targetTelegramSent)
    );
  }

  // إذا كان هذا آخر هدف: إغلاق الصفقة وإرسال رسالة "جميع الأهداف"
  try {
    await closeTradeIfAllTargetsHit(tradeId, user.id);
  } catch (allTargetsError) {
    console.error(
      "ALL TARGETS CHECK ERROR:",
      allTargetsError
    );
  }

  revalidatePath("/admin/manage-trades");
  revalidatePath("/admin/trading");
  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/trading");
  revalidatePath("/dashboard/alerts");
  revalidatePath("/dashboard/alerts/archive");
}


export async function updateTradeStatus(
  formData: FormData
) {
  const {
    supabase,
    user,
  } = await checkAdmin();

  const tradeId = String(
    formData.get("trade_id") || ""
  );

  const status = String(
    formData.get("status") || ""
  );

  const allowedStatuses = [
    "waiting",
    "entered",
    "open",
    "average_adjustment",
    "target1",
    "target2",
    "target3",
    "stopped",
    "closed",
  ];

  if (!tradeId) {
    throw new Error(
      "معرّف الصفقة غير موجود."
    );
  }

  if (
    !allowedStatuses.includes(
      status
    )
  ) {
    throw new Error(
      "حالة الصفقة غير صالحة."
    );
  }

  const {
    data: trade,
    error: tradeError,
  } = await supabase
    .from("trades")
    .select(`
      symbol,
      asset_type,
      trading_style,
      option_type,
      strike_price,
      expiration_date,
      risk_level,
      entry_price,
      entry_zone,
      chart_target_1,
      chart_target_2,
      chart_target_3,
      chart_target_4,
      chart_target_5,
      chart_target_6,
      contract_target_1,
      contract_target_2,
      contract_target_3,
      contract_target_4,
      contract_target_5,
      contract_target_6,
      stop_loss,
      status,
      notes,
      chart_image_path,
      contract_image_path,
      expected_success_rate,
      expected_profit,
      send_to_site,
      telegram_message_id,
      send_to_telegram
    `)
    .eq("id", tradeId)
    .maybeSingle();

  if (
    tradeError ||
    !trade
  ) {
    throw new Error(
      "تعذر قراءة الصفقة: " +
        (
          tradeError?.message ||
          "الصفقة غير موجودة."
        )
    );
  }

  if (trade.status === status) {
    revalidatePath(
      "/admin/manage-trades"
    );
    return;
  }

  const { error } =
    await supabase
      .from("trades")
      .update({
        status,
        updated_at:
          new Date().toISOString(),
      })
      .eq("id", tradeId);

  if (error) {
    throw new Error(
      "تعذر تحديث حالة الصفقة: " +
        error.message
    );
  }

  if (
    trade.send_to_telegram
  ) {
    await sendStatusTelegram(
      {
        ...trade,
        status,
      },
      status
    );

    // إغلاق يدوي لصفقة أوبشن رابحة: تُرسل بطاقة الربح مع الرسالة
    if (status === "closed") {
      await sendManualCloseProfitCard(tradeId).catch(
        (cardError) => {
          console.error(
            "MANUAL CLOSE PROFIT CARD ERROR:",
            cardError
          );
        }
      );
    }
  }

  if (trade.send_to_site) {
    await publishTradeStatusToPlatform(
      supabase,
      user.id,
      {
        ...trade,
        status,
        id: tradeId,
      },
      status
    );
  }

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath("/admin");
  revalidatePath(
    "/dashboard"
  );
  revalidatePath(
    "/dashboard/trading"
  );
  revalidatePath(
    "/dashboard/alerts"
  );
}

export async function closeTradeWithResult(
  formData: FormData
) {
  const {
    supabase,
    user,
  } = await checkAdmin();

  const tradeId = String(
    formData.get("trade_id") || ""
  );

  const status = String(
    formData.get("status") || ""
  );

  if (!tradeId) {
    throw new Error(
      "معرّف الصفقة غير موجود."
    );
  }

  if (
    status !== "closed" &&
    status !== "stopped"
  ) {
    throw new Error(
      "حالة الإغلاق غير صالحة."
    );
  }

  const actualExitPrice = numberOrNull(
    formData.get("actual_exit_price")
  );

  if (
    actualExitPrice === null ||
    actualExitPrice <= 0
  ) {
    throw new Error(
      "سعر الخروج الفعلي مطلوب ويجب أن يكون أكبر من صفر."
    );
  }

  const submittedQuantity =
    numberOrNull(
      formData.get("quantity")
    );

  if (
    submittedQuantity !== null &&
    submittedQuantity <= 0
  ) {
    throw new Error(
      "الكمية يجب أن تكون أكبر من صفر."
    );
  }

  const submittedOptionEntryPrice =
    numberOrNull(
      formData.get(
        "option_entry_price"
      )
    );

  if (
    submittedOptionEntryPrice !== null &&
    submittedOptionEntryPrice <= 0
  ) {
    throw new Error(
      "سعر شراء العقد يجب أن يكون أكبر من صفر."
    );
  }

  const requestedCloseReason = String(
    formData.get("close_reason") ||
      (
        status === "stopped"
          ? "stop_loss"
          : "manual_exit"
      )
  );

  // نافذة الإغلاق السريع في صفحة الأوبشن/الأسهم
  const quickReason =
    QUICK_CLOSE_REASONS[
      String(formData.get("quick_reason") || "")
    ] || null;

  const closeNote =
    String(formData.get("close_note") || "")
      .trim()
      .slice(0, 300) || null;

  const returnTo = String(
    formData.get("return_to") || ""
  );

  const allowedCloseReasons = [
    "target",
    "manual_exit",
    "stop_loss",
    "plan_end",
  ];

  const closeReason = quickReason
    ? quickReason.stored
    : allowedCloseReasons.includes(
      requestedCloseReason
    )
      ? requestedCloseReason
      : (
          status === "stopped"
            ? "stop_loss"
            : "manual_exit"
        );

  const {
    data: trade,
    error: tradeError,
  } = await supabase
    .from("trades")
    .select(`
      symbol,
      asset_type,
      trading_style,
      option_type,
      strike_price,
      expiration_date,
      risk_level,
      entry_price,
      option_entry_price,
      entry_zone,
      chart_target_1,
      chart_target_2,
      chart_target_3,
      chart_target_4,
      chart_target_5,
      chart_target_6,
      contract_target_1,
      contract_target_2,
      contract_target_3,
      contract_target_4,
      contract_target_5,
      contract_target_6,
      stop_loss,
      status,
      notes,
      chart_image_path,
      contract_image_path,
      expected_success_rate,
      expected_profit,
      quantity,
      telegram_message_id,
      send_to_site,
      send_to_telegram
    `)
    .eq("id", tradeId)
    .maybeSingle();

  if (
    tradeError ||
    !trade
  ) {
    throw new Error(
      "تعذر قراءة الصفقة: " +
        (
          tradeError?.message ||
          "الصفقة غير موجودة."
        )
    );
  }

  // العقد اللحظي يُسجَّل بقيمة العقد الكاملة في سعر الدخول (مثل 160)،
  // فلا يُضرب الربح في 100.
  const isQuickContract =
    trade.asset_type === "option" &&
    trade.trading_style === "scalp";

  const optionEntryPrice =
    trade.asset_type === "option"
      ? (
          submittedOptionEntryPrice ??
          trade.option_entry_price ??
          (isQuickContract
            ? trade.entry_price
            : null)
        )
      : null;

  const basisPrice =
    trade.asset_type === "option"
      ? optionEntryPrice
      : trade.entry_price;

  if (
    basisPrice === null ||
    basisPrice === undefined ||
    Number(basisPrice) <= 0
  ) {
    throw new Error(
      trade.asset_type === "option"
        ? "يُرجى إدخال سعر شراء عقد الأوبشن الفعلي حتى يمكن حساب العائد."
        : "سعر دخول السهم غير موجود، لذلك لا يمكن حساب العائد."
    );
  }

  const numericBasis =
    Number(basisPrice);

  const realizedReturnPercent =
    roundToTwo(
      (
        (
          actualExitPrice -
          numericBasis
        ) /
        numericBasis
      ) *
        100
    );

  const quantity =
    submittedQuantity ??
    trade.quantity ??
    null;

  const realizedProfitLoss =
    quantity !== null
      ? roundToTwo(
          (
            actualExitPrice -
            numericBasis
          ) *
            Number(quantity) *
            (
              trade.asset_type ===
                "option" &&
              !isQuickContract
                ? 100
                : 1
            )
        )
      : null;

  const now =
    new Date().toISOString();

  const updatePayload = {
    status,
    option_entry_price:
      optionEntryPrice,
    actual_exit_price:
      actualExitPrice,
    realized_return_percent:
      realizedReturnPercent,
    realized_profit_loss:
      realizedProfitLoss,
    quantity,
    close_reason:
      closeReason,
    closed_at: now,
    updated_at: now,
  };

  const { error } = await supabase
    .from("trades")
    .update(updatePayload)
    .eq("id", tradeId);

  if (error) {
    throw new Error(
      "تعذر حفظ نتيجة الصفقة: " +
        error.message
    );
  }

  const updatedTrade = {
    ...trade,
    ...updatePayload,
    close_reason_text:
      quickReason?.label ?? null,
    close_note: closeNote,
  };

  if (trade.send_to_telegram) {
    await sendStatusTelegram(
      updatedTrade,
      status
    );

    // بطاقة الربح: للعقد اللحظي الرابح فقط، والخسارة تُرسل بدون بطاقة
    const resultCard =
      formData.get("result_card");

    const hasClientCard =
      isQuickContract &&
      resultCard instanceof File &&
      resultCard.size > 0;

    // أي صفقة أوبشن تُغلق يدويًا بربح بدون بطاقة جاهزة: تُرسم البطاقة في الخادم
    if (
      !hasClientCard &&
      status === "closed" &&
      actualExitPrice > numericBasis
    ) {
      await sendOptionProfitCard(
        {
          ...updatedTrade,
          id: tradeId,
          option_entry_price: numericBasis,
          quantity: quantity ?? trade.quantity,
        } as unknown as Parameters<typeof sendOptionProfitCard>[0],
        actualExitPrice,
        trade.asset_type === "option"
          ? "أغلق العقد بتحقيق ربح"
          : "أغلق السهم بتحقيق ربح"
      ).catch((cardError) => {
        console.error(
          "MANUAL CLOSE PROFIT CARD ERROR:",
          cardError
        );
      });
    }

    if (
      isQuickContract &&
      status === "closed" &&
      realizedProfitLoss !== null &&
      realizedProfitLoss > 0 &&
      resultCard instanceof File &&
      resultCard.size > 0
    ) {
      const contractsText =
        quantity !== null
          ? `\n📦 عدد العقود: <b>${Number(quantity)}</b>`
          : "";

      const riyal = Math.round(
        realizedProfitLoss * 3.75
      ).toLocaleString("en-US");

      await sendSupportResistanceTelegram(
        `💰 <b>نتيجة العقد — ${escapeHtml(
          String(trade.symbol || "")
        )}</b>${contractsText}\n✅ الربح: <b>+$${realizedProfitLoss.toLocaleString(
          "en-US"
        )}</b> ≈ <b>${riyal} ريال</b> (+${realizedReturnPercent}%)\n\n<i>لأغراض تعليمية وتدريبية وليست توصية شراء أو بيع.</i>`,
        resultCard,
        Number(
          trade.telegram_message_id || 0
        ) || null
      ).catch((cardError) => {
        console.error(
          "RESULT CARD TELEGRAM ERROR:",
          cardError
        );
      });
    }
  }

  if (trade.send_to_site) {
    await publishTradeStatusToPlatform(
      supabase,
      user.id,
      {
        ...updatedTrade,
        id: tradeId,
      },
      status
    );
  }

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath(
    "/dashboard/trading"
  );
  revalidatePath(
    "/dashboard/alerts"
  );
  revalidatePath(
    "/admin/archive"
  );
  revalidatePath(
    "/dashboard/archive"
  );

  revalidatePath("/admin/trading");
  revalidatePath("/admin/stocks");
  revalidatePath("/dashboard/stocks");

  // الإغلاق من صفحة الأوبشن/الأسهم يرجع لنفس الصفحة
  if (
    returnTo === "/admin/trading" ||
    returnTo === "/admin/stocks"
  ) {
    redirect(`${returnTo}?trade_closed=1`);
  }

  redirect("/admin/manage-trades");
}

function tradeUpdateReturnTo(
  formData: FormData
) {
  const value = String(
    formData.get("return_to") || ""
  ).trim();

  return value.startsWith("/admin/")
    ? value
    : "";
}

export async function addTradeUpdate(
  formData: FormData
) {
  const {
    supabase,
    user,
  } = await checkAdmin();

  const tradeId = String(
    formData.get("trade_id") || ""
  ).trim();

  const note = String(
    formData.get("trade_note") || ""
  ).trim();

  if (!tradeId) {
    throw new Error(
      "معرّف الصفقة غير موجود."
    );
  }

  if (!note) {
    throw new Error(
      "يُرجى كتابة تحديث الصفقة قبل الإرسال."
    );
  }

  const {
    data: trade,
    error: tradeError,
  } = await supabase
    .from("trades")
    .select(
      "id, symbol, company_name, telegram_message_id, send_to_site, send_to_telegram"
    )
    .eq("id", tradeId)
    .maybeSingle();

  if (
    tradeError ||
    !trade
  ) {
    throw new Error(
      "تعذر العثور على الصفقة لإضافة التحديث."
    );
  }

  const updateTime =
    new Date().toISOString();

  const {
    error: insertError,
  } = await supabase
    .from("trade_notes")
    .insert({
      trade_id: tradeId,
      note,
      created_by: user.id,
      created_at: updateTime,
    });

  if (insertError) {
    throw new Error(
      "تعذر حفظ تحديث الصفقة: " +
        insertError.message
    );
  }

  const { error: touchTradeError } =
    await supabase
      .from("trades")
      .update({
        updated_at: updateTime,
      })
      .eq("id", tradeId);

  if (touchTradeError) {
    throw new Error(
      "تم حفظ التحديث، لكن تعذر تحديث وقت الصفقة: " +
        touchTradeError.message
    );
  }

  await publishTradeUpdateToPlatform(
    supabase,
    user.id,
    trade,
    note
  );

  const telegramSent =
    await sendTradeUpdateTelegram(
      trade,
      note
    );

  if (!telegramSent) {
    console.error(
      "TRADE UPDATE TELEGRAM ERROR:",
      tradeId
    );
  }

  revalidatePath(
    "/admin/trading"
  );
  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath(
    "/admin/manage-alerts"
  );
  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath(
    "/dashboard/trading"
  );
  revalidatePath(
    "/dashboard/alerts"
  );

  const returnTo =
    tradeUpdateReturnTo(formData);

  if (returnTo) {
    redirect(returnTo);
  }
}

export async function editTradeUpdate(
  formData: FormData
) {
  const {
    supabase,
    user,
  } = await checkAdmin();

  const tradeId = String(
    formData.get("trade_id") || ""
  ).trim();

  const noteId = String(
    formData.get("note_id") || ""
  ).trim();

  const note = String(
    formData.get("trade_note") || ""
  ).trim();

  if (!tradeId || !noteId) {
    throw new Error(
      "بيانات تحديث الصفقة غير مكتملة."
    );
  }

  if (!note) {
    throw new Error(
      "لا يمكن حفظ تحديث فارغ."
    );
  }

  const {
    data: currentNote,
    error: currentNoteError,
  } = await supabase
    .from("trade_notes")
    .select("id")
    .eq("id", noteId)
    .eq("trade_id", tradeId)
    .maybeSingle();

  if (
    currentNoteError ||
    !currentNote
  ) {
    throw new Error(
      "تعذر العثور على التحديث المطلوب تعديله."
    );
  }

  const {
    data: trade,
    error: tradeError,
  } = await supabase
    .from("trades")
    .select(
      "id, symbol, company_name, telegram_message_id, send_to_site, send_to_telegram"
    )
    .eq("id", tradeId)
    .maybeSingle();

  if (
    tradeError ||
    !trade
  ) {
    throw new Error(
      "تعذر العثور على الصفقة المرتبطة بالتحديث."
    );
  }

  const updateTime =
    new Date().toISOString();

  const {
    error: updateError,
  } = await supabase
    .from("trade_notes")
    .update({
      note,
      created_at: updateTime,
    })
    .eq("id", noteId)
    .eq("trade_id", tradeId);

  if (updateError) {
    throw new Error(
      "تعذر حفظ التحديث المعدل: " +
        updateError.message
    );
  }

  const { error: touchTradeError } =
    await supabase
      .from("trades")
      .update({
        updated_at: updateTime,
      })
      .eq("id", tradeId);

  if (touchTradeError) {
    throw new Error(
      "تم تعديل التحديث، لكن تعذر تحديث وقت الصفقة: " +
        touchTradeError.message
    );
  }

  await publishTradeUpdateToPlatform(
    supabase,
    user.id,
    trade,
    note
  );

  const telegramSent =
    await sendTradeUpdateTelegram(
      trade,
      note
    );

  if (!telegramSent) {
    console.error(
      "EDITED TRADE UPDATE TELEGRAM ERROR:",
      tradeId
    );
  }

  revalidatePath(
    "/admin/trading"
  );
  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath(
    "/admin/manage-alerts"
  );
  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath(
    "/dashboard/trading"
  );
  revalidatePath(
    "/dashboard/alerts"
  );

  const returnTo =
    tradeUpdateReturnTo(formData);

  if (returnTo) {
    redirect(returnTo);
  }
}



export async function deleteTradeUpdate(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const tradeId = String(
    formData.get("trade_id") || ""
  ).trim();

  const noteId = String(
    formData.get("note_id") || ""
  ).trim();

  if (!tradeId || !noteId) {
    throw new Error(
      "بيانات التحديث المطلوب حذفه غير مكتملة."
    );
  }

  const {
    data: currentNote,
    error: currentNoteError,
  } = await supabase
    .from("trade_notes")
    .select("id, trade_id")
    .eq("id", noteId)
    .eq("trade_id", tradeId)
    .maybeSingle();

  if (
    currentNoteError ||
    !currentNote
  ) {
    throw new Error(
      "تعذر العثور على التحديث المطلوب حذفه."
    );
  }

  const { error: deleteError } =
    await supabase
      .from("trade_notes")
      .delete()
      .eq("id", noteId)
      .eq("trade_id", tradeId);

  if (deleteError) {
    throw new Error(
      "تعذر حذف تحديث الصفقة: " +
        deleteError.message
    );
  }

  revalidatePath(
    "/admin/trading"
  );
  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath(
    "/dashboard/trading"
  );

  const returnTo =
    tradeUpdateReturnTo(formData);

  if (returnTo) {
    redirect(returnTo);
  }
}


export async function publishTradeToTelegram(
  formData: FormData
) {
  const {
    supabase,
    user,
  } = await checkAdmin();

  const tradeId = String(
    formData.get("trade_id") || ""
  ).trim();

  if (!tradeId) {
    throw new Error(
      "معرّف الصفقة غير موجود."
    );
  }

  const {
    data: trade,
    error: tradeError,
  } = await supabase
    .from("trades")
    .select("*")
    .eq("id", tradeId)
    .is("deleted_at", null)
    .maybeSingle();

  if (
    tradeError ||
    !trade
  ) {
    throw new Error(
      "تعذر العثور على الصفقة المطلوبة للنشر في Telegram."
    );
  }

  // صفقة أوبشن بدون صورة عقد: نرسم صورة العقد التلقائية ونحفظها قبل النشر
  if (
    trade.asset_type === "option" &&
    !trade.contract_image_path
  ) {
    const autoPath =
      await createAutoContractImageForTrade(
        supabase,
        user.id,
        trade
      );

    if (autoPath) {
      const { error: imageError } =
        await supabase
          .from("trades")
          .update({
            contract_image_path:
              autoPath,
          })
          .eq("id", trade.id);

      if (!imageError) {
        trade.contract_image_path =
          autoPath;
      } else {
        console.error(
          "AUTO CONTRACT IMAGE SAVE ERROR:",
          imageError
        );
      }
    }
  }

  const sent =
    await sendNewTradeTelegram(
      supabase,
      trade,
      "new",
      trade.id
    );

  if (!sent) {
    throw new Error(
      "تعذر نشر الصفقة في Telegram."
    );
  }

  const {
    error: updateError,
  } = await supabase
    .from("trades")
    .update({
      send_to_telegram: true,
      updated_at:
        new Date().toISOString(),
    })
    .eq("id", tradeId)
    .is("deleted_at", null);

  if (updateError) {
    throw new Error(
      "تم إرسال الصفقة إلى Telegram، لكن تعذر تحديث حالة النشر: " +
        updateError.message
    );
  }

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath(
    "/admin/trading"
  );
  revalidatePath("/admin");
  revalidatePath(
    "/dashboard"
  );
  revalidatePath(
    "/dashboard/trading"
  );
}

export async function toggleTradeVisibility(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const tradeId = String(
    formData.get("trade_id") || ""
  );

  if (!tradeId) {
    throw new Error(
      "معرّف الصفقة غير موجود."
    );
  }

  const {
    data: trade,
    error: tradeError,
  } = await supabase
    .from("trades")
    .select("*")
    .eq("id", tradeId)
    .maybeSingle();

  if (
    tradeError ||
    !trade
  ) {
    throw new Error(
      "تعذر قراءة حالة نشر الصفقة: " +
        (
          tradeError?.message ||
          "الصفقة غير موجودة."
        )
    );
  }

  const nextVisibility =
    !Boolean(trade.send_to_site);

  let telegramSentNow = false;

  if (
    nextVisibility &&
    !Boolean(trade.send_to_telegram)
  ) {
    telegramSentNow =
      await sendNewTradeTelegram(
        supabase,
        trade,
        "new",
        trade.id
      );

    if (!telegramSentNow) {
      throw new Error(
        "تعذر إرسال الصفقة إلى Telegram، لذلك بقيت الصفقة كمسودة ولم يتم نشرها."
      );
    }
  }

  const { error } = await supabase
    .from("trades")
    .update({
      send_to_site:
        nextVisibility,

      send_to_telegram:
        Boolean(
          trade.send_to_telegram
        ) || telegramSentNow,
    })
    .eq("id", tradeId);

  if (error) {
    throw new Error(
      nextVisibility
        ? "تعذر إظهار الصفقة للأعضاء: " +
            error.message
        : "تعذر إخفاء الصفقة عن الأعضاء: " +
            error.message
    );
  }

  if (
    nextVisibility &&
    !trade.push_sent_at
  ) {
    const pushResult =
      await sendNewTradePush(trade);

    console.log(
      "PUBLISHED DRAFT PUSH RESULT",
      {
        tradeId,
        symbol: trade.symbol,
        total: pushResult.total ?? null,
        sent: pushResult.sent,
        failed: pushResult.failed,
      }
    );

    if (pushResult.sent > 0) {
      const { error: pushMarkError } =
        await supabase
          .from("trades")
          .update({
            push_sent_at:
              new Date().toISOString(),
          })
          .eq("id", tradeId);

      if (pushMarkError) {
        console.error(
          "PUBLISHED DRAFT PUSH MARK ERROR:",
          pushMarkError
        );
      }
    }
  }

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath("/admin");
  revalidatePath(
    "/dashboard"
  );
  revalidatePath(
    "/dashboard/trading"
  );
  revalidatePath(
    "/dashboard/alerts"
  );
}

export async function deleteTrade(
  formData: FormData
) {
  const {
    supabase,
    user,
  } = await checkAdmin();

  const tradeId = String(
    formData.get("trade_id") || ""
  ).trim();

  if (!tradeId) {
    throw new Error(
      "معرّف الصفقة غير موجود."
    );
  }

  const { error } = await supabase
    .from("trades")
    .update({
      deleted_at: new Date().toISOString(),
      deleted_by: user.id,
    })
    .eq("id", tradeId)
    .is("deleted_at", null);

  if (error) {
    throw new Error(
      "تعذر نقل الصفقة إلى المحذوفات: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath("/admin");
  revalidatePath(
    "/dashboard"
  );
  revalidatePath(
    "/dashboard/trading"
  );
}

export async function restoreTrade(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const tradeId = String(
    formData.get("trade_id") || ""
  ).trim();

  if (!tradeId) {
    throw new Error(
      "معرّف الصفقة غير موجود."
    );
  }

  const {
    data: restoredTrade,
    error,
  } = await supabase
    .from("trades")
    .update({
      deleted_at: null,
      deleted_by: null,
    })
    .eq("id", tradeId)
    .not("deleted_at", "is", null)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(
      "تعذر استعادة الصفقة: " +
        error.message
    );
  }

  if (!restoredTrade) {
    throw new Error(
      "الصفقة غير موجودة في المحذوفات أو تمت استعادتها مسبقًا."
    );
  }

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath(
    "/admin/manage-trades/trash"
  );
  revalidatePath(
    "/admin/trading"
  );
  revalidatePath("/admin");
  revalidatePath(
    "/dashboard"
  );
  revalidatePath(
    "/dashboard/trading"
  );
}

// ───────────── بطاقة الدعم والمقاومة اللحظية (مرحلة ثانية للعقد اللحظي) ─────────────

function levelOrNull(
  value: FormDataEntryValue | null
) {
  const text = String(value ?? "")
    .replace(/,/g, "")
    .trim();

  if (!text) {
    return null;
  }

  const number = Number(text);

  return Number.isFinite(number) &&
    number > 0
    ? number
    : null;
}

function formatLevel(value: number) {
  return Number.isInteger(value)
    ? value.toFixed(2)
    : String(roundToTwo(value));
}

async function sendSupportResistanceTelegram(
  caption: string,
  image: File | null,
  replyToMessageId: number | null
) {
  const token =
    process.env.TELEGRAM_BOT_TOKEN;

  const chatId =
    process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.error(
      "TELEGRAM ENV ERROR: Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID"
    );
    return false;
  }

  const replyParameters =
    replyToMessageId
      ? JSON.stringify({
          message_id: replyToMessageId,
          allow_sending_without_reply: true,
        })
      : null;

  if (image && image.size > 0) {
    const form = new FormData();
    form.append("chat_id", chatId);
    form.append(
      "photo",
      image,
      "support-resistance.jpg"
    );
    form.append("caption", caption);
    form.append("parse_mode", "HTML");

    if (replyParameters) {
      form.append(
        "reply_parameters",
        replyParameters
      );
    }

    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendPhoto`,
      {
        method: "POST",
        body: form,
        cache: "no-store",
      }
    );

    const result = await response
      .json()
      .catch(() => null);

    if (response.ok && result?.ok) {
      return true;
    }

    console.error(
      "SUPPORT RESISTANCE PHOTO ERROR:",
      result
    );
  }

  return telegramRequest(
    "sendMessage",
    {
      text: caption,
      parse_mode: "HTML",
      ...(replyParameters
        ? {
            reply_parameters:
              JSON.parse(replyParameters),
          }
        : {}),
    }
  );
}

function contractUpdateLine(trade: {
  option_type?: unknown;
  strike_price?: unknown;
}) {
  const type = String(trade.option_type || "").toLowerCase();
  const strike = Number(trade.strike_price);
  if ((type === "put" || type === "call") && Number.isFinite(strike) && strike > 0) {
    return `تحديث عقد ${type === "put" ? "البوت" : "الكول"} ${strike}`;
  }
  return "تحديث العقد اللحظي";
}

export async function addSupportResistance(
  formData: FormData
): Promise<{
  ok: boolean;
  telegram: boolean;
  replied: boolean;
  message: string;
}> {
  const {
    supabase,
    user,
  } = await checkAdmin();

  const tradeId = String(
    formData.get("trade_id") || ""
  ).trim();

  if (!tradeId) {
    return {
      ok: false,
      telegram: false,
      replied: false,
      message: "معرّف الصفقة غير موجود.",
    };
  }

  const resistances = [
    levelOrNull(formData.get("resistance_1")),
    levelOrNull(formData.get("resistance_2")),
  ].filter(
    (value): value is number =>
      value !== null
  );

  const supports = [
    levelOrNull(formData.get("support_1")),
    levelOrNull(formData.get("support_2")),
  ].filter(
    (value): value is number =>
      value !== null
  );

  if (
    resistances.length === 0 &&
    supports.length === 0
  ) {
    return {
      ok: false,
      telegram: false,
      replied: false,
      message:
        "يُرجى كتابة مستوى دعم أو مقاومة واحد على الأقل.",
    };
  }

  const note = String(
    formData.get("sr_note") || ""
  )
    .trim()
    .slice(0, 400);

  const imageEntry =
    formData.get("card_image");

  const image =
    imageEntry instanceof File &&
    imageEntry.size > 0
      ? imageEntry
      : null;

  // رقم رسالة الصفقة الأولى (إن وُجد) حتى تصل البطاقة كرد عليها.
  let trade: {
    id: number | string;
    symbol: string | null;
    company_name: string | null;
    telegram_message_id?: number | null;
    option_type?: string | null;
    strike_price?: number | string | null;
  } | null = null;

  const withMessageId = await supabase
    .from("trades")
    .select(
      "id, symbol, company_name, telegram_message_id, option_type, strike_price"
    )
    .eq("id", tradeId)
    .maybeSingle();

  if (!withMessageId.error) {
    trade = withMessageId.data;
  } else {
    const fallback = await supabase
      .from("trades")
      .select(
        "id, symbol, company_name"
      )
      .eq("id", tradeId)
      .maybeSingle();

    trade = fallback.data;
  }

  if (!trade) {
    return {
      ok: false,
      telegram: false,
      replied: false,
      message:
        "تعذر العثور على الصفقة.",
    };
  }

  const symbol = String(
    trade.symbol || ""
  )
    .trim()
    .toUpperCase();

  const resistanceText =
    resistances
      .map(formatLevel)
      .join(" / ");

  const supportText = supports
    .map(formatLevel)
    .join(" / ");

  const noteLines = [
    "📍 الدعم والمقاومة اللحظية",
    resistanceText
      ? `🔴 المقاومة: ${resistanceText}`
      : "",
    supportText
      ? `🟢 الدعم: ${supportText}`
      : "",
    note ? `📝 ${note}` : "",
  ].filter(Boolean);

  const platformNote =
    noteLines.join("\n");

  const updateTime =
    new Date().toISOString();

  const { error: insertError } =
    await supabase
      .from("trade_notes")
      .insert({
        trade_id: tradeId,
        note: platformNote,
        created_by: user.id,
        created_at: updateTime,
      });

  if (insertError) {
    return {
      ok: false,
      telegram: false,
      replied: false,
      message:
        "تعذر حفظ الدعم والمقاومة: " +
        insertError.message,
    };
  }

  await supabase
    .from("trades")
    .update({
      updated_at: updateTime,
    })
    .eq("id", tradeId);

  try {
    await publishTradeUpdateToPlatform(
      supabase,
      user.id,
      trade,
      platformNote
    );
  } catch (error) {
    console.error(
      "SUPPORT RESISTANCE PLATFORM ERROR:",
      error
    );
  }

  const captionLines = [
    `📍 <b>${escapeHtml(
      symbol
    )} — مضاربة سريعة: الدعم والمقاومة</b>`,
    // اسم العقد كما يعرفه المشتركون (مثل: البوت 673) بدل رقم الصفقة
    contractUpdateLine(trade),
    "",
    resistanceText
      ? `🔴 المقاومة: <b>${resistanceText}</b>`
      : "",
    supportText
      ? `🟢 الدعم: <b>${supportText}</b>`
      : "",
    note
      ? `\n📝 ${escapeHtml(note)}`
      : "",
    "",
    `🗓️ ${riyadhTelegramDate()}`,
    `🕒 ${riyadhTime()}`,
    "",
    "📚 لأغراض تعليمية وتدريبية وليست توصية شراء أو بيع.",
  ].filter(
    (line, index, all) =>
      line !== "" ||
      (index > 0 && all[index - 1] !== "")
  );

  const replyTo = Number(
    trade.telegram_message_id || 0
  );

  const telegram =
    await sendSupportResistanceTelegram(
      captionLines.join("\n"),
      image,
      replyTo > 0 ? replyTo : null
    );

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath(
    "/admin/trading"
  );
  revalidatePath(
    "/admin/manage-alerts"
  );
  revalidatePath("/dashboard");
  revalidatePath(
    "/dashboard/trading"
  );
  revalidatePath(
    "/dashboard/alerts"
  );

  return {
    ok: true,
    telegram,
    replied: telegram && replyTo > 0,
    message: telegram
      ? replyTo > 0
        ? "تم الإرسال للتليجرام كرد على رسالة العقد، وأُضيف في المنصة."
        : "تم الإرسال للتليجرام وأُضيف في المنصة."
      : "أُضيف في المنصة، لكن تعذر الإرسال للتليجرام.",
  };
}

// ───────────── ⚡ عقد لحظي سريع ─────────────

export async function getQuickScalpCompany(
  symbol: string
): Promise<{
  symbol: string;
  arabicName: string;
  logoDataUrl: string | null;
}> {
  await checkAdmin();

  const clean = String(symbol || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9.-]/g, "")
    .slice(0, 12);

  if (!clean) {
    return {
      symbol: "",
      arabicName: "",
      logoDataUrl: null,
    };
  }

  const arabicName =
    getArabicCompanyNameBySymbol(clean);

  return {
    symbol: clean,
    arabicName:
      arabicName && arabicName !== clean
        ? arabicName
        : "",
    logoDataUrl:
      await savedCompanyLogoDataUrl(clean),
  };
}

const OPTION_CONTRACT_MULTIPLIER = 100;

type QuickScalpAlert = {
  label: string;
  price: string;
  contractValue?: string;
  kind: "target" | "stop";
  payload: string;
};

export async function createQuickScalp(
  formData: FormData
): Promise<{
  ok: boolean;
  tradeId: string | null;
  message: string;
  alerts: QuickScalpAlert[];
}> {
  const { supabase, user } =
    await checkAdmin();

  const fail = (message: string) => ({
    ok: false,
    tradeId: null,
    message,
    alerts: [] as QuickScalpAlert[],
  });

  const symbol = String(
    formData.get("symbol") || ""
  )
    .trim()
    .toUpperCase();

  const optionType = String(
    formData.get("option_type") || ""
  ).toLowerCase();

  const strike = numberOrNull(
    formData.get("strike_price")
  );

  const expiration = String(
    formData.get("expiration_date") || ""
  ).trim();

  const entry = numberOrNull(
    formData.get("entry_price")
  );

  if (!symbol) {
    return fail("يُرجى كتابة رمز الشركة.");
  }

  if (!["call", "put"].includes(optionType)) {
    return fail("يُرجى اختيار نوع العقد CALL أو PUT.");
  }

  if (strike === null || strike <= 0) {
    return fail("يُرجى كتابة سعر الاسترايك.");
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(expiration)) {
    return fail("يُرجى اختيار تاريخ انتهاء العقد.");
  }

  if (entry === null || entry <= 0) {
    return fail("يُرجى كتابة سعر الدخول للعقد.");
  }

  // رفع صورة البطاقة لتكون صورة الصفقة في المنصة والتليجرام
  const cardEntry =
    formData.get("card_image");

  let chartImagePath: string | null =
    null;

  if (
    cardEntry instanceof File &&
    cardEntry.size > 0
  ) {
    const path = `${user.id}/quick-scalp/${Date.now()}-${symbol.replace(
      /[^A-Z0-9.-]/g,
      ""
    )}.jpg`;

    const { error: uploadError } =
      await supabase.storage
        .from("trade-charts")
        .upload(path, cardEntry, {
          contentType: "image/jpeg",
          cacheControl: "3600",
          upsert: false,
        });

    if (uploadError) {
      console.error(
        "QUICK SCALP CARD UPLOAD ERROR:",
        uploadError
      );
    } else {
      chartImagePath = path;
    }
  }

  const tradeForm = new FormData();
  tradeForm.set("asset_type", "option");
  tradeForm.set("option_type", optionType);
  tradeForm.set("symbol", symbol);
  tradeForm.set("trading_style", "scalp");
  tradeForm.set("strike_price", String(strike));
  tradeForm.set("expiration_date", expiration);
  tradeForm.set(
    "risk_level",
    String(formData.get("risk_level") || "high")
  );
  tradeForm.set("entry_price", String(entry));

  const quickContracts = Math.floor(
    Number(formData.get("quantity") || 1)
  );
  tradeForm.set(
    "quantity",
    String(
      Number.isFinite(quickContracts) &&
        quickContracts > 0
        ? Math.min(quickContracts, 1000)
        : 1
    )
  );
  tradeForm.set(
    "stop_loss",
    String(formData.get("stop_loss") || "")
  );
  tradeForm.set("status", "entered");
  tradeForm.set(
    "entry_valid_minutes",
    String(formData.get("entry_valid_minutes") || "60")
  );
  tradeForm.set(
    "notes",
    String(formData.get("notes") || "").slice(0, 1000)
  );

  const targets: number[] = [];

  for (let index = 1; index <= 6; index++) {
    const value = numberOrNull(
      formData.get(`contract_target_${index}`)
    );

    if (value !== null && value > 0) {
      targets.push(value);
    }
  }

  targets
    .sort((a, b) => a - b)
    .forEach((value, index) => {
      tradeForm.set(
        `contract_target_${index + 1}`,
        String(value)
      );
    });

  if (chartImagePath) {
    tradeForm.set(
      "chart_image_path",
      chartImagePath
    );
  }

  if (formData.get("send_to_site")) {
    tradeForm.set("send_to_site", "on");
  }

  if (formData.get("send_to_telegram")) {
    tradeForm.set("send_to_telegram", "on");
  }

  let tradeId: string | number | null =
    null;

  try {
    tradeId =
      await createTradeInternal(tradeForm);
  } catch (error) {
    if (chartImagePath) {
      await supabase.storage
        .from("trade-charts")
        .remove([chartImagePath]);
    }

    return fail(
      error instanceof Error
        ? error.message
        : "تعذر نشر العقد."
    );
  }

  if (!tradeId) {
    return fail("تعذر نشر العقد.");
  }

  const secret =
    process.env.TRADINGVIEW_WEBHOOK_SECRET ||
    "";

  const ordinal = [
    "الأول",
    "الثاني",
    "الثالث",
    "الرابع",
    "الخامس",
    "السادس",
  ];

  // السعر الذي تُضبط عليه التنبيهات في شارت العقد = قيمة العقد ÷ 100
  const chartPrice = (value: number) => {
    const perShare =
      value / OPTION_CONTRACT_MULTIPLIER;
    const twoDecimals = perShare.toFixed(2);

    return Math.abs(
      Number(twoDecimals) - perShare
    ) < 1e-9
      ? twoDecimals
      : String(Number(perShare.toFixed(4)));
  };

  const payload = (
    alertType: string,
    message: string
  ) =>
    JSON.stringify(
      {
        secret,
        trade_id: String(tradeId),
        symbol: "{{ticker}}",
        alert_type: alertType,
        price: "{{close}}",
        // شارت العقد يعرض سعر السهم الواحد، والصفقة مسجّلة بقيمة العقد الكاملة
        price_multiplier: OPTION_CONTRACT_MULTIPLIER,
        message,
      },
      null,
      2
    );

  const alerts: QuickScalpAlert[] =
    targets.map((value, index) => ({
      label: `🎯 الهدف ${ordinal[index]}`,
      price: chartPrice(value),
      contractValue: value.toFixed(2),
      kind: "target",
      payload: payload(
        `contract_target${index + 1}`,
        `💰 تحقق هدف العقد ${ordinal[index]}`
      ),
    }));

  const stop = numberOrNull(
    formData.get("stop_loss")
  );

  if (stop !== null && stop > 0) {
    alerts.push({
      label: "🛑 وقف الخسارة",
      price: chartPrice(stop),
      contractValue: stop.toFixed(2),
      kind: "stop",
      payload: payload(
        "stop_loss",
        "تم الوصول إلى وقف الخسارة"
      ),
    });
  }

  return {
    ok: true,
    tradeId: String(tradeId),
    message: secret
      ? "تم نشر العقد."
      : "تم نشر العقد، لكن مفتاح TradingView غير مضبوط في الإعدادات.",
    alerts,
  };
}


// إرسال بطاقة الربح يدوياً لصفقة عقد مغلقة (مثلاً صفقة أُغلقت قبل تفعيل البطاقات)
export async function sendClosedTradeProfitCard(formData: FormData) {
  const { supabase } = await checkAdmin();

  const tradeId = String(formData.get("trade_id") || "");

  if (!tradeId) {
    throw new Error("معرّف الصفقة غير موجود.");
  }

  const { data: trade, error } = await supabase
    .from("trades")
    .select("*")
    .eq("id", tradeId)
    .maybeSingle();

  if (error || !trade) {
    throw new Error("تعذر قراءة الصفقة.");
  }

  if (trade.asset_type !== "option" || trade.status !== "closed") {
    throw new Error("بطاقة الربح متاحة لصفقات العقود المغلقة فقط.");
  }

  const targets = requiredTargets(trade);
  const allHit = targets.length > 0 && targets.every((target) => target.hit);
  const exitValue = Number(
    trade.actual_exit_price ?? targets[targets.length - 1]?.value
  );

  const sent = await sendOptionProfitCard(
    trade,
    exitValue,
    allHit ? "أغلق العقد بتحقيق جميع أهدافه" : "نتيجة العقد"
  );

  console.log("MANUAL PROFIT CARD", { tradeId, sent, exitValue });

  if (!sent) {
    throw new Error(
      "لم تُرسل البطاقة: يُرجى التأكد أن الصفقة مغلقة بربح وأن سعر الدخول وسعر الإغلاق مسجّلان."
    );
  }

  redirect(
    `/admin/manage-trades?control_trade_id=${encodeURIComponent(tradeId)}`
  );
}
