import { createClient as createAdminClient } from "@supabase/supabase-js";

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

  // الإغلاق مشروط: إذا أُغلقت الصفقة في نفس اللحظة من مكان آخر لن يُرسل شيء مرة ثانية
  const { data: updated, error: updateError } = await db
    .from("trades")
    .update({
      status: "closed",
      close_reason: "target",
      closed_at: now,
      updated_at: now,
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

  const platform =
    trade.send_to_site !== false
      ? await publishPlatformAlert(db, trade, values, actorId)
      : false;

  console.log("ALL TARGETS CLOSED", {
    tradeId: trade.id,
    telegram,
    platform,
  });

  return {
    closed: true,
    targets: values.length,
    telegram,
    platform,
  };
}
