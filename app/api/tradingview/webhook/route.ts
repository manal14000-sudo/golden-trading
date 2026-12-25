import {
  NextRequest,
  NextResponse,
} from "next/server";

import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { closeTradeIfAllTargetsHit } from "@/lib/trading/all-targets";
import { telegramReplyParameters } from "@/lib/trading/telegram-reply";

const allowedAlertTypes = new Set([
  // =========================
  // الأنواع القديمة — لا نحذفها
  // =========================
  "entry",
  "target1",
  "target2",
  "target3",
  "exit",
  "stop_loss",
  "watch",
  "support_zone",
  "resistance_zone",
  "average_adjustment",
  "positive_return",
  "negative_start",
  "custom",

  // =========================
  // 🎯 أهداف الشارت
  // =========================
  "chart_target1",
  "chart_target2",
  "chart_target3",
  "chart_target4",
  "chart_target5",
  "chart_target6",

  // =========================
  // 💰 أهداف العقد
  // =========================
  "contract_target1",
  "contract_target2",
  "contract_target3",
  "contract_target4",
  "contract_target5",
  "contract_target6",
]);

const pushAlertTypes = new Set([
  "entry",
  "exit",
  "stop_loss",
  "watch",
  "support_zone",
  "resistance_zone",
  "average_adjustment",
  "positive_return",
  "negative_start",
]);


function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function parseOptionSymbol(value: string) {
  const raw = String(value || "")
    .trim()
    .toUpperCase();

  const match = raw.match(
    /^([A-Z][A-Z0-9.-]*?)(\d{6})([CP])(\d+(?:\.\d+)?)$/
  );

  if (!match) {
    return null;
  }

  const [
    ,
    underlying,
    expiration,
    optionCode,
    strikeRaw,
  ] = match;

  const strikeNumber =
    Number(strikeRaw);

  const strike =
    Number.isFinite(strikeNumber)
      ? String(strikeNumber)
      : strikeRaw;

  return {
    underlying,
    expiration,
    optionType:
      optionCode === "C"
        ? "CALL"
        : "PUT",
    strike,
    fullSymbol: raw,
  };
}


function alertTypeLabel(type: string) {
  switch (type) {
    // =========================
    // الأنواع القديمة
    // =========================

    case "entry":
      return "🟢 دخول";

    case "target1":
      return "🎯 تحقق الهدف الأول";

    case "target2":
      return "🎯 تحقق الهدف الثاني";

    case "target3":
      return "🏆 تحقق الهدف الثالث";

    case "exit":
      return "🟠 خروج";

    case "stop_loss":
      return "🛑 وقف خسارة";

    case "watch":
      return "👀 مراقبة";

    case "support_zone":
      return "🟢 ملامسة منطقة دعم";

    case "resistance_zone":
      return "🔴 ملامسة منطقة مقاومة";

    case "average_adjustment":
      return "⚖️ تعديل المتوسط";

    case "positive_return":
      return "🟢 عودة للإيجابية";

    case "negative_start":
      return "🔴 بداية السلبية";

    // =========================
    // 🎯 أهداف الشارت
    // =========================

    case "chart_target1":
      return "🎯 تحقق هدف الشارت الأول";

    case "chart_target2":
      return "🎯 تحقق هدف الشارت الثاني";

    case "chart_target3":
      return "🎯 🏆 تحقق هدف الشارت الثالث";

    case "chart_target4":
      return "🎯 🚀 تحقق هدف الشارت الرابع";

    case "chart_target5":
      return "🎯 ✈️ تحقق هدف الشارت الخامس";

    case "chart_target6":
      return "🎯 🔥 تحقق هدف الشارت السادس";

    // =========================
    // 💰 أهداف العقد
    // =========================

    case "contract_target1":
      return "💰 تحقق هدف العقد الأول";

    case "contract_target2":
      return "💰 تحقق هدف العقد الثاني";

    case "contract_target3":
      return "💰 🏆 تحقق هدف العقد الثالث";

    case "contract_target4":
      return "💰 🚀 تحقق هدف العقد الرابع";

    case "contract_target5":
      return "💰 ✈️ تحقق هدف العقد الخامس";

    case "contract_target6":
      return "💰 🔥 تحقق هدف العقد السادس";

    case "custom":
      return "🔔 تنبيه مخصص";

    default:
      return "🔔 تنبيه";
  }
}

function riyadhDateTime() {
  return new Intl.DateTimeFormat(
    "ar-SA",
    {
      timeZone: "Asia/Riyadh",
      dateStyle: "medium",
      timeStyle: "short",
    }
  ).format(new Date());
}

async function sendTelegram(params: {
  symbol: string;
  alertType: string;
  price: number | null;
  targetPrice: number | null;
  message: string;
  // رقم رسالة الصفقة الأصلية في التليجرام: التنبيه ينزل كرد عليها
  replyToMessageId?: number | null;
}) {
  const token =
    process.env.TELEGRAM_BOT_TOKEN;

  const chatId =
    process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.error(
      "TELEGRAM ENV ERROR: Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID"
    );

    lastTelegramError = "إعدادات التليجرام غير موجودة في الخادم";
    return false;
  }

  const option =
    parseOptionSymbol(params.symbol);

  const lines = [
    `<b>${alertTypeLabel(
      params.alertType
    )}</b>`,
    "",
  ];

  if (option) {
    lines.push(
      `📊 الشركة: <b>${escapeHtml(
        option.underlying
      )}</b>`,
      `${
        option.optionType === "CALL"
          ? "🟢"
          : "🔴"
      } نوع العقد: <b>${escapeHtml(
        option.optionType
      )}</b>`,
      `🎯 الاسترايك: <b>${escapeHtml(
        option.strike
      )}</b>`,
      `🧾 رمز العقد: <b>${escapeHtml(
        option.fullSymbol
      )}</b>`
    );
  } else {
    lines.push(
      `📊 الرمز: <b>${escapeHtml(
        params.symbol
      )}</b>`
    );
  }

  if (params.targetPrice !== null) {
    lines.push(
      `🎯$ الهدف: <b>${escapeHtml(
        params.targetPrice
      )}$</b>`
    );
  }

  if (params.price !== null) {
    lines.push(
      `💵 السعر وقت التنبيه: <b>${escapeHtml(
        Number(params.price).toFixed(2)
      )}$</b>`
    );
  }

  if (params.message) {
    lines.push(
      "",
      `📝 ${escapeHtml(
        params.message
      )}`
    );
  }

  lines.push(
    "",
    `🕒 ${riyadhDateTime()}`
  );

  let response: Response;

  try {
    response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",
        },

        body: JSON.stringify({
          chat_id: chatId,
          text: lines.join("\n"),
          parse_mode: "HTML",
          ...telegramReplyParameters(
            params.replyToMessageId
          ),
        }),

        cache: "no-store",
      }
    );
  } catch (networkError) {
    console.error(
      "TELEGRAM NETWORK ERROR:",
      networkError
    );

    lastTelegramError = "تعذر الاتصال بالتليجرام";
    return false;
  }

  const result = await response
    .json()
    .catch(() => null);

  if (
    !response.ok ||
    !result?.ok
  ) {
    console.error(
      "TELEGRAM SEND ERROR:",
      result
    );

    lastTelegramError = String(
      result?.description ||
        `HTTP ${response.status}`
    ).slice(0, 300);
    return false;
  }

  lastTelegramError = null;
  return true;
}

// رقم رسالة الصفقة الأصلية في التليجرام، حتى ينزل التنبيه كرد عليها.
// 1) صفقة الهدف التي طابقناها  2) trade_id في رسالة التنبيه
// 3) بدون trade_id: صفقة واحدة فقط مفتوحة على نفس الرمز (والعقد إن وُجد).
// إذا ما لقينا صفقة واحدة مؤكدة، ينزل التنبيه رسالة عادية.
async function findTradeTelegramMessageId(
  supabase: any,
  params: {
    body: Record<string, unknown>;
    symbol: string;
    tradeToUpdate: Record<string, unknown> | null;
  }
): Promise<number | null> {
  const fromTrade = (
    trade: Record<string, unknown> | null | undefined
  ) => {
    const id = Number(trade?.telegram_message_id);
    return Number.isInteger(id) && id > 0 ? id : null;
  };

  if (params.tradeToUpdate) {
    return fromTrade(params.tradeToUpdate);
  }

  try {
    const rawTradeId = String(
      params.body.trade_id ?? ""
    ).trim();

    if (/^[0-9]+$/.test(rawTradeId)) {
      const { data } = await supabase
        .from("trades")
        .select("id, telegram_message_id, deleted_at")
        .eq("id", rawTradeId)
        .maybeSingle();

      return data && !data.deleted_at
        ? fromTrade(data)
        : null;
    }

    const option = parseOptionSymbol(params.symbol);
    const underlying = option?.underlying || params.symbol;

    if (!underlying) {
      return null;
    }

    const { data: candidates } = await supabase
      .from("trades")
      .select(
        "id, telegram_message_id, deleted_at, status, asset_type, option_type, strike_price, expiration_date"
      )
      .eq("send_to_site", true)
      .ilike("symbol", underlying)
      .order("created_at", { ascending: false })
      .limit(20);

    let matches = (
      (candidates || []) as Record<string, unknown>[]
    ).filter(
      (trade) =>
        !trade.deleted_at &&
        !["closed", "stopped"].includes(
          String(trade.status || "")
        )
    );

    if (option) {
      const expiry = `20${option.expiration.slice(0, 2)}-${option.expiration.slice(2, 4)}-${option.expiration.slice(4, 6)}`;

      matches = matches.filter(
        (trade) =>
          trade.asset_type === "option" &&
          String(trade.option_type || "").toLowerCase() ===
            option.optionType.toLowerCase() &&
          Number(trade.strike_price) === Number(option.strike) &&
          String(trade.expiration_date || "").slice(0, 10) === expiry
      );
    }

    return matches.length === 1
      ? fromTrade(matches[0])
      : null;
  } catch (error) {
    console.error(
      "TRADINGVIEW REPLY TRADE LOOKUP ERROR:",
      error
    );
    return null;
  }
}

// سبب آخر فشل في إرسال التليجرام، يُحفظ مع التنبيه
let lastTelegramError: string | null = null;

type TargetPushParams = {
  symbol: string;
  alertType: string;
  price: number | null;
};

async function getUnreadAlertsBadgeCount(
  supabase: any,
  userId: string
) {
  try {
    const {
      data: readRow,
      error: readError,
    } = await supabase
      .from("user_section_reads")
      .select("last_seen_at")
      .eq("user_id", userId)
      .eq("section_key", "alerts")
      .maybeSingle();

    if (readError) {
      console.error(
        "TARGET PUSH BADGE READ ERROR:",
        userId,
        readError
      );

      return 1;
    }

    let query = supabase
      .from("section_activity")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("section_key", "alerts")
      .eq("audience", "all");

    if (readRow?.last_seen_at) {
      query = query.gt(
        "created_at",
        readRow.last_seen_at
      );
    }

    const {
      count,
      error: countError,
    } = await query;

    if (countError) {
      console.error(
        "TARGET PUSH BADGE COUNT ERROR:",
        userId,
        countError
      );

      return 1;
    }

    return Math.max(
      0,
      Number(count || 0)
    );
  } catch (error) {
    console.error(
      "TARGET PUSH BADGE UNEXPECTED ERROR:",
      userId,
      error
    );

    return 1;
  }
}


async function sendTargetPush(
  supabase: any,
  params: TargetPushParams
) {
  const publicKey =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  const privateKey =
    process.env.VAPID_PRIVATE_KEY;

  const subject =
    process.env.VAPID_SUBJECT;

  if (
    !publicKey ||
    !privateKey ||
    !subject
  ) {
    console.error(
      "TARGET PUSH ENV ERROR: Missing VAPID settings"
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

  const {
    data: allSubscriptions,
    error: subscriptionsError,
  } = await supabase
    .from("push_subscriptions")
    .select(
      "id, user_id, endpoint, p256dh, auth"
    );

  if (subscriptionsError) {
    console.error(
      "TARGET PUSH SUBSCRIPTIONS READ ERROR:",
      subscriptionsError
    );

    return {
      sent: 0,
      failed: 0,
    };
  }

  // أعضاء «دورات فقط» لا تصلهم إشعارات الصفقات والتنبيهات
  const { data: coursesOnlyMembers, error: coursesOnlyError } =
    await supabase
      .from("profiles")
      .select("id")
      .eq("membership_type", "courses");

  if (coursesOnlyError) {
    console.error(
      "TARGET PUSH COURSES MEMBERS READ ERROR:",
      coursesOnlyError.message
    );
  }

  const coursesOnlyIds = new Set(
    (coursesOnlyMembers || []).map((member: { id: unknown }) =>
      String(member.id)
    )
  );

  const subscriptions = (
    allSubscriptions || []
  ).filter(
    (subscription: { user_id?: unknown }) =>
      !coursesOnlyIds.has(
        String(subscription.user_id || "")
      )
  );

  if (
    !subscriptions ||
    subscriptions.length === 0
  ) {
    console.warn(
      "TARGET PUSH: No registered devices"
    );

    return {
      sent: 0,
      failed: 0,
    };
  }

  const title = alertTypeLabel(
    params.alertType
  );

  const body =
    `📊 ${params.symbol}` +
    (params.price !== null
      ? ` • السعر ${params.price}`
      : "");

  let sent = 0;
  let failed = 0;

  const expiredSubscriptionIds: number[] = [];

  const badgeCountByUser =
    new Map<string, number>();

  console.log(
    "TARGET PUSH DEBUG: total subscriptions =",
    subscriptions.length
  );

  for (const subscription of subscriptions) {
    try {
      const userId = String(
        subscription.user_id || ""
      );

      let badgeCount =
        badgeCountByUser.get(userId);

      if (badgeCount === undefined) {
        badgeCount =
          userId
            ? await getUnreadAlertsBadgeCount(
                supabase,
                userId
              )
            : 1;

        badgeCountByUser.set(
          userId,
          badgeCount
        );
      }

      const payload = JSON.stringify({
        title,
        body,
        url: "/dashboard/trading",
        badgeCount,
      });

      await webpush.sendNotification(
        {
          endpoint:
            subscription.endpoint,
          keys: {
            p256dh:
              subscription.p256dh,
            auth:
              subscription.auth,
          },
        },
        payload
      );

      sent += 1;

      console.log(
        "TARGET PUSH DEBUG: device success",
        {
          subscriptionId:
            subscription.id,
          userId:
            subscription.user_id,
          badgeCount,
        }
      );
    } catch (error: any) {
      failed += 1;

      console.error(
        "TARGET PUSH DEBUG: device failed",
        subscription.id,
        error
      );

      if (
        error?.statusCode === 404 ||
        error?.statusCode === 410
      ) {
        expiredSubscriptionIds.push(
          subscription.id
        );
      }
    }
  }

  if (expiredSubscriptionIds.length > 0) {
    const { error: deleteError } =
      await supabase
        .from("push_subscriptions")
        .delete()
        .in(
          "id",
          expiredSubscriptionIds
        );

    if (deleteError) {
      console.error(
        "TARGET PUSH EXPIRED SUBSCRIPTIONS DELETE ERROR:",
        deleteError
      );
    }
  }

  console.log(
    "TARGET PUSH DEBUG: summary",
    {
      sent,
      failed,
    }
  );

  return {
    sent,
    failed,
  };
}


function targetHitColumn(
  alertType: string
): string | null {
  const columns: Record<string, string> = {
    chart_target1: "chart_target_1_hit_at",
    chart_target2: "chart_target_2_hit_at",
    chart_target3: "chart_target_3_hit_at",
    chart_target4: "chart_target_4_hit_at",
    chart_target5: "chart_target_5_hit_at",
    chart_target6: "chart_target_6_hit_at",

    contract_target1: "contract_target_1_hit_at",
    contract_target2: "contract_target_2_hit_at",
    contract_target3: "contract_target_3_hit_at",
    contract_target4: "contract_target_4_hit_at",
    contract_target5: "contract_target_5_hit_at",
    contract_target6: "contract_target_6_hit_at",
  };

  return columns[alertType] || null;
}

function targetValueColumn(
  alertType: string
): string | null {
  const columns: Record<string, string> = {
    chart_target1: "chart_target_1",
    chart_target2: "chart_target_2",
    chart_target3: "chart_target_3",
    chart_target4: "chart_target_4",
    chart_target5: "chart_target_5",
    chart_target6: "chart_target_6",

    contract_target1: "contract_target_1",
    contract_target2: "contract_target_2",
    contract_target3: "contract_target_3",
    contract_target4: "contract_target_4",
    contract_target5: "contract_target_5",
    contract_target6: "contract_target_6",
  };

  return columns[alertType] || null;
}

function rejectionLabel(reason: string) {
  switch (reason) {
    case "price_not_reached":
      return "السعر لم يصل إلى الهدف";
    case "already_hit":
      return "الهدف مسجل مسبقًا";
    case "trade_closed":
      return "الصفقة مغلقة";
    case "no_matching_trade":
      return "لا توجد صفقة مطابقة";
    case "ambiguous_trade":
      return "أكثر من صفقة مطابقة، يلزم إضافة trade_id للتنبيه";
    case "not_an_option":
      return "الصفقة ليست عقد أوبشن";
    case "target_missing":
      return "قيمة الهدف غير محفوظة في الصفقة";
    case "price_missing":
      return "التنبيه بلا سعر";
    default:
      return reason;
  }
}

function finiteNumber(
  value: unknown
): number | null {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed)
    ? parsed
    : null;
}

export async function POST(
  request: NextRequest
) {
  try {
    const expectedSecret =
      process.env
        .TRADINGVIEW_WEBHOOK_SECRET;

    if (!expectedSecret) {
      console.error(
        "TRADINGVIEW ENV ERROR: Missing TRADINGVIEW_WEBHOOK_SECRET"
      );

      return NextResponse.json(
        {
          ok: false,
          error:
            "Webhook is not configured.",
        },
        {
          status: 500,
        }
      );
    }

    const body = await request
      .json()
      .catch(() => null);

    if (
      !body ||
      typeof body !== "object"
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Invalid JSON body.",
        },
        {
          status: 400,
        }
      );
    }

    const receivedSecret =
      String(
        body.secret || ""
      );

    if (
      receivedSecret !==
      expectedSecret
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: "Unauthorized.",
        },
        {
          status: 401,
        }
      );
    }

    const symbol = String(
      body.symbol || ""
    )
      .trim()
      .toUpperCase();

    const alertType = String(
      body.alert_type || "custom"
    ).trim();

    const message = String(
      body.message || ""
    ).trim();

    const rawPrice =
      body.price;

    const parsedPrice =
      rawPrice === null ||
      rawPrice === undefined ||
      rawPrice === ""
        ? null
        : Number(rawPrice);

    // تنبيهات العقد اللحظي تُرسل سعر السهم الواحد من شارت العقد،
    // والصفقة مسجّلة بقيمة العقد الكاملة، فنضرب في 100 قبل المقارنة.
    const priceMultiplier =
      Number(body.price_multiplier) === 100
        ? 100
        : 1;

    const price =
      parsedPrice !== null &&
      Number.isFinite(parsedPrice)
        ? Math.round(
            parsedPrice *
              priceMultiplier *
              10000
          ) / 10000
        : null;

    if (!symbol) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "symbol is required.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      !allowedAlertTypes.has(
        alertType
      )
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Invalid alert_type.",
        },
        {
          status: 400,
        }
      );
    }

    const supabaseUrl =
      process.env
        .NEXT_PUBLIC_SUPABASE_URL;

    const serviceRoleKey =
      process.env
        .SUPABASE_SERVICE_ROLE_KEY;

    if (
      !supabaseUrl ||
      !serviceRoleKey
    ) {
      console.error(
        "SUPABASE ENV ERROR: Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY"
      );

      return NextResponse.json(
        {
          ok: false,
          error:
            "Database is not configured.",
        },
        {
          status: 500,
        }
      );
    }

    const supabase =
      createClient(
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
      data: rule,
      error: ruleError,
    } = await supabase
      .from(
        "alert_automation_rules"
      )
      .select(`
        alert_type,
        auto_publish,
        send_to_platform,
        send_to_telegram,
        is_active
      `)
      .eq(
        "alert_type",
        alertType
      )
      .maybeSingle();

    if (ruleError) {
      console.error(
        "TRADINGVIEW RULE READ ERROR:",
        ruleError
      );

      return NextResponse.json(
        {
          ok: false,
          error:
            "Could not read automation rule.",
        },
        {
          status: 500,
        }
      );
    }

    if (!rule) {
      return NextResponse.json(
        {
          ok: true,
          ignored: true,
          reason:
            "Automation rule was not found.",
        },
        {
          status: 200,
        }
      );
    }

    if (!rule.is_active) {
      return NextResponse.json(
        {
          ok: true,
          ignored: true,
          reason:
            "Rule is inactive.",
        },
        {
          status: 200,
        }
      );
    }

    const shouldPublish =
      Boolean(
        rule.auto_publish
      );

    const defaultMessage =
      `${alertTypeLabel(
        alertType
      )} — ${symbol}` +
      (price !== null
        ? ` عند ${price}`
        : "");

    const finalMessage =
      message ||
      defaultMessage;

    // =====================================================
    // تنبيهات الأهداف: نحدد الصفقة ونتحقق من السعر
    // قبل حفظ التنبيه أو نشر أي شيء.
    // =====================================================
    const hitColumn =
      targetHitColumn(alertType);

    const targetColumn =
      targetValueColumn(alertType);

    const isContractTarget =
      alertType.startsWith("contract_");

    let tradeToUpdate: {
      id: string | number;
      [key: string]: unknown;
    } | null = null;

    let matchedTradeId: string | null = null;
    let targetPrice: number | null = null;
    let targetRejectedReason: string | null = null;

    function isActiveTrade(
      trade: Record<string, unknown>
    ) {
      return (
        !trade.deleted_at &&
        !["closed", "stopped"].includes(
          String(trade.status || "")
        )
      );
    }

    if (hitColumn) {
      const payloadTradeId =
        body.trade_id === null ||
        body.trade_id === undefined ||
        body.trade_id === ""
          ? null
          : String(body.trade_id);

      if (payloadTradeId) {
        const {
          data: exactTrade,
          error: exactTradeError,
        } = await supabase
          .from("trades")
          .select("*")
          .eq("id", payloadTradeId)
          .maybeSingle();

        if (exactTradeError) {
          console.error(
            "TRADINGVIEW TARGET TRADE READ ERROR:",
            exactTradeError
          );
        } else if (exactTrade) {
          tradeToUpdate = exactTrade;
        }
      }

      if (!tradeToUpdate) {
        // بدون trade_id: نبحث بالرمز، ونستخدم بيانات العقد
        // (الانتهاء والنوع والسترايك) إن كانت في رمز التنبيه.
        const option =
          parseOptionSymbol(symbol);

        const underlying =
          option?.underlying || symbol;

        const {
          data: candidates,
          error: candidatesError,
        } = await supabase
          .from("trades")
          .select("*")
          .eq("send_to_site", true)
          .ilike("symbol", underlying)
          .order("created_at", {
            ascending: false,
          })
          .limit(20);

        if (candidatesError) {
          console.error(
            "TRADINGVIEW TARGET TRADE MATCH ERROR:",
            candidatesError
          );
        }

        let matches = (
          (candidates || []) as {
            id: string | number;
            [key: string]: unknown;
          }[]
        ).filter(isActiveTrade);

        if (isContractTarget) {
          matches = matches.filter(
            (trade) =>
              trade.asset_type === "option"
          );
        }

        if (option) {
          const expiry = `20${option.expiration.slice(0, 2)}-${option.expiration.slice(2, 4)}-${option.expiration.slice(4, 6)}`;

          matches = matches.filter(
            (trade) =>
              String(
                trade.option_type || ""
              ).toLowerCase() ===
                option.optionType.toLowerCase() &&
              Number(trade.strike_price) ===
                Number(option.strike) &&
              String(
                trade.expiration_date || ""
              ).slice(0, 10) === expiry
          );
        }

        if (matches.length === 1) {
          tradeToUpdate = matches[0];
        } else if (matches.length > 1) {
          targetRejectedReason =
            "ambiguous_trade";
        }
      }

      if (tradeToUpdate) {
        matchedTradeId =
          String(tradeToUpdate.id);

        if (targetColumn) {
          targetPrice =
            finiteNumber(
              tradeToUpdate[
                targetColumn
              ]
            );
        }
      }

      if (!targetRejectedReason) {
        if (!tradeToUpdate) {
          targetRejectedReason =
            "no_matching_trade";
        } else if (
          !isActiveTrade(tradeToUpdate)
        ) {
          targetRejectedReason =
            "trade_closed";
        } else if (
          isContractTarget &&
          tradeToUpdate.asset_type !==
            "option"
        ) {
          targetRejectedReason =
            "not_an_option";
        } else if (
          tradeToUpdate[hitColumn]
        ) {
          targetRejectedReason =
            "already_hit";
        } else if (targetPrice === null) {
          targetRejectedReason =
            "target_missing";
        } else if (price === null) {
          targetRejectedReason =
            "price_missing";
        } else {
          // سعر العقد: صاعد دائمًا. سعر السهم: هابط لعقد PUT فقط.
          const goesDown =
            !isContractTarget &&
            tradeToUpdate.asset_type ===
              "option" &&
            String(
              tradeToUpdate.option_type ||
                ""
            ).toLowerCase() === "put";

          // تنبيهات قديمة لعقد لحظي (قبل إضافة price_multiplier): الشارت يرسل
          // سعر السهم الواحد والصفقة مسجّلة بقيمة العقد، فنضرب في 100.
          const comparablePrice =
            isContractTarget &&
            priceMultiplier === 1 &&
            tradeToUpdate.asset_type ===
              "option" &&
            tradeToUpdate.trading_style ===
              "scalp" &&
            price * 20 < targetPrice
              ? Math.round(price * 100 * 10000) /
                10000
              : price;

          const reached = goesDown
            ? comparablePrice <= targetPrice + 1e-6
            : comparablePrice >= targetPrice - 1e-6;

          if (!reached) {
            targetRejectedReason =
              "price_not_reached";
          }
        }
      }

      if (targetRejectedReason) {
        console.warn(
          "TRADINGVIEW TARGET REJECTED:",
          {
            symbol,
            alertType,
            price,
            targetPrice,
            matchedTradeId,
            reason: targetRejectedReason,
          }
        );
      }
    }

    const effectivePublish =
      shouldPublish &&
      !targetRejectedReason;

    const status =
      targetRejectedReason
        ? "rejected"
        : shouldPublish
        ? "published"
        : "pending";

    const {
      data: insertedAlert,
      error: insertError,
    } = await supabase
      .from("alerts")
      .insert({
        symbol,

        trade_id:
          tradeToUpdate?.id &&
          /^[0-9]+$/.test(String(tradeToUpdate.id))
            ? Number(tradeToUpdate.id)
            : null,

        alert_type:
          alertType,

        title:
          alertTypeLabel(
            alertType
          ),

        message:
          targetRejectedReason
            ? `${finalMessage} — رُفض: ${rejectionLabel(
                targetRejectedReason
              )}`
            : finalMessage,

        price,

        source:
          "tradingview",

        status,

        publish_to_platform:
          Boolean(
            rule.send_to_platform
          ) && !targetRejectedReason,

        publish_to_telegram:
          Boolean(
            rule.send_to_telegram
          ) && !targetRejectedReason,

        tradingview_payload: {
          ...body,
          secret: undefined,
          target_price: targetPrice,
          matched_trade_id:
            matchedTradeId,
          rejected_reason:
            targetRejectedReason,
        },

        published_at:
          effectivePublish
            ? new Date().toISOString()
            : null,
      })
      .select("id")
      .single();

    if (insertError) {
      console.error(
        "TRADINGVIEW ALERT INSERT ERROR:",
        insertError
      );

      return NextResponse.json(
        {
          ok: false,
          error:
            "Could not save alert.",
        },
        {
          status: 500,
        }
      );
    }

    let tradeTargetUpdated = false;

    if (
      hitColumn &&
      tradeToUpdate &&
      effectivePublish
    ) {
      const hitAt =
        new Date().toISOString();

      // شرط "لم يتحقق بعد" يمنع التسجيل المزدوج إذا وصل تنبيهان معًا
      const {
        data: updatedRows,
        error: targetUpdateError,
      } = await supabase
        .from("trades")
        .update({
          [hitColumn]: hitAt,
          updated_at: hitAt,
        })
        .eq("id", tradeToUpdate.id)
        .is(hitColumn, null)
        .select("id");

      if (targetUpdateError) {
        console.error(
          "TRADINGVIEW TARGET CARD UPDATE ERROR:",
          targetUpdateError
        );
      } else {
        tradeTargetUpdated =
          Boolean(
            updatedRows &&
              updatedRows.length > 0
          );
      }

      // تنبيهان لنفس الهدف وصلا معًا: الثاني لا يُعرض حتى لا يتكرر في البطاقة
      if (
        !targetUpdateError &&
        !tradeTargetUpdated &&
        insertedAlert?.id
      ) {
        await supabase
          .from("alerts")
          .update({
            status: "rejected",
            publish_to_platform: false,
          })
          .eq("id", insertedAlert.id);
      }
    }

    let telegramSent =
      false;

    if (
      effectivePublish &&
      rule.send_to_telegram &&
      (!hitColumn || tradeTargetUpdated)
    ) {
      const replyToMessageId =
        await findTradeTelegramMessageId(
          supabase,
          {
            body,
            symbol,
            tradeToUpdate,
          }
        );

      telegramSent =
        await sendTelegram({
          symbol,
          alertType,
          price,
          targetPrice,
          message:
            finalMessage,
          replyToMessageId,
        });

      // حفظ نتيجة الإرسال مع التنبيه، حتى يظهر الفشل في لوحة الإدارة ويُعاد إرساله
      const { error: telegramStatusError } =
        await supabase
          .from("alerts")
          .update({
            telegram_status: telegramSent
              ? "sent"
              : "failed",
            telegram_error: telegramSent
              ? null
              : lastTelegramError,
          })
          .eq("id", insertedAlert.id);

      if (telegramStatusError) {
        console.error(
          "TELEGRAM STATUS SAVE ERROR:",
          telegramStatusError.message
        );
      }
    }

    // أي هدف تحقق: الصفقة لم تعد صالحة للدخول
    if (
      tradeTargetUpdated &&
      tradeToUpdate
    ) {
      const { error: entryStatusError } =
        await supabase
          .from("trades")
          .update({ entry_status: "invalid" })
          .eq("id", tradeToUpdate.id)
          .or("entry_status.is.null,entry_status.neq.invalid");

      if (entryStatusError) {
        console.error(
          "ENTRY STATUS AUTO INVALID ERROR:",
          entryStatusError.message
        );
      }
    }

    let pushSent = 0;
    let pushFailed = 0;

    const shouldSendPush =
      effectivePublish &&
      (
        (
          hitColumn &&
          tradeTargetUpdated
        ) ||
        (
          !hitColumn &&
          pushAlertTypes.has(alertType)
        )
      );

    if (shouldSendPush) {
      const pushResult =
        await sendTargetPush(
          supabase,
          {
            symbol,
            alertType,
            price,
          }
        );

      pushSent = pushResult.sent;
      pushFailed = pushResult.failed;
    }

    let allTargetsClosed = false;

    if (
      tradeTargetUpdated &&
      matchedTradeId
    ) {
      try {
        const allTargets =
          await closeTradeIfAllTargetsHit(
            matchedTradeId
          );

        allTargetsClosed =
          allTargets.closed;
      } catch (allTargetsError) {
        console.error(
          "TRADINGVIEW ALL TARGETS CHECK ERROR:",
          allTargetsError
        );
      }
    }

    return NextResponse.json(
      {
        ok: true,

        target_rejected_reason:
          targetRejectedReason,

        all_targets_closed:
          allTargetsClosed,

        alert_id:
          insertedAlert.id,

        alert_type:
          alertType,

        status,

        publish_to_platform:
          Boolean(
            rule.send_to_platform
          ),

        publish_to_telegram:
          Boolean(
            rule.send_to_telegram
          ),

        telegram_sent:
          telegramSent,

        push_sent:
          pushSent,

        push_failed:
          pushFailed,

        trade_target_updated:
          tradeTargetUpdated,

        matched_trade_id:
          matchedTradeId,

        target_price:
          targetPrice,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    console.error(
      "TRADINGVIEW WEBHOOK ERROR:",
      error
    );

    return NextResponse.json(
      {
        ok: false,
        error:
          "Internal server error.",
      },
      {
        status: 500,
      }
    );
  }
}
