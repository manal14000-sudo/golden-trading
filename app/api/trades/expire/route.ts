import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import {
  EXPIRY_CLOSE_REASON,
  expiryCloseNote,
  isContractExpired,
  newYorkDateKey,
} from "@/lib/trading/expiry";

/*
 * إغلاق صفقات الأوبشن المنتهية تلقائيًا.
 *
 * - تشغّله مهمة Vercel المجدولة مرة يوميًا بعد إغلاق السوق الأمريكي.
 * - ?preview=1 يعرض الصفقات التي ستُغلق دون أي تغيير (للإدارة فقط).
 * - لا يرسل تليجرام ولا إشعارات، ولا يسجل سعر خروج أو أرباحًا.
 * - يمكن إيقافه فورًا بمتغير البيئة AUTO_EXPIRE_TRADES=off في Vercel.
 */

export const dynamic = "force-dynamic";

type TradeRow = {
  id: string;
  symbol: string | null;
  option_type: string | null;
  strike_price: number | null;
  expiration_date: string | null;
  status: string | null;
  created_by: string | null;
};

function isCronRequest(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");

  if (cronSecret) {
    return authorization === `Bearer ${cronSecret}`;
  }

  return (
    request.headers.get("user-agent") || ""
  ).toLowerCase().includes("vercel-cron");
}

async function isAdminSession() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return false;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    return profile?.role === "admin";
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  const preview =
    request.nextUrl.searchParams.get("preview") === "1";

  const cron = isCronRequest(request);

  if (!cron && !(preview && (await isAdminSession()))) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401 }
    );
  }

  if (
    !preview &&
    String(process.env.AUTO_EXPIRE_TRADES || "").toLowerCase() === "off"
  ) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "AUTO_EXPIRE_TRADES is off.",
    });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { ok: false, error: "Database is not configured." },
      { status: 500 }
    );
  }

  const db = createAdminClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const now = new Date();
  const todayNy = newYorkDateKey(now);

  const { data, error } = await db
    .from("trades")
    .select(
      "id, symbol, option_type, strike_price, expiration_date, status, created_by"
    )
    .eq("asset_type", "option")
    .is("deleted_at", null)
    .not("status", "in", "(closed,stopped)")
    .not("expiration_date", "is", null)
    .lte("expiration_date", todayNy)
    .order("expiration_date", { ascending: true })
    .limit(500);

  if (error) {
    console.error("TRADE EXPIRY READ ERROR:", error);

    return NextResponse.json(
      { ok: false, error: "Could not read trades." },
      { status: 500 }
    );
  }

  const expired = ((data || []) as TradeRow[]).filter((trade) =>
    isContractExpired(trade.expiration_date, now)
  );

  const list = expired.map((trade) => ({
    id: trade.id,
    symbol: trade.symbol,
    option_type: trade.option_type,
    strike_price: trade.strike_price,
    expiration_date: trade.expiration_date,
    status: trade.status,
  }));

  if (preview) {
    return NextResponse.json({
      ok: true,
      preview: true,
      checked_at_new_york: todayNy,
      will_close: list.length,
      trades: list,
    });
  }

  const closed: string[] = [];
  const failed: { id: string; error: string }[] = [];
  const nowIso = now.toISOString();

  for (const trade of expired) {
    const { data: updated, error: updateError } = await db
      .from("trades")
      .update({
        status: "closed",
        close_reason: EXPIRY_CLOSE_REASON,
        closed_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", trade.id)
      .not("status", "in", "(closed,stopped)")
      .select("id");

    if (updateError) {
      failed.push({ id: trade.id, error: updateError.message });
      continue;
    }

    if (!updated || updated.length === 0) {
      continue; // أُغلقت يدويًا في نفس اللحظة
    }

    closed.push(trade.id);

    if (trade.created_by) {
      const { error: noteError } = await db.from("trade_notes").insert({
        trade_id: trade.id,
        note: expiryCloseNote(String(trade.expiration_date).slice(0, 10)),
        created_by: trade.created_by,
        created_at: nowIso,
      });

      if (noteError) {
        console.error("TRADE EXPIRY NOTE ERROR:", trade.id, noteError);
      }
    }
  }

  if (closed.length > 0) {
    for (const path of [
      "/admin",
      "/admin/manage-trades",
      "/admin/trading",
      "/admin/archive",
      "/dashboard",
      "/dashboard/trading",
      "/dashboard/archive",
    ]) {
      revalidatePath(path);
    }
  }

  console.log("TRADE EXPIRY RESULT", {
    checked: expired.length,
    closed: closed.length,
    failed: failed.length,
  });

  return NextResponse.json({
    ok: failed.length === 0,
    closed: closed.length,
    failed,
  });
}
