import {
  NextRequest,
  NextResponse,
} from "next/server";

import { createClient } from "@supabase/supabase-js";

const allowedAlertTypes = new Set([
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
  "custom",
]);

const tradeStatusByAlertType: Record<
  string,
  string
> = {
  entry: "entered",
  target1: "target1",
  target2: "target2",
  target3: "target3",
  exit: "closed",
  stop_loss: "stopped",
  watch: "waiting",
  average_adjustment:
    "average_adjustment",
};

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function alertTypeLabel(type: string) {
  switch (type) {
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

function normalizeTradeId(
  value: unknown
) {
  const text = String(
    value ?? ""
  ).trim();

  return text || null;
}

async function sendTelegram(params: {
  symbol: string;
  alertType: string;
  price: number | null;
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

  const lines = [
    `<b>${alertTypeLabel(
      params.alertType
    )}</b>`,
    "",
    `📊 الرمز: <b>${escapeHtml(
      params.symbol
    )}</b>`,
  ];

  if (params.price !== null) {
    lines.push(
      `💰 السعر: ${escapeHtml(
        params.price
      )}`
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

async function updateTradeFromAlert(params: {
  // هذا الـ webhook يستخدم Service Role client بدون Database generic
  // لذلك نترك نوع العميل هنا مرنًا لتفادي استنتاج Supabase للجداول كـ never أثناء Build.
  supabase: any;
  tradeId: string | null;
  symbol: string;
  alertType: string;
}) {
  const nextTradeStatus =
    tradeStatusByAlertType[
      params.alertType
    ];

  if (!nextTradeStatus) {
    return {
      updated: false,
      reason:
        "Alert type does not change trade status.",
      tradeId: null as string | null,
      status: null as string | null,
    };
  }

  const now =
    new Date().toISOString();

  /*
    الأفضل دائمًا إرسال trade_id من TradingView.
    إذا لم يُرسل، نستخدم الرمز فقط عندما توجد
    صفقة نشطة واحدة فقط بهذا الرمز، حتى لا
    نحدث صفقة خاطئة إذا كان لديك أكثر من صفقة
    على نفس الشركة.
  */
  let matchedTradeId =
    params.tradeId;

  if (!matchedTradeId) {
    const {
      data: matchingTrades,
      error: matchingError,
    } = await params.supabase
      .from("trades")
      .select(
        "id, symbol, status, created_at"
      )
      .eq(
        "symbol",
        params.symbol
      )
      .not(
        "status",
        "in",
        '("closed","stopped")'
      )
      .order(
        "created_at",
        {
          ascending: false,
        }
      )
      .limit(2);

    if (matchingError) {
      console.error(
        "TRADINGVIEW TRADE MATCH ERROR:",
        matchingError
      );

      return {
        updated: false,
        reason:
          "Could not match trade.",
        tradeId: null,
        status: null,
      };
    }

    if (
      !matchingTrades ||
      matchingTrades.length === 0
    ) {
      return {
        updated: false,
        reason:
          "No active trade matched this symbol.",
        tradeId: null,
        status: null,
      };
    }

    if (
      matchingTrades.length > 1
    ) {
      console.warn(
        "TRADINGVIEW TRADE MATCH SKIPPED: Multiple active trades found for symbol:",
        params.symbol
      );

      return {
        updated: false,
        reason:
          "Multiple active trades matched this symbol. Send trade_id to update safely.",
        tradeId: null,
        status: null,
      };
    }

    matchedTradeId =
      String(
        matchingTrades[0].id
      );
  }

  const {
    data: trade,
    error: tradeReadError,
  } = await params.supabase
    .from("trades")
    .select(
      "id, symbol, status"
    )
    .eq(
      "id",
      matchedTradeId
    )
    .maybeSingle();

  if (tradeReadError) {
    console.error(
      "TRADINGVIEW TRADE READ ERROR:",
      tradeReadError
    );

    return {
      updated: false,
      reason:
        "Could not read trade.",
      tradeId:
        matchedTradeId,
      status: null,
    };
  }

  if (!trade) {
    return {
      updated: false,
      reason:
        "trade_id was not found.",
      tradeId:
        matchedTradeId,
      status: null,
    };
  }

  if (
    String(
      trade.symbol || ""
    )
      .trim()
      .toUpperCase() !==
    params.symbol
  ) {
    return {
      updated: false,
      reason:
        "trade_id does not match symbol.",
      tradeId:
        matchedTradeId,
      status:
        trade.status || null,
    };
  }

  if (
    trade.status ===
    nextTradeStatus
  ) {
    return {
      updated: false,
      reason:
        "Trade already has this status.",
      tradeId:
        matchedTradeId,
      status:
        nextTradeStatus,
    };
  }

  const {
    data: updatedTrade,
    error: updateError,
  } = await params.supabase
    .from("trades")
    .update({
      status:
        nextTradeStatus,
      updated_at: now,
    })
    .eq(
      "id",
      matchedTradeId
    )
    .select(
      "id, status, updated_at"
    )
    .single();

  if (updateError) {
    console.error(
      "TRADINGVIEW TRADE STATUS UPDATE ERROR:",
      updateError
    );

    return {
      updated: false,
      reason:
        "Could not update trade status.",
      tradeId:
        matchedTradeId,
      status:
        trade.status || null,
    };
  }

  return {
    updated: true,
    reason: null,
    tradeId:
      String(
        updatedTrade.id
      ),
    status:
      String(
        updatedTrade.status
      ),
  };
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
          error:
            "Unauthorized.",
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
      body.alert_type ||
        "custom"
    )
      .trim()
      .toLowerCase();

    const tradeId =
      normalizeTradeId(
        body.trade_id
      );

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
      Number.isFinite(
        parsedPrice
      )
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
            persistSession:
              false,
            autoRefreshToken:
              false,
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

    if (
      !rule ||
      !rule.is_active
    ) {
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

    /*
      تحديث حالة الصفقة يتم قبل إنشاء التنبيه،
      وبذلك يظهر التغيير في بطاقات التداول،
      صفحة إدارة الصفقات، وأي واجهة تعتمد على
      trades.status / trades.updated_at.
    */
    const tradeUpdate =
      await updateTradeFromAlert({
        supabase,
        tradeId,
        symbol,
        alertType,
      });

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
          message:
            finalMessage,
        });
    }

    return NextResponse.json(
      {
        ok: true,

        alert_id:
          insertedAlert.id,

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

        trade_update: {
          updated:
            tradeUpdate.updated,
          trade_id:
            tradeUpdate.tradeId,
          trade_status:
            tradeUpdate.status,
          reason:
            tradeUpdate.reason,
        },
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
