"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getArabicCompanyNameBySymbol } from "@/lib/company-names";

/* =========================================================
   التحقق من صلاحية الإدارة
========================================================= */

// نوع الصفقة المتوقعة في المراقبة: أوبشن (افتراضي) أو أسهم
function watchAssetType(value: FormDataEntryValue | null) {
  return String(value || "") === "stock" ? "stock" : "option";
}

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
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    profile.role !== "admin"
  ) {
    throw new Error(
      "ليس لديك صلاحية إدارة قائمة المراقبة."
    );
  }

  return {
    supabase,
    user,
  };
}

/* =========================================================
   أدوات مساعدة
========================================================= */

function textOrNull(
  value: FormDataEntryValue | null
) {
  const text = String(value || "").trim();
  return text || null;
}

function integerOrZero(
  value: FormDataEntryValue | null
) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed)) {
    return 0;
  }

  return parsed;
}

function validateWatchStatus(
  value: string
) {
  const allowed = [
    "watching",
    "near_support",
    "near_resistance",
    "waiting_confirmation",
    "ready_entry",
    "paused",
  ];

  if (!allowed.includes(value)) {
    throw new Error(
      "حالة المراقبة غير صالحة."
    );
  }
}

function optionBiasValue(
  value: FormDataEntryValue | null
) {
  const bias = String(
    value || ""
  ).trim();

  if (!bias) {
    return null;
  }

  if (
    bias !== "call" &&
    bias !== "put"
  ) {
    throw new Error(
      "اختيار CALL / PUT غير صالح."
    );
  }

  return bias;
}

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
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

function optionBiasLabel(
  optionBias: string | null
) {
  if (optionBias === "call") {
    return "CALL";
  }

  if (optionBias === "put") {
    return "PUT";
  }

  return null;
}

/* =========================================================
   تكوين رسالة المراقبة
========================================================= */

function buildWatchlistMessage(params: {
  companyName: string | null;
  symbol: string;
  optionBias: string | null;
  importantLevel: string | null;
  note: string | null;
}) {
  const lines: string[] = [];

  if (params.companyName) {
    lines.push(
      `${params.companyName} (${params.symbol})`
    );
  } else {
    lines.push(params.symbol);
  }

  const bias =
    optionBiasLabel(
      params.optionBias
    );

  if (bias) {
    lines.push(
      `نوع المتابعة: ${bias}`
    );
  }

  if (params.importantLevel) {
    lines.push(
      `المستوى المهم: ${params.importantLevel}`
    );
  }

  if (params.note) {
    lines.push(
      params.note
    );
  }

  lines.push(
    "",
    "للمتابعة والتدريب الفني، وليست توصية استثمارية."
  );

  return lines.join("\n");
}

/* =========================================================
   إرسال Telegram
========================================================= */

async function sendWatchlistTelegram(params: {
  companyName: string | null;
  symbol: string;
  optionBias: string | null;
  importantLevel: string | null;
  note: string | null;
}) {
  const token =
    process.env.TELEGRAM_BOT_TOKEN;

  const chatId =
    process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.error(
      "WATCHLIST TELEGRAM ENV ERROR: Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID"
    );

    return false;
  }

  const lines: string[] = [
    "<b>👀 شركة جديدة تحت المراقبة</b>",
    "",
  ];

  if (params.companyName) {
    lines.push(
      `📊 <b>${escapeHtml(
        params.symbol
      )}</b> — ${escapeHtml(
        params.companyName
      )}`
    );
  } else {
    lines.push(
      `📊 الرمز: <b>${escapeHtml(
        params.symbol
      )}</b>`
    );
  }

  const bias =
    optionBiasLabel(
      params.optionBias
    );

  if (bias) {
    lines.push(
      `📈 نوع المتابعة: <b>${escapeHtml(
        bias
      )}</b>`
    );
  }

  if (params.importantLevel) {
    lines.push(
      `🎯 المستوى المهم: <b>${escapeHtml(
        params.importantLevel
      )}</b>`
    );
  }

  if (params.note) {
    lines.push(
      "",
      `📝 ${escapeHtml(
        params.note
      )}`
    );
  }

  lines.push(
    "",
    "📚 <i>للمتابعة والتدريب الفني، وليست توصية استثمارية.</i>",
    "",
    `🕒 ${riyadhDateTime()}`
  );

  try {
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

    const result =
      await response
        .json()
        .catch(() => null);

    if (
      !response.ok ||
      !result?.ok
    ) {
      console.error(
        "WATCHLIST TELEGRAM SEND ERROR:",
        result
      );

      return false;
    }

    return true;
  } catch (error) {
    console.error(
      "WATCHLIST TELEGRAM REQUEST ERROR:",
      error
    );

    return false;
  }
}

/* =========================================================
   نشر تنبيه المراقبة
   - داخل المنصة
   - Telegram
   - مرة واحدة فقط لكل عنصر مراقبة
========================================================= */

async function publishWatchlistAlert(params: {
  supabase: any;
  userId: string;
  itemId: string;
  companyName: string | null;
  symbol: string;
  optionBias: string | null;
  importantLevel: string | null;
  note: string | null;
}) {
  const source =
    `watchlist:${params.itemId}`;

  /*
    منع تكرار التنبيه لنفس عنصر المراقبة.
    حتى لو تم إخفاؤه ثم إظهاره مرة أخرى.
  */
  const {
    data: existingAlert,
    error: existingAlertError,
  } = await params.supabase
    .from("alerts")
    .select("id")
    .eq("source", source)
    .eq("alert_type", "watch")
    .maybeSingle();

  if (existingAlertError) {
    console.error(
      "WATCHLIST ALERT CHECK ERROR:",
      existingAlertError
    );

    return;
  }

  if (existingAlert) {
    return;
  }

  const message =
    buildWatchlistMessage({
      companyName:
        params.companyName,
      symbol:
        params.symbol,
      optionBias:
        params.optionBias,
      importantLevel:
        params.importantLevel,
      note:
        params.note,
    });

  const now =
    new Date().toISOString();

  const {
    error: alertInsertError,
  } = await params.supabase
    .from("alerts")
    .insert({
      symbol:
        params.symbol,

      alert_type:
        "watch",

      title:
        "شركة جديدة تحت المراقبة",

      message,

      price:
        null,

      source,

      status:
        "published",

      publish_to_platform:
        true,

      publish_to_telegram:
        true,

      created_by:
        params.userId,

      published_at:
        now,
    });

  if (alertInsertError) {
    console.error(
      "WATCHLIST ALERT INSERT ERROR:",
      alertInsertError
    );

    return;
  }

  /*
    لا نرمي Error عند فشل Telegram
    لأن الشركة والتنبيه تم حفظهما بالفعل.
    هذا يمنع تكرار إضافة الشركة بالخطأ.
  */
  await sendWatchlistTelegram({
    companyName:
      params.companyName,
    symbol:
      params.symbol,
    optionBias:
      params.optionBias,
    importantLevel:
      params.importantLevel,
    note:
      params.note,
  });

  revalidatePath(
    "/dashboard/alerts"
  );

  revalidatePath(
    "/dashboard"
  );

  revalidatePath(
    "/admin/manage-alerts"
  );
}

/* =========================================================
   إضافة شركة جديدة
========================================================= */

export async function createWatchlistItem(
  formData: FormData
) {
  const {
    supabase,
    user,
  } = await checkAdmin();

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
    getArabicCompanyNameBySymbol(
      symbol
    );

  const watchStatus = String(
    formData.get("watch_status") ||
      "watching"
  );

  const optionBias =
    optionBiasValue(
      formData.get("option_bias")
    );

  const importantLevel =
    textOrNull(
      formData.get(
        "important_level"
      )
    );

  const note =
    textOrNull(
      formData.get("note")
    );

  const isVisible =
    String(
      formData.get("is_visible") ||
        "true"
    ) === "true";

  const displayOrder =
    integerOrZero(
      formData.get(
        "display_order"
      )
    );

  validateWatchStatus(
    watchStatus
  );

  const {
    data: insertedItem,
    error,
  } = await supabase
    .from("watchlist_items")
    .insert({
      symbol,

      company_name:
        companyName,

      watch_status:
        watchStatus,

      option_bias:
        optionBias,

      important_level:
        importantLevel,

      asset_type: watchAssetType(
        formData.get("asset_type")
      ),

      note,

      is_visible:
        isVisible,

      display_order:
        displayOrder,

      created_by:
        user.id,
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(
      "تعذر إضافة الشركة للمراقبة: " +
        error.message
    );
  }

  /*
    إذا كانت ظاهرة للمتدربات
    نرسل التنبيه مباشرة.
  */
  if (
    isVisible &&
    insertedItem?.id
  ) {
    await publishWatchlistAlert({
      supabase,

      userId:
        user.id,

      itemId:
        String(
          insertedItem.id
        ),

      companyName,

      symbol,

      optionBias,

      importantLevel,

      note,
    });
  }

  revalidatePath(
    "/admin/manage-watchlist"
  );

  revalidatePath(
    "/admin/favorites"
  );

  revalidatePath(
    "/dashboard"
  );

  revalidatePath(
    "/dashboard/alerts"
  );
}

/* =========================================================
   تعديل بيانات الشركة
   لا يرسل تنبيه جديد
========================================================= */

export async function updateWatchlistItem(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const itemId = String(
    formData.get("item_id") || ""
  );

  if (!itemId) {
    throw new Error(
      "معرّف عنصر المراقبة غير موجود."
    );
  }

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
    getArabicCompanyNameBySymbol(
      symbol
    );

  const watchStatus = String(
    formData.get("watch_status") ||
      "watching"
  );

  const optionBias =
    optionBiasValue(
      formData.get("option_bias")
    );

  const importantLevel =
    textOrNull(
      formData.get(
        "important_level"
      )
    );

  const note =
    textOrNull(
      formData.get("note")
    );

  const isVisible =
    String(
      formData.get("is_visible") ||
        "true"
    ) === "true";

  const displayOrder =
    integerOrZero(
      formData.get(
        "display_order"
      )
    );

  validateWatchStatus(
    watchStatus
  );

  const {
    error,
  } = await supabase
    .from("watchlist_items")
    .update({
      symbol,

      company_name:
        companyName,

      watch_status:
        watchStatus,

      option_bias:
        optionBias,

      important_level:
        importantLevel,

      asset_type: watchAssetType(
        formData.get("asset_type")
      ),

      note,

      is_visible:
        isVisible,

      display_order:
        displayOrder,
    })
    .eq("id", itemId);

  if (error) {
    throw new Error(
      "تعذر تعديل عنصر المراقبة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-watchlist"
  );

  revalidatePath(
    "/admin/favorites"
  );

  revalidatePath(
    "/dashboard"
  );
}

/* =========================================================
   تغيير حالة المراقبة
   لا يرسل تنبيه جديد
========================================================= */

export async function updateWatchlistStatus(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const itemId = String(
    formData.get("item_id") || ""
  );

  const watchStatus = String(
    formData.get("watch_status") || ""
  );

  if (!itemId) {
    throw new Error(
      "معرّف عنصر المراقبة غير موجود."
    );
  }

  validateWatchStatus(
    watchStatus
  );

  const {
    error,
  } = await supabase
    .from("watchlist_items")
    .update({
      watch_status:
        watchStatus,
    })
    .eq("id", itemId);

  if (error) {
    throw new Error(
      "تعذر تحديث حالة المراقبة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-watchlist"
  );

  revalidatePath(
    "/admin/favorites"
  );

  revalidatePath(
    "/dashboard"
  );
}

/* =========================================================
   إظهار / إخفاء الشركة

   إذا كانت مخفية ثم تم إظهارها لأول مرة:
   يرسل التنبيه إلى المنصة وTelegram.
========================================================= */

export async function updateWatchlistVisibility(
  formData: FormData
) {
  const {
    supabase,
    user,
  } = await checkAdmin();

  const itemId = String(
    formData.get("item_id") || ""
  );

  const isVisible =
    String(
      formData.get("is_visible") ||
        "false"
    ) === "true";

  if (!itemId) {
    throw new Error(
      "معرّف عنصر المراقبة غير موجود."
    );
  }

  /*
    نقرأ بيانات الشركة قبل التحديث
    حتى نستطيع تكوين التنبيه.
  */
  const {
    data: item,
    error: itemReadError,
  } = await supabase
    .from("watchlist_items")
    .select(`
      id,
      symbol,
      company_name,
      option_bias,
      important_level,
      note,
      is_visible
    `)
    .eq("id", itemId)
    .maybeSingle();

  if (itemReadError) {
    throw new Error(
      "تعذر قراءة بيانات الشركة: " +
        itemReadError.message
    );
  }

  if (!item) {
    throw new Error(
      "عنصر المراقبة غير موجود."
    );
  }

  const wasVisible =
    Boolean(item.is_visible);

  const {
    error,
  } = await supabase
    .from("watchlist_items")
    .update({
      is_visible:
        isVisible,
    })
    .eq("id", itemId);

  if (error) {
    throw new Error(
      "تعذر تحديث ظهور عنصر المراقبة: " +
        error.message
    );
  }

  /*
    فقط عند الانتقال:
    مخفي → ظاهر

    ومع ذلك publishWatchlistAlert
    يتأكد أيضًا من عدم وجود تنبيه سابق.
  */
  if (
    !wasVisible &&
    isVisible
  ) {
    await publishWatchlistAlert({
      supabase,

      userId:
        user.id,

      itemId,

      companyName:
        item.company_name,

      symbol:
        String(
          item.symbol || ""
        )
          .trim()
          .toUpperCase(),

      optionBias:
        item.option_bias,

      importantLevel:
        item.important_level,

      note:
        item.note,
    });
  }

  revalidatePath(
    "/admin/manage-watchlist"
  );

  revalidatePath(
    "/admin/favorites"
  );

  revalidatePath(
    "/dashboard"
  );

  revalidatePath(
    "/dashboard/alerts"
  );
}

/* =========================================================
   حذف عنصر المراقبة
========================================================= */

export async function deleteWatchlistItem(
  formData: FormData
) {
  const {
    supabase,
  } = await checkAdmin();

  const itemId = String(
    formData.get("item_id") || ""
  );

  if (!itemId) {
    throw new Error(
      "معرّف عنصر المراقبة غير موجود."
    );
  }

  const {
    error,
  } = await supabase
    .from("watchlist_items")
    .delete()
    .eq("id", itemId);

  if (error) {
    throw new Error(
      "تعذر حذف عنصر المراقبة: " +
        error.message
    );
  }

  revalidatePath(
    "/admin/manage-watchlist"
  );

  revalidatePath(
    "/admin/favorites"
  );

  revalidatePath(
    "/dashboard"
  );
}
