import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import {
  telegramReplyParameters,
  telegramReplyTo,
} from "@/lib/trading/telegram-reply";

type AlertRule = {
  id: string;
  alert_type: string;
  auto_publish: boolean;
  send_to_platform: boolean;
  send_to_telegram: boolean;
  is_active: boolean;
};

type AlertRow = {
  id: string;
  symbol: string | null;
  alert_type: string;
  title: string | null;
  message: string;
  price: number | null;
  source: string;
  status: string;
  publish_to_platform: boolean;
  publish_to_telegram: boolean;
  created_at: string;
  published_at: string | null;
};

type ManualTradeOption = {
  id: string;
  symbol: string;
  company_name: string | null;
  asset_type: string | null;
  strike_price: number | null;
  expiration_date: string | null;
};

const targetHitColumnByAlertType: Record<string, string> = {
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

function isTargetAchievementType(
  alertType: string
) {
  return Boolean(
    targetHitColumnByAlertType[alertType]
  );
}

const alertTypeLabels: Record<string, string> = {
  // الأنواع القديمة — تبقى كما هي
  entry: "دخول",
  target1: "الهدف الأول",
  target2: "الهدف الثاني",
  target3: "الهدف الثالث",
  exit: "خروج",
  stop_loss: "وقف خسارة",
  watch: "مراقبة",
  average_adjustment: "تعديل المتوسط",
  support_zone: "منطقة دعم",
  resistance_zone: "منطقة مقاومة",
  positive_return: "العودة للإيجابية",
  negative_start: "بداية السلبية",
  custom: "تنبيه مخصص",

  // 🎯 أهداف الشارت
  chart_target1: "هدف الشارت الأول",
  chart_target2: "هدف الشارت الثاني",
  chart_target3: "هدف الشارت الثالث",
  chart_target4: "هدف الشارت الرابع",
  chart_target5: "هدف الشارت الخامس",
  chart_target6: "هدف الشارت السادس",

  // 💰 أهداف العقد
  contract_target1: "هدف العقد الأول",
  contract_target2: "هدف العقد الثاني",
  contract_target3: "هدف العقد الثالث",
  contract_target4: "هدف العقد الرابع",
  contract_target5: "هدف العقد الخامس",
  contract_target6: "هدف العقد السادس",
};

const alertTypeIcons: Record<string, string> = {
  // الأنواع القديمة — تبقى كما هي
  entry: "🟢",
  target1: "🎯",
  target2: "🎯",
  target3: "🎯",
  exit: "🟠",
  stop_loss: "🔴",
  watch: "👀",
  average_adjustment: "⚖️",
  support_zone: "🟢",
  resistance_zone: "🔴",
  positive_return: "🟢",
  negative_start: "🔴",
  custom: "🔔",

  // 🎯 أهداف الشارت
  chart_target1: "🎯",
  chart_target2: "🎯",
  chart_target3: "🎯 🏆",
  chart_target4: "🎯 🚀",
  chart_target5: "🎯 ✈️",
  chart_target6: "🎯 🔥",

  // 💰 أهداف العقد
  contract_target1: "💰",
  contract_target2: "💰",
  contract_target3: "💰 🏆",
  contract_target4: "💰 🚀",
  contract_target5: "💰 ✈️",
  contract_target6: "💰 🔥",
};

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function telegramAlertTypeLabel(type: string) {
  switch (type) {
    // الأنواع القديمة — لا نغيّرها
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

    case "average_adjustment":
      return "⚖️ تعديل المتوسط";

    case "support_zone":
      return "🟢 ملامسة منطقة دعم";

    case "resistance_zone":
      return "🔴 ملامسة منطقة مقاومة";

    case "positive_return":
      return "🟢 عودة للإيجابية";

    case "negative_start":
      return "🔴 بداية السلبية";

    // 🎯 أهداف الشارت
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

    // 💰 أهداف العقد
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

function riyadhTelegramTime() {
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

// رقم رسالة الصفقة الأصلية في التليجرام، حتى ينزل التنبيه كرد عليها.
async function tradeTelegramMessageId(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  tradeId: unknown
): Promise<number | null> {
  const id = String(tradeId ?? "").trim();

  if (!/^[0-9]+$/.test(id)) {
    return null;
  }

  const { data } = await supabase
    .from("trades")
    .select("telegram_message_id, deleted_at")
    .eq("id", id)
    .maybeSingle();

  return data && !data.deleted_at
    ? telegramReplyTo(data.telegram_message_id)
    : null;
}

async function sendTelegram(params: {
  symbol: string;
  alertType: string;
  price: number | null;
  message: string;
  replyToMessageId?: number | null;
}) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.error(
      "TELEGRAM ENV ERROR: Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID"
    );

    throw new Error(
      "إعدادات Telegram غير مكتملة في Vercel."
    );
  }

  const lines: string[] = [
    `<b>${telegramAlertTypeLabel(params.alertType)}</b>`,
  ];

  if (params.symbol) {
    lines.push(
      "",
      `📊 الرمز: <b>${escapeHtml(params.symbol)}</b>`
    );
  }

  if (params.price !== null) {
    lines.push(
      `💰 السعر: ${escapeHtml(params.price)}`
    );
  }

  if (params.message) {
    lines.push(
      "",
      `📝 ${escapeHtml(params.message)}`
    );
  }

  lines.push(
    "",
    `🗓️ ${riyadhTelegramDate()}`,
    `🕒 ${riyadhTelegramTime()}`
  );

  const response = await fetch(
    `https://api.telegram.org/bot${token}/sendMessage`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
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

  const result = await response
    .json()
    .catch(() => null);

  if (!response.ok || !result?.ok) {
    console.error(
      "MANUAL TELEGRAM SEND ERROR:",
      result
    );

    throw new Error(
      "تم حفظ التنبيه لكن تعذر إرساله إلى Telegram."
    );
  }

  return true;
}

function riyadhDateKey(value: string | Date) {
  const date =
    value instanceof Date
      ? value
      : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Asia/Riyadh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(date);

  const map = parts.reduce<
    Record<string, string>
  >((acc, part) => {
    if (part.type !== "literal") {
      acc[part.type] = part.value;
    }

    return acc;
  }, {});

  return `${map.year}-${map.month}-${map.day}`;
}

function isTodayInRiyadh(
  value: string | null
) {
  if (!value) {
    return false;
  }

  const publishedDay =
    riyadhDateKey(value);

  if (!publishedDay) {
    return false;
  }

  return (
    publishedDay ===
    riyadhDateKey(new Date())
  );
}

// دالة مساعدة على مستوى الملف: لو بقيت داخل الصفحة يلتقطها إجراء الخادم
// المضمّن، وNext.js لا يستطيع تمرير دالة عادية فتتعطل الصفحة.
async function markTradeTargetHit(
  actionSupabase: Awaited<
    ReturnType<typeof createClient>
  >,
  tradeId: string,
  alertType: string
) {
  const hitColumn =
    targetHitColumnByAlertType[
      alertType
    ];

  if (!hitColumn) {
    return;
  }

  const { error } =
    await actionSupabase
      .from("trades")
      .update({
        [hitColumn]:
          new Date().toISOString(),
        // أي هدف تحقق: الصفقة لم تعد صالحة للدخول
        entry_status: "invalid",
      })
      .eq("id", tradeId);

  if (error) {
    throw new Error(
      "تم إنشاء التنبيه لكن تعذر تحديث حالة الهدف داخل بطاقة الصفقة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/trading"
  );

  revalidatePath(
    "/dashboard/trading"
  );
}

export default async function ManageAlertsPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    profile.role !== "admin"
  ) {
    redirect("/dashboard");
  }

  async function checkAdmin() {
    "use server";

    const actionSupabase =
      await createClient();

    const {
      data: { user: actionUser },
    } =
      await actionSupabase.auth.getUser();

    if (!actionUser) {
      redirect("/login");
    }

    const {
      data: actionProfile,
    } = await actionSupabase
      .from("profiles")
      .select("role")
      .eq("id", actionUser.id)
      .maybeSingle();

    if (
      !actionProfile ||
      actionProfile.role !== "admin"
    ) {
      throw new Error(
        "ليس لديك صلاحية إدارة التنبيهات."
      );
    }

    return {
      supabase: actionSupabase,
      user: actionUser,
    };
  }

  async function createManualAlert(
    formData: FormData
  ) {
    "use server";

    const {
      supabase: actionSupabase,
      user: actionUser,
    } = await checkAdmin();

    let symbol = String(
      formData.get("symbol") || ""
    )
      .trim()
      .toUpperCase();

    const alertType = String(
      formData.get("alert_type") ||
        "custom"
    );

    const targetAchievement =
      isTargetAchievementType(
        alertType
      );

    const tradeId = String(
      formData.get("trade_id") || ""
    ).trim();

    if (
      targetAchievement &&
      !tradeId
    ) {
      throw new Error(
        "اختاري الصفقة المرتبطة عند إرسال تنبيه تحقق هدف شارت أو عقد."
      );
    }

    if (tradeId) {
      const {
        data: linkedTrade,
        error: linkedTradeError,
      } = await actionSupabase
        .from("trades")
        .select(
          "id, symbol, asset_type"
        )
        .eq("id", tradeId)
        .maybeSingle();

      if (
        linkedTradeError ||
        !linkedTrade
      ) {
        throw new Error(
          "تعذر العثور على الصفقة المرتبطة."
        );
      }

      symbol =
        String(
          linkedTrade.symbol || ""
        )
          .trim()
          .toUpperCase();

      if (
        alertType.startsWith(
          "contract_target"
        ) &&
        linkedTrade.asset_type !==
          "option"
      ) {
        throw new Error(
          "أهداف العقد يمكن ربطها بصفقة أوبشن فقط."
        );
      }
    }

    if (
      !Object.keys(
        alertTypeLabels
      ).includes(alertType)
    ) {
      throw new Error(
        "نوع التنبيه غير صالح."
      );
    }

    const title =
      String(
        formData.get("title") || ""
      ).trim() ||
      (targetAchievement
        ? telegramAlertTypeLabel(
            alertType
          )
        : null);

    const rawMessage = String(
      formData.get("message") || ""
    ).trim();

    const message =
      rawMessage ||
      (targetAchievement
        ? `${telegramAlertTypeLabel(
            alertType
          )}${
            symbol
              ? ` — ${symbol}`
              : ""
          }`
        : "");

    const rawPrice = String(
      formData.get("price") || ""
    ).trim();

    const price =
      rawPrice === ""
        ? null
        : Number(rawPrice);

    const publishToPlatform =
      formData.get(
        "publish_to_platform"
      ) === "on";

    const publishToTelegram =
      formData.get(
        "publish_to_telegram"
      ) === "on";

    const publishNow =
      formData.get("publish_now") ===
      "on";

    if (!message) {
      throw new Error(
        "نص التنبيه مطلوب."
      );
    }

    if (
      price !== null &&
      Number.isNaN(price)
    ) {
      throw new Error(
        "السعر غير صالح."
      );
    }

    const status = publishNow
      ? "published"
      : "pending";

    const { data: insertedManualAlert, error } =
      await actionSupabase
        .from("alerts")
        .insert({
          symbol: symbol || null,
          alert_type: alertType,
          title,
          message,
          price,
          source: "manual",
          trade_id:
            tradeId && /^[0-9]+$/.test(tradeId)
              ? Number(tradeId)
              : null,
          status,
          publish_to_platform:
            publishToPlatform,
          publish_to_telegram:
            publishToTelegram,
          tradingview_payload:
            tradeId
              ? {
                  trade_id: tradeId,
                  manual_target_fallback:
                    targetAchievement,
                }
              : null,
          created_by:
            actionUser.id,
          published_at: publishNow
            ? new Date().toISOString()
            : null,
        })
        .select("id")
        .maybeSingle();

    if (error) {
      throw new Error(
        "تعذر حفظ التنبيه: " +
          error.message
      );
    }

    if (
      publishNow &&
      targetAchievement &&
      tradeId
    ) {
      await markTradeTargetHit(
        actionSupabase,
        tradeId,
        alertType
      );
    }

    if (
      publishNow &&
      publishToTelegram
    ) {
      const manualSent = await sendTelegram({
        symbol,
        alertType,
        price,
        message,
        replyToMessageId:
          await tradeTelegramMessageId(
            actionSupabase,
            tradeId
          ),
      });

      if (insertedManualAlert?.id) {
        await actionSupabase
          .from("alerts")
          .update({
            telegram_status: manualSent ? "sent" : "failed",
            telegram_error: manualSent
              ? null
              : "تعذر إرسال الرسالة للتليجرام",
          })
          .eq("id", insertedManualAlert.id);
      }
    }

    revalidatePath(
      "/admin/manage-alerts"
    );

    revalidatePath(
      "/dashboard"
    );

    revalidatePath(
      "/dashboard/alerts"
    );
  }


  async function updateAutomationRule(
    formData: FormData
  ) {
    "use server";

    const {
      supabase: actionSupabase,
    } = await checkAdmin();

    const ruleId = String(
      formData.get("rule_id") || ""
    );

    if (!ruleId) {
      throw new Error(
        "معرف قاعدة التنبيه غير موجود."
      );
    }

    const { error } =
      await actionSupabase
        .from(
          "alert_automation_rules"
        )
        .update({
          auto_publish:
            formData.get(
              "auto_publish"
            ) === "on",

          send_to_platform:
            formData.get(
              "send_to_platform"
            ) === "on",

          send_to_telegram:
            formData.get(
              "send_to_telegram"
            ) === "on",

          is_active:
            formData.get(
              "is_active"
            ) === "on",

          updated_at:
            new Date().toISOString(),
        })
        .eq("id", ruleId);

    if (error) {
      throw new Error(
        "تعذر تحديث قاعدة التنبيه: " +
          error.message
      );
    }

    revalidatePath(
      "/admin/manage-alerts"
    );
  }

  async function reviewAlert(
    formData: FormData
  ) {
    "use server";

    const {
      supabase: actionSupabase,
      user: actionUser,
    } = await checkAdmin();

    const alertId = String(
      formData.get("alert_id") || ""
    );

    const action = String(
      formData.get(
        "review_action"
      ) || ""
    );

    if (!alertId) {
      throw new Error(
        "معرف التنبيه غير موجود."
      );
    }

    if (
      action !== "publish" &&
      action !== "reject"
    ) {
      throw new Error(
        "إجراء المراجعة غير صالح."
      );
    }

    const isPublish =
      action === "publish";

    let alertToPublish:
      | {
          symbol: string | null;
          alert_type: string;
          message: string;
          price: number | null;
          publish_to_telegram: boolean;
          trade_id?: number | null;
          tradingview_payload:
            | {
                trade_id?: string;
                matched_trade_id?: string | null;
              }
            | null;
        }
      | null = null;

    if (isPublish) {
      const {
        data,
        error: readError,
      } = await actionSupabase
        .from("alerts")
        .select(
          `
            symbol,
            alert_type,
            message,
            price,
            publish_to_telegram,
            trade_id,
            tradingview_payload
          `
        )
        .eq("id", alertId)
        .maybeSingle();

      if (readError) {
        throw new Error(
          "تعذر قراءة التنبيه قبل النشر: " +
            readError.message
        );
      }

      alertToPublish = data;
    }

    const { error } =
      await actionSupabase
        .from("alerts")
        .update({
          status: isPublish
            ? "published"
            : "rejected",

          published_at: isPublish
            ? new Date().toISOString()
            : null,

          reviewed_at:
            new Date().toISOString(),

          reviewed_by:
            actionUser.id,
        })
        .eq("id", alertId);

    if (error) {
      throw new Error(
        "تعذر تحديث التنبيه: " +
          error.message
      );
    }

    if (
      isPublish &&
      alertToPublish &&
      isTargetAchievementType(
        alertToPublish.alert_type
      ) &&
      alertToPublish
        .tradingview_payload
        ?.trade_id
    ) {
      await markTradeTargetHit(
        actionSupabase,
        String(
          alertToPublish
            .tradingview_payload
            .trade_id
        ),
        alertToPublish.alert_type
      );
    }

    if (
      isPublish &&
      alertToPublish
        ?.publish_to_telegram
    ) {
      const reviewSent = await sendTelegram({
        symbol:
          alertToPublish.symbol || "",
        alertType:
          alertToPublish.alert_type,
        price:
          alertToPublish.price,
        message:
          alertToPublish.message,
        replyToMessageId:
          await tradeTelegramMessageId(
            actionSupabase,
            alertToPublish.trade_id ??
              alertToPublish
                .tradingview_payload
                ?.matched_trade_id ??
              alertToPublish
                .tradingview_payload
                ?.trade_id
          ),
      });

      await actionSupabase
        .from("alerts")
        .update({
          telegram_status: reviewSent ? "sent" : "failed",
          telegram_error: reviewSent
            ? null
            : "تعذر إرسال الرسالة للتليجرام",
        })
        .eq("id", alertId);
    }

    revalidatePath(
      "/admin/manage-alerts"
    );

    revalidatePath(
      "/dashboard"
    );
  }


  async function deleteSingleAlert(
    formData: FormData
  ) {
    "use server";

    const {
      supabase: actionSupabase,
    } = await checkAdmin();

    const alertId = String(
      formData.get("alert_id") || ""
    ).trim();

    if (!alertId) {
      throw new Error(
        "معرف التنبيه غير موجود."
      );
    }

    const { error } =
      await actionSupabase
        .from("alerts")
        .delete()
        .eq("id", alertId);

    if (error) {
      throw new Error(
        "تعذر حذف التنبيه: " +
          error.message
      );
    }

    revalidatePath(
      "/admin/manage-alerts"
    );
    revalidatePath(
      "/admin/manage-alerts/archive"
    );
    revalidatePath(
      "/admin"
    );
    revalidatePath(
      "/dashboard"
    );
    revalidatePath(
      "/dashboard/alerts"
    );
    revalidatePath(
      "/dashboard/alerts/archive"
    );
  }

  // إعادة إرسال تنبيه فشل وصوله للتليجرام
  async function resendAlertTelegram(
    formData: FormData
  ) {
    "use server";

    const {
      supabase: actionSupabase,
    } = await checkAdmin();

    const alertId = String(
      formData.get("alert_id") || ""
    );

    const { data: failedAlert } =
      await actionSupabase
        .from("alerts")
        .select(
          "id, symbol, alert_type, title, message, price, trade_id, tradingview_payload"
        )
        .eq("id", alertId)
        .maybeSingle();

    if (!failedAlert) {
      throw new Error("التنبيه غير موجود.");
    }

    const sent = await sendTelegram({
      symbol: String(failedAlert.symbol || ""),
      alertType: String(failedAlert.alert_type || "custom"),
      price:
        failedAlert.price === null ||
        failedAlert.price === undefined
          ? null
          : Number(failedAlert.price),
      message: String(failedAlert.message || failedAlert.title || ""),
      replyToMessageId: await tradeTelegramMessageId(
        actionSupabase,
        failedAlert.trade_id ??
          failedAlert.tradingview_payload?.matched_trade_id ??
          failedAlert.tradingview_payload?.trade_id
      ),
    });

    await actionSupabase
      .from("alerts")
      .update({
        telegram_status: sent ? "sent" : "failed",
        telegram_error: sent
          ? null
          : "تعذر الإرسال عند المحاولة مرة أخرى",
      })
      .eq("id", alertId);

    revalidatePath("/admin/manage-alerts");
  }

  async function clearAllAlerts() {
    "use server";

    const {
      supabase: actionSupabase,
    } = await checkAdmin();

    const { error } =
      await actionSupabase
        .from("alerts")
        .delete()
        .not("id", "is", null);

    if (error) {
      throw new Error(
        "تعذر تصفير جميع التنبيهات: " +
          error.message
      );
    }

    revalidatePath(
      "/admin/manage-alerts"
    );
    revalidatePath(
      "/admin/manage-alerts/archive"
    );
    revalidatePath(
      "/admin"
    );
    revalidatePath(
      "/dashboard"
    );
    revalidatePath(
      "/dashboard/alerts"
    );
    revalidatePath(
      "/dashboard/alerts/archive"
    );
  }

  const requiredAutomationRules = [
    {
      alert_type: "positive_return",
      auto_publish: true,
      send_to_platform: true,
      send_to_telegram: true,
      is_active: true,
    },
    {
      alert_type: "negative_start",
      auto_publish: true,
      send_to_platform: true,
      send_to_telegram: true,
      is_active: true,
    },
  ];

  const {
    data: existingRequiredRules,
    error: existingRequiredRulesError,
  } = await supabase
    .from("alert_automation_rules")
    .select("alert_type")
    .in("alert_type", [
      "positive_return",
      "negative_start",
    ]);

  if (existingRequiredRulesError) {
    throw new Error(
      "تعذر التحقق من قواعد العودة للإيجابية والسلبية: " +
        existingRequiredRulesError.message
    );
  }

  const existingRequiredTypes =
    new Set(
      (existingRequiredRules || []).map(
        (rule) => rule.alert_type
      )
    );

  const missingRequiredRules =
    requiredAutomationRules.filter(
      (rule) =>
        !existingRequiredTypes.has(
          rule.alert_type
        )
    );

  if (missingRequiredRules.length > 0) {
    const {
      error: insertRequiredRulesError,
    } = await supabase
      .from("alert_automation_rules")
      .insert(missingRequiredRules);

    if (insertRequiredRulesError) {
      throw new Error(
        "تعذر إنشاء قواعد العودة للإيجابية والسلبية: " +
          insertRequiredRulesError.message
      );
    }
  }

  const {
    data: manualTradesData,
    error: manualTradesError,
  } = await supabase
    .from("trades")
    .select(
      "id, symbol, company_name, asset_type, strike_price, expiration_date"
    )
    .eq("send_to_site", true)
    .order(
      "created_at",
      { ascending: false }
    )
    .limit(50);

  if (manualTradesError) {
    throw new Error(
      "تعذر قراءة الصفقات لاستخدامها في التنبيه اليدوي: " +
        manualTradesError.message
    );
  }

  const manualTrades =
    (manualTradesData ||
      []) as ManualTradeOption[];

  const {
    data: rulesData,
    error: rulesError,
  } = await supabase
    .from("alert_automation_rules")
    .select(
      "id, alert_type, auto_publish, send_to_platform, send_to_telegram, is_active"
    )
    .order(
      "created_at",
      { ascending: true }
    );

  if (rulesError) {
    throw new Error(
      "تعذر قراءة قواعد التنبيهات: " +
        rulesError.message
    );
  }

  const {
    data: pendingAlertsData,
    error: pendingAlertsError,
  } = await supabase
    .from("alerts")
    .select(
      "id, symbol, alert_type, title, message, price, source, status, publish_to_platform, publish_to_telegram, created_at, published_at"
    )
    .eq("status", "pending")
    .order(
      "created_at",
      { ascending: false }
    );

  if (pendingAlertsError) {
    throw new Error(
      "تعذر قراءة التنبيهات بانتظار المراجعة: " +
        pendingAlertsError.message
    );
  }

  const {
    data: recentAlertsData,
    error: recentAlertsError,
  } = await supabase
    .from("alerts")
    .select(
      "id, symbol, alert_type, title, message, price, source, status, publish_to_platform, publish_to_telegram, created_at, published_at"
    )
    .in("status", [
      "published",
      "rejected",
    ])
    .order(
      "created_at",
      { ascending: false }
    )
    .limit(15);

  if (recentAlertsError) {
    throw new Error(
      "تعذر قراءة آخر التنبيهات: " +
        recentAlertsError.message
    );
  }

  // رسائل تليجرام لم تصل خلال آخر 3 أيام
  const { data: failedTelegramData } =
    await supabase
      .from("alerts")
      .select(
        "id, symbol, title, telegram_error, created_at"
      )
      .eq("telegram_status", "failed")
      .gte(
        "created_at",
        new Date(
          Date.now() - 3 * 24 * 60 * 60 * 1000
        ).toISOString()
      )
      .order("created_at", { ascending: false })
      .limit(10);

  const failedTelegramAlerts = (failedTelegramData ||
    []) as Array<{
    id: string;
    symbol: string | null;
    title: string | null;
    telegram_error: string | null;
    created_at: string;
  }>;

  const rules =
    (rulesData || []) as AlertRule[];

  const pendingAlerts =
    (pendingAlertsData || []) as AlertRow[];

  const recentAlerts =
    (recentAlertsData || []) as AlertRow[];


  function isNewAdminAlert(
    alert: AlertRow
  ) {
    if (
      alert.status !== "published"
    ) {
      return false;
    }

    return isTodayInRiyadh(
      alert.published_at ||
        alert.created_at
    );
  }

  const newAlertsCount =
    recentAlerts.filter(
      isNewAdminAlert
    ).length;

  return (
    <AppShell
      name={
        profile.full_name ||
        user.email ||
        "الإدارة"
      }
      role="admin"
    >
      <section className="alerts-admin-page">
        <style>{`
          .alerts-admin-page{
            display:grid;
            gap:18px;
            padding:22px
          }

          .alerts-title h1{
            margin:0;
            color:#f4d35e;
            font-size:34px
          }

          .alerts-title p{
            margin:7px 0 0;
            color:#9da3ad;
            line-height:1.8
          }

          .alerts-card{
            border:1px solid rgba(216,170,25,.22);
            border-radius:17px;
            background:linear-gradient(180deg,#15171c,#0e1014);
            padding:18px
          }

          .alerts-card h2{
            margin:0 0 15px;
            color:#f4d35e;
            font-size:20px
          }

          .alerts-card-head{
            display:flex;
            align-items:center;
            justify-content:space-between;
            gap:12px;
            flex-wrap:wrap;
            margin-bottom:15px
          }

          .alerts-card-head h2{
            margin:0
          }

          .alerts-archive-link{
            display:inline-flex;
            align-items:center;
            justify-content:center;
            min-height:38px;
            padding:0 13px;
            border-radius:9px;
            border:1px solid rgba(244,211,94,.34);
            background:rgba(216,170,25,.07);
            color:#f4d35e;
            text-decoration:none;
            font-size:12px;
            font-weight:1000;
            transition:
              transform .12s ease,
              background .18s ease,
              border-color .18s ease
          }

          .alerts-archive-link:hover{
            transform:translateY(-1px);
            background:rgba(216,170,25,.13);
            border-color:rgba(244,211,94,.65)
          }

          .alerts-head-actions{
            display:flex;
            align-items:center;
            gap:9px;
            flex-wrap:wrap
          }

          .delete-alert-button,
          .clear-alerts-button{
            display:inline-flex;
            align-items:center;
            justify-content:center;
            border-radius:9px;
            font-weight:1000;
            cursor:pointer;
            transition:
              transform .12s ease,
              background .18s ease,
              border-color .18s ease,
              opacity .18s ease;
          }

          .delete-alert-button{
            min-height:34px;
            padding:0 11px;
            border:1px solid #71363b;
            background:#351619;
            color:#ff9aa1;
            font-size:11px
          }

          .delete-alert-button:hover{
            background:#4a1d22;
            border-color:#a84e58
          }

          .clear-alerts-button{
            min-height:38px;
            padding:0 14px;
            border:1px solid #a63f49;
            background:#4a171c;
            color:#ffd6d9;
            font-size:12px
          }

          .clear-alerts-button:hover{
            background:#6a2027;
            border-color:#d45b67
          }

          .delete-alert-button:active,
          .clear-alerts-button:active{
            transform:scale(.97)
          }

          .delete-alert-button:disabled,
          .clear-alerts-button:disabled{
            cursor:wait;
            opacity:.72
          }

          .alerts-grid{
            display:grid;
            grid-template-columns:repeat(2,minmax(0,1fr));
            gap:13px
          }

          .alerts-field{
            display:grid;
            gap:7px;
            color:#e2e5e9;
            font-size:13px;
            font-weight:800
          }

          .alerts-field.full{
            grid-column:1/-1
          }

          .alerts-input,
          .alerts-select,
          .alerts-textarea{
            width:100%;
            box-sizing:border-box;
            border:1px solid #44391f;
            border-radius:10px;
            background:#0c0e12;
            color:white;
            padding:11px 12px;
            outline:none
          }

          .alerts-textarea{
            min-height:115px;
            resize:vertical
          }

          .alerts-input:focus,
          .alerts-select:focus,
          .alerts-textarea:focus{
            border-color:#d8aa19;
            box-shadow:0 0 0 2px rgba(216,170,25,.08)
          }

          .alerts-checks{
            display:flex;
            flex-wrap:wrap;
            gap:10px 18px;
            margin-top:14px
          }

          .alerts-check{
            display:inline-flex;
            align-items:center;
            gap:7px;
            color:#d8dce2;
            font-size:13px;
            font-weight:800
          }

          .alerts-check input{
            width:17px;
            height:17px
          }

          .alerts-button{
            margin-top:16px;
            min-height:46px;
            border-radius:10px;
            border:1px solid #896e20;
            background:#4a3912;
            color:#ffe16a;
            padding:0 22px;
            font-weight:1000;
            cursor:pointer;
            transition:
              background .18s ease,
              border-color .18s ease,
              color .18s ease,
              transform .12s ease,
              opacity .18s ease;
          }

          .alerts-button:hover{
            background:#6b5318;
            border-color:#d8aa19
          }

          .alerts-button:active{
            background:#d8aa19;
            border-color:#ffe16a;
            color:#111;
            transform:scale(.98)
          }

          .alerts-button.is-sending{
            background:#17633a !important;
            border-color:#54dc8a !important;
            color:#d9ffe8 !important;
            cursor:wait;
            opacity:.9;
          }

          .alerts-button:disabled{
            cursor:wait;
            opacity:.82
          }

          .automation-grid{
            display:grid;
            grid-template-columns:repeat(2,minmax(0,1fr));
            gap:12px
          }

          .rule-card{
            border:1px solid #30343b;
            border-radius:13px;
            background:#101217;
            padding:14px
          }

          .rule-head{
            display:flex;
            justify-content:space-between;
            gap:10px;
            align-items:center;
            margin-bottom:10px
          }

          .rule-head strong{
            color:#f4d35e
          }

          .rule-status{
            font-size:10px;
            color:#8f96a0
          }

          .rule-actions{
            display:flex;
            flex-wrap:wrap;
            gap:8px 14px
          }

          .rule-save{
            margin-top:12px;
            min-height:38px;
            width:100%;
            border:1px solid #474b53;
            border-radius:9px;
            background:#1b1e24;
            color:#e9ebef;
            font-weight:900;
            cursor:pointer;
            transition:
              border-color .18s ease,
              color .18s ease,
              background .18s ease,
              transform .12s ease;
          }

          .rule-save:hover{
            border-color:#d8aa19;
            color:#ffe16a
          }

          .rule-save:active{
            background:#4a3912;
            transform:scale(.99)
          }

          .pending-list,
          .history-list{
            display:grid;
            gap:10px
          }

          .alert-item{
            border:1px solid #2e3238;
            border-radius:12px;
            background:#101217;
            padding:13px
          }

          .alert-item.is-new{
            border-color:rgba(244,211,94,.62);
            box-shadow:
              0 0 0 1px rgba(244,211,94,.07),
              0 10px 24px rgba(0,0,0,.18)
          }

          .alert-new-badge{
            display:inline-flex;
            align-items:center;
            justify-content:center;
            min-height:22px;
            padding:2px 8px;
            margin-inline-start:7px;
            border-radius:999px;
            background:#b3261e;
            color:#ffffff;
            font-size:10px;
            font-weight:1000;
            line-height:1
          }

          .alert-item-top{
            display:flex;
            justify-content:space-between;
            align-items:flex-start;
            gap:12px;
            flex-wrap:wrap
          }

          .alert-symbol{
            color:#f4d35e;
            font-weight:1000
          }

          .alert-message{
            margin-top:7px;
            color:#dfe2e7;
            line-height:1.7
          }

          .alert-meta{
            margin-top:8px;
            color:#858c96;
            font-size:11px
          }

          .review-actions{
            display:flex;
            gap:8px;
            margin-top:12px
          }

          .publish-button,
          .reject-button{
            min-height:36px;
            border-radius:8px;
            padding:0 13px;
            font-weight:900;
            cursor:pointer;
            transition:
              transform .12s ease,
              filter .18s ease;
          }

          .publish-button{
            border:1px solid #24613e;
            background:#12351f;
            color:#7ce5a4
          }

          .reject-button{
            border:1px solid #71363b;
            background:#351619;
            color:#ff9299
          }

          .publish-button:active,
          .reject-button:active{
            transform:scale(.96);
            filter:brightness(1.25)
          }

          .alerts-note{
            padding:12px;
            border-radius:10px;
            border:1px solid rgba(216,170,25,.14);
            background:rgba(216,170,25,.04);
            color:#9298a2;
            font-size:11px;
            line-height:1.8
          }

          .telegram-ready-note{
            margin-top:14px;
            border-color:rgba(84,220,138,.22);
            background:rgba(84,220,138,.05);
            color:#8fdcab;
          }

          @media(max-width:800px){
            .alerts-admin-page{
              padding:13px
            }

            .alerts-grid,
            .automation-grid{
              grid-template-columns:1fr
            }

            .alerts-field.full{
              grid-column:auto
            }
          }
        `}</style>

        <div className="alerts-title">
          <h1>
            🔔 مركز التنبيهات
          </h1>

          <p>
            إرسال التنبيهات يدويًا،
            ومراجعة تنبيهات
            TradingView، والتحكم في
            الإرسال التلقائي للمنصة
            وTelegram.
          </p>
        </div>

        <div className="alerts-card">
          <h2>
            ✍️ إرسال تنبيه يدوي
          </h2>

          <form
            id="manual-alert-form"
            action={createManualAlert}
          >
            <div className="alerts-grid">
              <label className="alerts-field">
                رمز الشركة

                <input
                  name="symbol"
                  placeholder="NVDA"
                  className="alerts-input"
                />
              </label>

              <label className="alerts-field">
                نوع التنبيه

                <select
                  name="alert_type"
                  defaultValue="custom"
                  className="alerts-select"
                >
                  {Object.entries(
                    alertTypeLabels
                  ).map(
                    ([value, label]) => (
                      <option
                        key={value}
                        value={value}
                      >
                        {
                          alertTypeIcons[
                            value
                          ]
                        }{" "}
                        {label}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label className="alerts-field full">
                الصفقة المرتبطة
                <span style={{
                  color: "#8fdcab",
                  fontSize: "11px",
                  fontWeight: 700,
                }}>
                  مطلوبة فقط عند إرسال تحقق هدف شارت أو هدف عقد
                </span>

                <select
                  name="trade_id"
                  defaultValue=""
                  className="alerts-select"
                >
                  <option value="">
                    — بدون ربط بصفقة —
                  </option>

                  {manualTrades.map(
                    (trade) => (
                      <option
                        key={trade.id}
                        value={trade.id}
                      >
                        {trade.symbol}
                        {trade.company_name
                          ? ` — ${trade.company_name}`
                          : ""}
                        {trade.asset_type ===
                        "option"
                          ? ` — أوبشن${
                              trade.strike_price !==
                              null
                                ? ` Strike ${trade.strike_price}`
                                : ""
                            }${
                              trade.expiration_date
                                ? ` — ${trade.expiration_date}`
                                : ""
                            }`
                          : " — سهم"}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label className="alerts-field">
                السعر - اختياري

                <input
                  name="price"
                  type="number"
                  step="0.01"
                  placeholder="180.50"
                  className="alerts-input"
                />
              </label>

              <label className="alerts-field">
                عنوان مختصر - اختياري

                <input
                  name="title"
                  placeholder="مثال: تحقق الهدف الأول"
                  className="alerts-input"
                />
              </label>

              <label className="alerts-field full">
                نص التنبيه
                <span style={{
                  color: "#8f96a0",
                  fontSize: "11px",
                  fontWeight: 700,
                }}>
                  اختياري لأهداف الشارت والعقد — سيُنشأ النص تلقائيًا إذا تركتيه فارغًا
                </span>

                <textarea
                  name="message"
                  placeholder="مثال: NVDA تحقق الهدف الأول عند 180"
                  className="alerts-textarea"
                />
              </label>
            </div>

            <div className="alerts-checks">
              <label className="alerts-check">
                <input
                  type="checkbox"
                  name="publish_to_platform"
                  defaultChecked
                />

                نشر في المنصة
              </label>

              <label className="alerts-check">
                <input
                  type="checkbox"
                  name="publish_to_telegram"
                />

                إرسال إلى Telegram
              </label>

              <label className="alerts-check">
                <input
                  type="checkbox"
                  name="publish_now"
                  defaultChecked
                />

                نشر الآن بدون مراجعة
              </label>
            </div>

            <button
              id="manual-alert-submit"
              type="submit"
              className="alerts-button"
            >
              🔔 حفظ وإرسال التنبيه
            </button>
          </form>

          <div className="alerts-note telegram-ready-note">
            ✅ عند تحديد خيار
            &quot;إرسال إلى
            Telegram&quot; مع
            &quot;نشر الآن بدون
            مراجعة&quot; سيتم حفظ
            التنبيه في المنصة وإرساله
            مباشرة إلى قناة Telegram.
          </div>
        </div>

        <div className="alerts-card">
          <h2>
            ⚙️ قواعد الإرسال التلقائي
          </h2>

          <div className="automation-grid">
            {rules.map((rule) => (
              <form
                key={rule.id}
                action={
                  updateAutomationRule
                }
                className="rule-card"
              >
                <input
                  type="hidden"
                  name="rule_id"
                  value={rule.id}
                />

                <div className="rule-head">
                  <strong>
                    {
                      alertTypeIcons[
                        rule.alert_type
                      ]
                    }{" "}
                    {alertTypeLabels[
                      rule.alert_type
                    ] ||
                      rule.alert_type}
                  </strong>

                  <span className="rule-status">
                    {rule.auto_publish
                      ? "إرسال تلقائي"
                      : "مراجعة أولًا"}
                  </span>
                </div>

                <div className="rule-actions">
                  <label className="alerts-check">
                    <input
                      name="auto_publish"
                      type="checkbox"
                      defaultChecked={
                        rule.auto_publish
                      }
                    />
                    تلقائي
                  </label>

                  <label className="alerts-check">
                    <input
                      name="send_to_platform"
                      type="checkbox"
                      defaultChecked={
                        rule.send_to_platform
                      }
                    />
                    المنصة
                  </label>

                  <label className="alerts-check">
                    <input
                      name="send_to_telegram"
                      type="checkbox"
                      defaultChecked={
                        rule.send_to_telegram
                      }
                    />
                    Telegram
                  </label>

                  <label className="alerts-check">
                    <input
                      name="is_active"
                      type="checkbox"
                      defaultChecked={
                        rule.is_active
                      }
                    />
                    مفعّل
                  </label>
                </div>

                <button
                  type="submit"
                  className="rule-save"
                >
                  💾 حفظ القاعدة
                </button>
              </form>
            ))}
          </div>
        </div>

        <div className="alerts-card">
          <h2>
            📡 بانتظار المراجعة
          </h2>

          {pendingAlerts.length === 0 ? (
            <div className="alerts-note">
              لا توجد تنبيهات بانتظار
              المراجعة حاليًا.
            </div>
          ) : (
            <div className="pending-list">
              {pendingAlerts.map(
                (alert) => (
                  <div
                    key={alert.id}
                    className="alert-item"
                  >
                    <div className="alert-item-top">
                      <div>
                        <span className="alert-symbol">
                          {
                            alertTypeIcons[
                              alert
                                .alert_type
                            ]
                          }{" "}
                          {alert.symbol ||
                            "بدون رمز"}
                        </span>

                        <div className="alert-message">
                          {
                            alert.message
                          }
                        </div>
                      </div>

                      <span className="rule-status">
                        {alert.source ===
                        "tradingview"
                          ? "TradingView"
                          : "يدوي"}
                      </span>
                    </div>

                    <div className="alert-meta">
                      {new Intl.DateTimeFormat(
                        "ar-SA",
                        {
                          dateStyle:
                            "medium",
                          timeStyle:
                            "short",
                          timeZone:
                            "Asia/Riyadh",
                        }
                      ).format(
                        new Date(
                          alert.created_at
                        )
                      )}
                    </div>

                    <div className="review-actions">
                      <form
                        action={
                          reviewAlert
                        }
                      >
                        <input
                          type="hidden"
                          name="alert_id"
                          value={
                            alert.id
                          }
                        />

                        <input
                          type="hidden"
                          name="review_action"
                          value="publish"
                        />

                        <button
                          type="submit"
                          className="publish-button"
                        >
                          ✅ نشر
                        </button>
                      </form>

                      <form
                        action={
                          reviewAlert
                        }
                      >
                        <input
                          type="hidden"
                          name="alert_id"
                          value={
                            alert.id
                          }
                        />

                        <input
                          type="hidden"
                          name="review_action"
                          value="reject"
                        />

                        <button
                          type="submit"
                          className="reject-button"
                        >
                          ❌ رفض
                        </button>
                      </form>

                      <form
                        action={
                          deleteSingleAlert
                        }
                        className="delete-alert-form"
                        data-alert-label={
                          alert.symbol ||
                          "هذا التنبيه"
                        }
                      >
                        <input
                          type="hidden"
                          name="alert_id"
                          value={
                            alert.id
                          }
                        />

                        <button
                          type="submit"
                          className="delete-alert-button"
                        >
                          🗑️ حذف
                        </button>
                      </form>
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </div>

        {failedTelegramAlerts.length > 0 ? (
          <div
            className="alerts-card"
            style={{
              borderColor: "rgba(255,122,126,.55)",
            }}
          >
            <div className="alerts-card-head">
              <h2>
                ⚠️ رسائل لم تصل للتليجرام (
                {failedTelegramAlerts.length})
              </h2>
            </div>

            <div style={{ display: "grid", gap: 10 }}>
              {failedTelegramAlerts.map((failed) => (
                <div
                  key={failed.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap",
                    padding: "12px 14px",
                    borderRadius: 14,
                    border: "1px solid rgba(255,122,126,.35)",
                    background: "rgba(224,70,75,.06)",
                  }}
                >
                  <div style={{ display: "grid", gap: 4 }}>
                    <strong>
                      {failed.title || "تنبيه"}
                      {failed.symbol
                        ? ` — ${failed.symbol}`
                        : ""}
                    </strong>
                    <span style={{ fontSize: 13, opacity: 0.8 }}>
                      {new Intl.DateTimeFormat(
                        "ar-SA-u-ca-gregory-nu-latn",
                        {
                          timeZone: "Asia/Riyadh",
                          day: "numeric",
                          month: "long",
                          hour: "numeric",
                          minute: "2-digit",
                          hour12: true,
                        }
                      ).format(new Date(failed.created_at))}
                      {failed.telegram_error
                        ? ` • السبب: ${failed.telegram_error}`
                        : ""}
                    </span>
                  </div>

                  <form action={resendAlertTelegram}>
                    <input
                      type="hidden"
                      name="alert_id"
                      value={failed.id}
                    />
                    <button
                      type="submit"
                      className="primary-button"
                    >
                      🔁 إعادة الإرسال للتليجرام
                    </button>
                  </form>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="alerts-card">
          <div className="alerts-card-head">
            <h2>
              🕘 آخر التنبيهات — أحدث 15
              {newAlertsCount > 0 ? (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginInlineStart: 8,
                    padding: "4px 10px",
                    borderRadius: 999,
                    background: "#b3261e",
                    color: "#ffffff",
                    fontSize: 14,
                    fontWeight: 1000,
                    lineHeight: 1.2,
                  }}
                >
                  {newAlertsCount} جديد
                </span>
              ) : null}
            </h2>

            <div className="alerts-head-actions">
              <a
                href="/admin/manage-alerts/archive"
                className="alerts-archive-link"
              >
                📚 عرض أرشيف التنبيهات
              </a>

              <form
                id="clear-all-alerts-form"
                action={clearAllAlerts}
              >
                <button
                  id="clear-all-alerts-button"
                  type="submit"
                  className="clear-alerts-button"
                >
                  🗑️ تصفير جميع التنبيهات
                </button>
              </form>
            </div>
          </div>

          {recentAlerts.length === 0 ? (
            <div className="alerts-note">
              لا توجد تنبيهات منشورة أو
              مرفوضة حتى الآن.
            </div>
          ) : (
            <div className="history-list">
              {recentAlerts
                .map((alert) => {
                  const isNew =
                    isNewAdminAlert(
                      alert
                    );

                  return (
                  <div
                    key={alert.id}
                    className={`alert-item${
                      isNew
                        ? " is-new"
                        : ""
                    }`}
                  >
                    <div className="alert-item-top">
                      <div>
                        <span className="alert-symbol">
                          {
                            alertTypeIcons[
                              alert
                                .alert_type
                            ]
                          }{" "}
                          {alert.symbol ||
                            "تنبيه"}
                        </span>

                        {isNew ? (
                          <span className="alert-new-badge">
                            جديد
                          </span>
                        ) : null}

                        <div className="alert-message">
                          {
                            alert.message
                          }
                        </div>
                      </div>

                      <span
                        className="rule-status"
                        style={{
                          color:
                            alert.status ===
                            "published"
                              ? "#72e7a0"
                              : "#ff8a92",
                        }}
                      >
                        {alert.status ===
                        "published"
                          ? "منشور"
                          : "مرفوض"}
                      </span>
                    </div>

                    <div className="alert-meta">
                      {alert.source ===
                      "tradingview"
                        ? "المصدر: TradingView"
                        : "المصدر: يدوي"}{" "}
                      •{" "}
                      {new Intl.DateTimeFormat(
                        "ar-SA",
                        {
                          dateStyle:
                            "medium",
                          timeStyle:
                            "short",
                          timeZone:
                            "Asia/Riyadh",
                        }
                      ).format(
                        new Date(
                          alert.created_at
                        )
                      )}
                    </div>

                    <div className="review-actions">
                      <form
                        action={
                          deleteSingleAlert
                        }
                        className="delete-alert-form"
                        data-alert-label={
                          alert.symbol ||
                          "هذا التنبيه"
                        }
                      >
                        <input
                          type="hidden"
                          name="alert_id"
                          value={
                            alert.id
                          }
                        />

                        <button
                          type="submit"
                          className="delete-alert-button"
                        >
                          🗑️ حذف التنبيه
                        </button>
                      </form>
                    </div>
                  </div>
                  );
                })}
            </div>
          )}
        </div>

        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                function setupManualAlertForm() {
                  var form = document.getElementById("manual-alert-form");
                  var button = document.getElementById("manual-alert-submit");

                  if (!form || !button || form.dataset.loadingReady === "1") {
                    return;
                  }

                  form.dataset.loadingReady = "1";

                  form.addEventListener("submit", function () {
                    button.classList.add("is-sending");
                    button.textContent = "⏳ جاري الحفظ والإرسال...";
                    button.setAttribute("aria-busy", "true");

                    setTimeout(function () {
                      button.disabled = true;
                    }, 0);
                  });
                }

                setupManualAlertForm();

                document.addEventListener(
                  "DOMContentLoaded",
                  setupManualAlertForm
                );

                window.addEventListener("pageshow", function () {
                  var button = document.getElementById("manual-alert-submit");

                  if (button) {
                    button.disabled = false;
                    button.classList.remove("is-sending");
                    button.removeAttribute("aria-busy");
                    button.textContent = "🔔 حفظ وإرسال التنبيه";
                  }
                });


                function setupDeleteAlertForms() {
                  var forms = document.querySelectorAll(".delete-alert-form");

                  forms.forEach(function (form) {
                    if (form.dataset.deleteReady === "1") {
                      return;
                    }

                    form.dataset.deleteReady = "1";

                    form.addEventListener("submit", function (event) {
                      var label =
                        form.getAttribute("data-alert-label") ||
                        "هذا التنبيه";

                      var ok = window.confirm(
                        "هل تريدين حذف " +
                        label +
                        "؟\\n\\nسيختفي من لوحة المدربة والمتدربين ومن سجل التنبيهات."
                      );

                      if (!ok) {
                        event.preventDefault();
                        return;
                      }

                      var button =
                        form.querySelector(".delete-alert-button");

                      if (button) {
                        button.disabled = true;
                        button.textContent = "⏳ جارٍ الحذف...";
                      }
                    });
                  });
                }

                function setupClearAllAlertsForm() {
                  var form =
                    document.getElementById("clear-all-alerts-form");
                  var button =
                    document.getElementById("clear-all-alerts-button");

                  if (
                    !form ||
                    !button ||
                    form.dataset.clearReady === "1"
                  ) {
                    return;
                  }

                  form.dataset.clearReady = "1";

                  form.addEventListener("submit", function (event) {
                    var ok = window.confirm(
                      "⚠️ تأكيد تصفير جميع التنبيهات\\n\\nسيتم حذف جميع التنبيهات نهائيًا من:\\n• لوحة المدربة\\n• صفحة المتدربين\\n• سجل وأرشيف التنبيهات\\n\\nلن يتم حذف الصفقات أو قواعد TradingView. هل تريدين المتابعة؟"
                    );

                    if (!ok) {
                      event.preventDefault();
                      return;
                    }

                    button.disabled = true;
                    button.textContent =
                      "⏳ جارٍ تصفير التنبيهات...";
                  });
                }

                setupDeleteAlertForms();
                setupClearAllAlertsForm();
              })();
            `,
          }}
        />
      </section>
    </AppShell>
  );
}
