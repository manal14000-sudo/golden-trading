"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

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

function riyadhTime() {
  return new Intl.DateTimeFormat(
    "en-GB",
    {
      timeZone: "Asia/Riyadh",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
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
  asset_type?: string | null;
  trading_style?: string | null;
  option_type?: string | null;
  strike_price?: number | null;
  expiration_date?: string | null;
  entry_price?: number | null;
  entry_zone?: string | null;
  target_1?: number | null;
  target_2?: number | null;
  target_3?: number | null;
  stop_loss?: number | null;
  status?: string | null;
  notes?: string | null;
  chart_image_path?: string | null;
};

async function telegramRequest(
  method: "sendMessage" | "sendPhoto",
  body: Record<string, unknown>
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

  const response = await fetch(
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

  const result = await response.json();

  if (!response.ok || !result?.ok) {
    console.error(
      "TELEGRAM SEND ERROR:",
      result
    );
    return false;
  }

  return true;
}

async function sendNewTradeTelegram(
  supabase: Awaited<
    ReturnType<typeof createClient>
  >,
  trade: TelegramTrade
) {
  const lines = [
    "📣 <b>فتح صفقة تدريبية جديدة</b>",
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
      `🎟️ سعر التنفيذ: ${displayValue(
        trade.strike_price
      )}`
    );
  }

  lines.push(
    `🟢 الدخول: ${displayValue(
      trade.entry_price
    )}`
  );

  if (trade.entry_zone) {
    lines.push(
      `📍 منطقة الدخول: ${displayValue(
        trade.entry_zone
      )}`
    );
  }

  lines.push(
    `🛑 وقف الخسارة: ${displayValue(
      trade.stop_loss
    )}`,
    `🎯 هدف 1: ${displayValue(
      trade.target_1
    )}`,
    `🎯 هدف 2: ${displayValue(
      trade.target_2
    )}`,
    `🎯 هدف 3: ${displayValue(
      trade.target_3
    )}`
  );

  if (
    trade.asset_type === "option"
  ) {
    lines.push(
      `📅 انتهاء العقد: ${formatExpirationDate(
        trade.expiration_date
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
    `⏱️ الوقت: ${riyadhTime()}`,
    "",
    "📚 المحتوى والصفقات المعروضة ضمن البرنامج التدريبي ولأغراض تعليمية."
  );

  const caption = lines.join("\n");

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
      const sent =
        await telegramRequest(
          "sendPhoto",
          {
            photo: data.signedUrl,
            caption,
            parse_mode: "HTML",
          }
        );

      if (sent) return true;
    }
  }

  return telegramRequest(
    "sendMessage",
    {
      text: caption,
      parse_mode: "HTML",
    }
  );
}

function nextTargetLine(
  trade: TelegramTrade,
  status: string
) {
  if (status === "target1") {
    return `➡️ الهدف التالي: ${displayValue(
      trade.target_2
    )}`;
  }

  if (status === "target2") {
    return `➡️ الهدف التالي: ${displayValue(
      trade.target_3
    )}`;
  }

  return null;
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
      detail = `الدخول: ${displayValue(
        trade.entry_price
      )}`;
      break;

    case "open":
      title = `🚀 <b>الصفقة مفتوحة — ${symbol}</b>`;
      detail =
        "تم تحديث حالة الصفقة التدريبية إلى مفتوحة.";
      break;

    case "target1":
      title = `✅ <b>تحقق الهدف الأول — ${symbol}</b>`;
      detail = `🎯 الهدف 1: ${displayValue(
        trade.target_1
      )}`;
      break;

    case "target2":
      title = `✅✅ <b>تحقق الهدف الثاني — ${symbol}</b>`;
      detail = `🎯 الهدف 2: ${displayValue(
        trade.target_2
      )}`;
      break;

    case "target3":
      title = `🏆 <b>تحقق الهدف الثالث — ${symbol}</b>`;
      detail = `🎯 الهدف 3: ${displayValue(
        trade.target_3
      )}`;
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

  const nextLine =
    nextTargetLine(
      trade,
      status
    );

  if (nextLine) {
    lines.push(nextLine);
  }

  lines.push(
    "",
    `⏱️ الوقت: ${riyadhTime()}`
  );

  return telegramRequest(
    "sendMessage",
    {
      text: lines.join("\n"),
      parse_mode: "HTML",
    }
  );
}

export async function createTrade(
  formData: FormData
) {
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

  const sendToSite = checked(
    formData,
    "send_to_site"
  );

  const sendToTelegram = checked(
    formData,
    "send_to_telegram"
  );

  const tradePayload = {
    symbol,

    company_name:
      String(
        formData.get(
          "company_name"
        ) || ""
      ).trim() || null,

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

    entry_price: numberOrNull(
      formData.get(
        "entry_price"
      )
    ),

    entry_zone:
      String(
        formData.get(
          "entry_zone"
        ) || ""
      ).trim() || null,

    target_1: numberOrNull(
      formData.get(
        "target_1"
      )
    ),

    target_2: numberOrNull(
      formData.get(
        "target_2"
      )
    ),

    target_3: numberOrNull(
      formData.get(
        "target_3"
      )
    ),

    stop_loss: numberOrNull(
      formData.get(
        "stop_loss"
      )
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

    chart_image_path:
      chartImagePath,

    send_to_site:
      sendToSite,

    send_to_telegram:
      sendToTelegram,

    created_by: user.id,
  };

  const { error } = await supabase
    .from("trades")
    .insert(tradePayload);

  if (error) {
    if (chartImagePath) {
      await supabase.storage
        .from("trade-charts")
        .remove([
          chartImagePath,
        ]);
    }

    throw new Error(
      "تعذر حفظ الصفقة: " +
        error.message
    );
  }

  if (sendToTelegram) {
    await sendNewTradeTelegram(
      supabase,
      tradePayload
    );
  }

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath("/admin");
  revalidatePath(
    "/dashboard"
  );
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
      asset_type,
      trading_style,
      option_type,
      strike_price,
      expiration_date,
      entry_price,
      entry_zone,
      target_1,
      target_2,
      target_3,
      stop_loss,
      status,
      notes,
      chart_image_path,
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
    entry_price: numberOrNull(
      formData.get(
        "entry_price"
      )
    ),

    target_1: numberOrNull(
      formData.get(
        "target_1"
      )
    ),

    target_2: numberOrNull(
      formData.get(
        "target_2"
      )
    ),

    target_3: numberOrNull(
      formData.get(
        "target_3"
      )
    ),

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

    chart_image_path:
      newChartPath,

    send_to_site:
      checked(
        formData,
        "send_to_site"
      ),

    send_to_telegram:
      sendToTelegram,
  };

  const { error } = await supabase
    .from("trades")
    .update(updatePayload)
    .eq("id", tradeId);

  if (error) {
    if (
      chartWasReplaced &&
      newChartPath
    ) {
      await supabase.storage
        .from("trade-charts")
        .remove([
          newChartPath,
        ]);
    }

    throw new Error(
      "تعذر تعديل الصفقة: " +
        error.message
    );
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
    sendToTelegram &&
    newStatus !==
      existingTrade.status
  ) {
    await sendStatusTelegram(
      {
        ...existingTrade,
        ...updatePayload,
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
}

export async function updateTradeStatus(
  formData: FormData
) {
  const {
    supabase,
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
      entry_price,
      entry_zone,
      target_1,
      target_2,
      target_3,
      stop_loss,
      status,
      notes,
      chart_image_path,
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
  }

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath("/admin");
  revalidatePath(
    "/dashboard"
  );
}

export async function deleteTrade(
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
    data: tradeToDelete,
  } = await supabase
    .from("trades")
    .select(
      "chart_image_path"
    )
    .eq("id", tradeId)
    .maybeSingle();

  const { error } =
    await supabase
      .from("trades")
      .delete()
      .eq("id", tradeId);

  if (error) {
    throw new Error(
      "تعذر حذف الصفقة: " +
        error.message
    );
  }

  if (
    tradeToDelete
      ?.chart_image_path
  ) {
    await supabase.storage
      .from("trade-charts")
      .remove([
        tradeToDelete
          .chart_image_path,
      ]);
  }

  revalidatePath(
    "/admin/manage-trades"
  );
  revalidatePath("/admin");
  revalidatePath(
    "/dashboard"
  );
}
