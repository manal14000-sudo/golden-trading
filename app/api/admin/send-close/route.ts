import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendClosedTradeTelegram } from "@/lib/trading/all-targets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// إرسال رسالة الإغلاق وبطاقة الربح لصفقة مغلقة. للإدارة فقط.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "admin") {
    return NextResponse.json({ ok: false, reason: "forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const tradeId = body?.trade_id;

  if (!tradeId) {
    return NextResponse.json({ ok: false, reason: "missing_trade" }, { status: 400 });
  }

  const result = await sendClosedTradeTelegram(tradeId);
  return NextResponse.json(result, { status: result.ok ? 200 : 422 });
}
