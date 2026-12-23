import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// نشر رسالة جاهزة (نص + صورة اختيارية) في قناة التليجرام، كرد على رسالة صفقة إن وُجدت.
// للإدارة فقط. لا يغيّر شيئًا في الصفقة ولا ينشئ تنبيهًا في المنصة.
export async function POST(request: Request) {
  try {
    return await handle(request);
  } catch (error) {
    return NextResponse.json(
      { ok: false, reason: "server_error", description: String((error as Error)?.message || error) },
      { status: 500 }
    );
  }
}

async function handle(request: Request) {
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

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return NextResponse.json({ ok: false, reason: "telegram_env_missing" }, { status: 500 });
  }

  const form = await request.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ ok: false, reason: "bad_request" }, { status: 400 });
  }

  const text = String(form.get("text") || "").trim();
  const photo = form.get("photo");
  const tradeId = String(form.get("reply_to_trade_id") || "").trim();

  if (!text) {
    return NextResponse.json({ ok: false, reason: "missing_text" }, { status: 400 });
  }

  let replyTo = 0;
  if (tradeId) {
    const { data: trade } = await supabase
      .from("trades")
      .select("telegram_message_id")
      .eq("id", tradeId)
      .maybeSingle();
    replyTo = Number(trade?.telegram_message_id || 0) || 0;
  }

  const hasPhoto = photo instanceof File && photo.size > 0;
  if (hasPhoto && text.length > 1024) {
    return NextResponse.json({ ok: false, reason: "caption_too_long" }, { status: 400 });
  }

  const body = new FormData();
  body.append("chat_id", chatId);
  if (replyTo) {
    body.append(
      "reply_parameters",
      JSON.stringify({ message_id: replyTo, allow_sending_without_reply: true })
    );
  }

  let method = "sendMessage";
  if (hasPhoto) {
    method = "sendPhoto";
    const file = photo as File;
    const bytes = new Blob([await file.arrayBuffer()], { type: file.type || "image/png" });
    body.append("photo", bytes, file.name || "chart.png");
    body.append("caption", text);
  } else {
    body.append("text", text);
  }

  let response: Response;
  try {
    response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      body,
      cache: "no-store",
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, reason: "telegram_fetch_failed", description: String((error as Error)?.message || error) },
      { status: 502 }
    );
  }
  const result = await response.json().catch(() => null);

  if (!response.ok || !result?.ok) {
    return NextResponse.json(
      { ok: false, reason: "telegram_error", description: result?.description || null },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, message_id: result.result?.message_id ?? null, replied: Boolean(replyTo) });
}
