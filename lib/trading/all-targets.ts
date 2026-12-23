import { createClient as createAdminClient } from "@supabase/supabase-js";
import { getArabicCompanyNameBySymbol } from "@/lib/company-names";
import { savedCompanyLogoDataUrl } from "@/lib/trading/company-logo";
import { renderCloseCardJpeg } from "@/lib/trading/close-card-server";
import { telegramReplyParameters } from "@/lib/trading/telegram-reply";

/*
 * عند تحقق جميع الأهداف:
 * - عقود الأوبشن: جميع أهداف العقد المحددة.
 * - الأسهم: جميع أهداف الشارت المحددة.
 * تُغلق الصفقة (سبب الإغلاق: تحقق هدف)، وتُرسل رسالة للتليجرام وتنبيه للمنصة.
 *
 * الإغلاق مشروط بأن الصفقة ما زالت مفتوحة، لذلك لا تتكرر الرسائل
 * حتى لو استُدعيت الدالة أكثر من مرة لنفس الصفقة.
 * لا يُسجَّل سعر خروج أو ربح، لأن قرار البيع يعود لكل متداول.
 */

export const ALL_TARGETS_ALERT_TYPE = "all_targets_hit";
export const ALL_TARGETS_TITLE = "🏆 تم تحقيق جميع أهداف الصفقة بنجاح";

const ALL_TARGETS_BODY = [
  "وصلت الصفقة إلى الهدف النهائي المحدد مسبقاً.",
  "",
  "وفق الخطة المنشورة للصفقة، حان وقت مراجعة إغلاق الصفقة أو جني الأرباح. القرار الأول والأخير يعود إليكم، وفق إدارتكم للمخاطر ورأس المال.",
].join("\n");

type TradeRow = Record<string, unknown> & {
  id: string | number;
  symbol: string | null;
  asset_type: string | null;
  option_type: string | null;
  strike_price: number | null;
  expiration_date: string | null;
  status: string | null;
  deleted_at: string | null;
  send_to_site: boolean | null;
  send_to_telegram: boolean | null;
  created_by: string | null;
};

export type AllTargetsResult =
  | { closed: false; reason: string }
  | {
      closed: true;
      targets: number;
      telegram: boolean;
      platform: boolean;
    };

function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    return null;
  }

  return createAdminClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function riyadhNow() {
  const now = new Date();

  // التاريخ الهجري (تقويم أم القرى)
  const date = new Intl.DateTimeFormat(
    "ar-SA-u-ca-islamic-umalqura",
    {
      timeZone: "Asia/Riyadh",
      dateStyle: "full",
    }
  ).format(now);

  const time = new Intl.DateTimeFormat("ar-SA", {
    timeZone: "Asia/Riyadh",
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);

  return { date, time };
}

function siteUrl() {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "https://golden-trading-xi.vercel.app");

  return configured.replace(/\/$/, "");
}

/* الأهداف التي تُعتبر "جميع الأهداف" لهذه الصفقة */
export function requiredTargets(trade: Record<string, unknown>) {
  const prefix =
    trade.asset_type === "option" ? "contract" : "chart";

  const list: { value: number; hit: boolean }[] = [];

  for (let i = 1; i <= 6; i += 1) {
    const raw = trade[`${prefix}_target_${i}`];

    if (raw === null || raw === undefined || raw === "") {
      continue;
    }

    const value = Number(raw);

    if (!Number.isFinite(value)) {
      continue;
    }

    list.push({
      value,
      hit: Boolean(trade[`${prefix}_target_${i}_hit_at`]),
    });
  }

  return list;
}

function contractLine(trade: TradeRow) {
  if (trade.asset_type !== "option") {
    return "📈 صفقة سهم";
  }

  const side =
    String(trade.option_type || "").toLowerCase() === "put"
      ? "PUT"
      : "CALL";

  const parts = [`📄 عقد ${side}`];

  if (trade.strike_price !== null && trade.strike_price !== undefined) {
    parts.push(`سترايك ${trade.strike_price}`);
  }

  if (trade.expiration_date) {
    parts.push(`انتهاء ${String(trade.expiration_date).slice(0, 10)}`);
  }

  return parts.join(" • ");
}

async function sendTelegram(trade: TradeRow, targets: number[]) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.error("ALL TARGETS TELEGRAM: missing env");
    return false;
  }

  const { date, time } = riyadhNow();
  const symbol = escapeHtml(String(trade.symbol || "").toUpperCase());

  const text = [
    `<b>${ALL_TARGETS_TITLE}</b>`,
    "",
    `📊 الرمز: <b>${symbol}</b>`,
    escapeHtml(contractLine(trade)),
    `🎯 الأهداف المحققة: ${targets.map((t) => `$${t}`).join(" ← ")}`,
    "",
    escapeHtml(ALL_TARGETS_BODY),
    "",
    "✅ تم إغلاق الصفقة في المنصة.",
    "",
    `🗓️ ${escapeHtml(date)}`,
    `🕒 ${escapeHtml(time)}`,
    "",
    `🔗 <a href="${siteUrl()}/dashboard/archive">عرض الصفقة في المنصة</a>`,
  ].join("\n");

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: "HTML",
          disable_web_page_preview: true,
          // رسالة الإغلاق تنزل كرد على رسالة الصفقة الأصلية
          ...telegramReplyParameters(trade.telegram_message_id),
        }),
        cache: "no-store",
      }
    );

    const result = await response.json().catch(() => null);

    if (!response.ok || !result?.ok) {
      console.error("ALL TARGETS TELEGRAM ERROR:", result?.description);
      return false;
    }

    return true;
  } catch (error) {
    console.error("ALL TARGETS TELEGRAM UNEXPECTED:", error);
    return false;
  }
}

// بطاقة الربح لصفقات العقود (مثل بطاقة الخروج السريع)، تُرسل كرد على رسالة العقد الأصلية.
// العقد اللحظي مسجّل بقيمة العقد كاملة، وباقي صفقات العقود بسعر السهم (× 100).
export async function sendOptionProfitCard(
  trade: TradeRow,
  exitValue: number,
  heading = "أغلق العقد بتحقيق جميع أهدافه"
) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) return false;

  // صفقة سهم: سعر السهم × عدد الأسهم
  const isStock = trade.asset_type !== "option";
  const isQuickContract = !isStock && trade.trading_style === "scalp";
  const multiplier = isStock || isQuickContract ? 1 : 100;

  const entry = Number(
    (!isStock && !isQuickContract && trade.option_entry_price) || trade.entry_price
  );
  const exit = Number(exitValue);
  const contracts = Math.max(1, Math.floor(Number(trade.quantity) || 1));

  // حماية: إذا كان سعر الدخول المسجّل سعر السهم الأساسي وليس العقد، لا تُرسل بطاقة
  if (!(entry > 0) || !(exit > entry) || (!isStock && exit / entry > 50)) return false;

  const symbol = String(trade.symbol || "").toUpperCase();
  const arabicName = getArabicCompanyNameBySymbol(symbol);

  const image = await renderCloseCardJpeg(
    {
      symbol,
      arabicName: arabicName && arabicName !== symbol ? arabicName : "",
      optionType: String(trade.option_type || "").toLowerCase() === "put" ? "put" : "call",
      strike: String(trade.strike_price ?? ""),
      expiration: String(trade.expiration_date || ""),
      entry,
      exit,
      contracts,
      multiplier,
      tradingStyle: String(trade.trading_style || ""),
      assetType: isStock ? "stock" : "option",
    },
    await savedCompanyLogoDataUrl(symbol)
  );

  if (!image) return false;

  const profit = Math.round((exit - entry) * multiplier * contracts * 100) / 100;
  const pct = Math.round(((exit - entry) / entry) * 1000) / 10;
  const riyal = Math.round(profit * 3.75).toLocaleString("en-US");

  const caption = [
    `🏆 <b>${escapeHtml(heading)} — ${escapeHtml(symbol)}</b>`,
    isStock
      ? `📊 سهم • عدد الأسهم: <b>${contracts}</b> • الدخول $${entry} ← الخروج $${exit}`
      : `📦 عدد العقود: <b>${contracts}</b>`,
    `✅ الربح: <b>+$${profit.toLocaleString("en-US")}</b> ≈ <b>${riyal} ريال</b> (+${pct}%)`,
    "",
    "<i>لأغراض تعليمية وتدريبية وليست توصية شراء أو بيع.</i>",
  ].join("\n");

  const form = new FormData();
  form.append("chat_id", chatId);
  form.append("photo", new Blob([new Uint8Array(image)], { type: "image/jpeg" }), "quick-result.jpg");
  form.append("caption", caption);
  form.append("parse_mode", "HTML");

  const replyTo = Number(trade.telegram_message_id) || 0;
  if (replyTo) {
    form.append(
      "reply_parameters",
      JSON.stringify({ message_id: replyTo, allow_sending_without_reply: true })
    );
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
      method: "POST",
      body: form,
      cache: "no-store",
    });
    const result = await response.json().catch(() => null);

    if (!response.ok || !result?.ok) {
      console.error("ALL TARGETS PROFIT CARD ERROR:", result?.description);
      return false;
    }

    return true;
  } catch (error) {
    console.error("ALL TARGETS PROFIT CARD UNEXPECTED:", error);
    return false;
  }
}

async function publishPlatformAlert(
  db: NonNullable<ReturnType<typeof adminDb>>,
  trade: TradeRow,
  targets: number[],
  actorId: string | null
) {
  const symbol = String(trade.symbol || "").toUpperCase();
  const now = new Date().toISOString();

  const row = {
    symbol: symbol || null,
    trade_id: Number(trade.id) || null,
    title: ALL_TARGETS_TITLE,
    message: `${symbol} — ${ALL_TARGETS_BODY}`,
    price: targets[targets.length - 1] ?? null,
    source: "manual",
    status: "published",
    publish_to_platform: true,
    publish_to_telegram: false,
    tradingview_payload: {
      trade_id: trade.id,
      all_targets_hit: true,
      targets,
    },
    created_by: actorId || trade.created_by,
    published_at: now,
  };

  const first = await db
    .from("alerts")
    .insert({ ...row, alert_type: ALL_TARGETS_ALERT_TYPE });

  if (!first.error) {
    return true;
  }

  // إذا كانت قاعدة البيانات لا تعرف النوع الجديد بعد، نستخدم نوع "خروج" الموجود
  console.warn(
    "ALL TARGETS ALERT TYPE REJECTED, falling back to exit:",
    first.error.message
  );

  const fallback = await db
    .from("alerts")
    .insert({ ...row, alert_type: "exit" });

  if (fallback.error) {
    console.error("ALL TARGETS ALERT ERROR:", fallback.error.message);
    return false;
  }

  return true;
}

// سعر الخروج ونسبة الربح ومبلغه عند الإغلاق بتحقيق جميع الأهداف.
// أوبشن: الدخول = سعر شراء العقد (أو سعر الدخول)، والعقد = 100 سهم، والعقد اللحظي مسجّل بقيمته الكاملة.
// سهم: الدخول = سعر السهم، والمبلغ للسهم الواحد × الكمية.
function allTargetsResult(
  trade: TradeRow,
  targets: { value: number; hit: boolean }[]
) {
  const exit = Math.max(...targets.map((target) => target.value));
  const isOption = trade.asset_type === "option";
  const isQuick = isOption && trade.trading_style === "scalp";
  const entry = Number(
    isOption && !isQuick
      ? trade.option_entry_price || trade.entry_price
      : trade.entry_price
  );

  if (!Number.isFinite(exit) || !Number.isFinite(entry) || entry <= 0 || exit <= 0) {
    return { actual_exit_price: Number.isFinite(exit) && exit > 0 ? exit : null };
  }

  // حماية: أوبشن عادي بسعر دخول للسهم الأساسي بدل العقد لا يُحسب
  if (isOption && !isQuick && exit / entry > 50) {
    return { actual_exit_price: exit };
  }

  const quantity = Math.max(1, Number(trade.quantity) || 1);
  const multiplier = isOption && !isQuick ? 100 : 1;

  return {
    actual_exit_price: exit,
    option_entry_price: isOption ? trade.option_entry_price ?? entry : trade.option_entry_price ?? null,
    realized_return_percent: Math.round(((exit - entry) / entry) * 10000) / 100,
    realized_profit_loss:
      Math.round((exit - entry) * multiplier * quantity * 100) / 100,
  };
}

export async function closeTradeIfAllTargetsHit(
  tradeId: string | number,
  actorId: string | null = null
): Promise<AllTargetsResult> {
  const db = adminDb();

  if (!db) {
    return { closed: false, reason: "no_db" };
  }

  const { data, error } = await db
    .from("trades")
    .select("*")
    .eq("id", tradeId)
    .maybeSingle();

  if (error || !data) {
    return { closed: false, reason: "not_found" };
  }

  const trade = data as TradeRow;

  if (
    trade.deleted_at ||
    ["closed", "stopped"].includes(String(trade.status || ""))
  ) {
    return { closed: false, reason: "inactive" };
  }

  const targets = requiredTargets(trade);

  if (targets.length === 0) {
    return { closed: false, reason: "no_targets" };
  }

  if (!targets.every((target) => target.hit)) {
    return { closed: false, reason: "not_all_hit" };
  }

  const now = new Date().toISOString();

  // النتيجة الفعلية: الخروج عند آخر هدف، حتى يظهر مربع «النتيجة الفعلية» للصفقة
  const result = allTargetsResult(trade, targets);

  // الإغلاق مشروط: إذا أُغلقت الصفقة في نفس اللحظة من مكان آخر لن يُرسل شيء مرة ثانية
  const { data: updated, error: updateError } = await db
    .from("trades")
    .update({
      status: "closed",
      close_reason: "target",
      closed_at: now,
      updated_at: now,
      entry_status: "invalid",
      ...result,
    })
    .eq("id", trade.id)
    .not("status", "in", "(closed,stopped)")
    .select("id");

  if (updateError) {
    console.error("ALL TARGETS CLOSE ERROR:", updateError.message);
    return { closed: false, reason: "update_failed" };
  }

  if (!updated || updated.length === 0) {
    return { closed: false, reason: "already_closed" };
  }

  const values = targets.map((target) => target.value);

  if (trade.created_by || actorId) {
    await db.from("trade_notes").insert({
      trade_id: trade.id,
      note: `🏆 تحققت جميع أهداف الصفقة (${values.join(" ← ")}) وأُغلقت تلقائيًا.`,
      created_by: actorId || trade.created_by,
      created_at: now,
    });
  }

  const telegram = trade.send_to_telegram
    ? await sendTelegram(trade, values)
    : false;

  const profitCard = trade.send_to_telegram
    ? await sendOptionProfitCard(
        trade,
        values[values.length - 1],
        trade.asset_type === "option"
          ? "أغلق العقد بتحقيق جميع أهدافه"
          : "أغلق السهم بتحقيق جميع أهدافه"
      )
    : false;

  const platform =
    trade.send_to_site !== false
      ? await publishPlatformAlert(db, trade, values, actorId)
      : false;

  console.log("ALL TARGETS CLOSED", {
    tradeId: trade.id,
    telegram,
    profitCard,
    platform,
  });

  return {
    closed: true,
    targets: values.length,
    telegram,
    platform,
  };
}

// قيمة الخروج لبطاقة الربح عند الإغلاق اليدوي:
// سعر الخروج الفعلي إن وُجد، وإلا أعلى هدف عقد تحقق.
export function manualCloseExitValue(trade: Record<string, unknown>) {
  const actual = Number(trade.actual_exit_price);
  if (Number.isFinite(actual) && actual > 0) return actual;

  // الأوبشن: أهداف العقد، السهم: أهداف الشارت
  const prefix = trade.asset_type === "option" ? "contract" : "chart";

  for (let n = 6; n >= 1; n--) {
    const value = Number(trade[`${prefix}_target_${n}`]);
    if (trade[`${prefix}_target_${n}_hit_at`] && Number.isFinite(value) && value > 0) {
      return value;
    }
  }

  return null;
}

// بطاقة الربح عند أي إغلاق يدوي لصفقة أوبشن رابحة. الخسارة لا تُرسل لها بطاقة.
export async function sendManualCloseProfitCard(tradeId: string | number) {
  const db = adminDb();
  if (!db) return false;

  const { data: trade } = await db
    .from("trades")
    .select("*")
    .eq("id", tradeId)
    .maybeSingle();

  if (!trade || !trade.send_to_telegram) return false;

  const exit = manualCloseExitValue(trade);
  if (exit === null) return false;

  return sendOptionProfitCard(
    trade as TradeRow,
    exit,
    trade.asset_type === "option" ? "أغلق العقد بتحقيق ربح" : "أغلق السهم بتحقيق ربح"
  );
}

// إرسال رسالة الإغلاق وبطاقة الربح يدويًا لصفقة مغلقة بتحقيق جميع أهدافها
// (مثلاً صفقة كان التليجرام مقفلًا فيها وقت الإغلاق). تُستدعى من الإدارة فقط.
export async function sendClosedTradeTelegram(tradeId: string | number) {
  const db = adminDb();
  if (!db) return { ok: false, reason: "no_db" };

  const { data: trade } = await db
    .from("trades")
    .select("*")
    .eq("id", tradeId)
    .maybeSingle();

  if (!trade || trade.deleted_at) return { ok: false, reason: "not_found" };
  if (trade.status !== "closed") return { ok: false, reason: "not_closed" };

  const targets = requiredTargets(trade);
  const values = targets.map((target) => target.value);
  if (values.length === 0) return { ok: false, reason: "no_targets" };

  const telegram = await sendTelegram(trade as TradeRow, values);
  const exit = manualCloseExitValue(trade) ?? values[values.length - 1];
  const profitCard = await sendOptionProfitCard(
    trade as TradeRow,
    exit,
    trade.asset_type === "option"
      ? "أغلق العقد بتحقيق جميع أهدافه"
      : "أغلق السهم بتحقيق جميع أهدافه"
  );

  return { ok: Boolean(telegram), telegram, profitCard: Boolean(profitCard) };
}
