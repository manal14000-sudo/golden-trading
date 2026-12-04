import {
  NextRequest,
  NextResponse,
} from "next/server";

import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { closeTradeIfAllTargetsHit } from "@/lib/trading/all-targets";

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
}) {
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
      `${
        option
          ? "💵 وقت التنبيه"
          : "💵 وقت التنبيه"
      }: <b>${escapeHtml(
        params.price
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

  const response = await fetch(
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
      }),

      cache: "no-store",
    }
  );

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

    return false;
  }

  return true;
}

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
    data: subscriptions,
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

    const price =
      parsedPrice !== null &&
      Number.isFinite(parsedPrice)
        ? parsedPrice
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

    const status =
      shouldPublish
        ? "published"
        : "pending";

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

    const {
      data: insertedAlert,
      error: insertError,
    } = await supabase
      .from("alerts")
      .insert({
        symbol,

        alert_type:
          alertType,

        title:
          alertTypeLabel(
            alertType
          ),

        message:
          finalMessage,

        price,

        source:
          "tradingview",

        status,

        publish_to_platform:
          Boolean(
            rule.send_to_platform
          ),

        publish_to_telegram:
          Boolean(
            rule.send_to_telegram
          ),

        tradingview_payload:
          body,

        published_at:
          shouldPublish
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

    // =====================================================
    // مزامنة تحقق أهداف الشارت/العقد مع بطاقة الصفقة
    // وقراءة سعر الهدف من الصفقة المحفوظة
    // =====================================================
    const hitColumn =
      targetHitColumn(alertType);

    const targetColumn =
      targetValueColumn(alertType);

    let tradeTargetUpdated = false;
    let matchedTradeId: string | null = null;
    let targetPrice: number | null = null;

    let tradeToUpdate: {
      id: string | number;
      [key: string]: unknown;
    } | null = null;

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
          .eq("send_to_site", true)
          .maybeSingle();

        if (exactTradeError) {
          console.error(
            "TRADINGVIEW TARGET TRADE READ ERROR:",
            exactTradeError
          );
        } else if (exactTrade) {
          tradeToUpdate = exactTrade;

          console.log(
            "TRADINGVIEW TARGET EXACT TRADE MATCHED BY trade_id:",
            {
              payloadTradeId,
              incomingSymbol: symbol,
              tradeSymbol:
                exactTrade.symbol || null,
            }
          );
        } else {
          console.warn(
            "TRADINGVIEW TARGET TRADE ID NOT FOUND; falling back to symbol:",
            {
              payloadTradeId,
              symbol,
            }
          );
        }
      }

      if (!tradeToUpdate) {
        const option =
          parseOptionSymbol(symbol);

        const fallbackSymbol =
          option?.underlying || symbol;

        const {
          data: matchingTrade,
          error: matchingTradesError,
        } = await supabase
          .from("trades")
          .select("*")
          .eq("send_to_site", true)
          .ilike("symbol", fallbackSymbol)
          .is(hitColumn, null)
          .order("created_at", {
            ascending: false,
          })
          .limit(1)
          .maybeSingle();

        if (matchingTradesError) {
          console.error(
            "TRADINGVIEW TARGET TRADE MATCH ERROR:",
            matchingTradesError
          );
        } else if (matchingTrade) {
          tradeToUpdate =
            matchingTrade;
        } else {
          console.warn(
            "TRADINGVIEW TARGET TRADE MATCH SKIPPED: No visible trade with an unhit target matched symbol:",
            fallbackSymbol,
            hitColumn
          );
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

        if (shouldPublish) {
          const alreadyHit =
            Boolean(
              tradeToUpdate[hitColumn]
            );

          if (!alreadyHit) {
            const hitAt =
              new Date().toISOString();

            const {
              error: targetUpdateError,
            } = await supabase
              .from("trades")
              .update({
                [hitColumn]: hitAt,
                updated_at: hitAt,
              })
              .eq(
                "id",
                tradeToUpdate.id
              );

            if (targetUpdateError) {
              console.error(
                "TRADINGVIEW TARGET CARD UPDATE ERROR:",
                targetUpdateError
              );
            } else {
              tradeTargetUpdated = true;
            }
          }
        }
      }
    }

    // بعد معرفة الهدف من الصفقة، نحفظه داخل payload
    // حتى تستطيع المنصة عرضه مع سعر وقت التنبيه.
    if (
      targetPrice !== null &&
      insertedAlert?.id
    ) {
      const {
        error: payloadUpdateError,
      } = await supabase
        .from("alerts")
        .update({
          tradingview_payload: {
            ...body,
            target_price:
              targetPrice,
          },
        })
        .eq(
          "id",
          insertedAlert.id
        );

      if (payloadUpdateError) {
        console.error(
          "TRADINGVIEW ALERT TARGET PRICE PAYLOAD UPDATE ERROR:",
          payloadUpdateError
        );
      }
    }

    let telegramSent =
      false;

    if (
      shouldPublish &&
      rule.send_to_telegram
    ) {
      telegramSent =
        await sendTelegram({
          symbol,
          alertType,
          price,
          targetPrice,
          message:
            finalMessage,
        });
    }

    let pushSent = 0;
    let pushFailed = 0;

    const shouldSendPush =
      shouldPublish &&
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
