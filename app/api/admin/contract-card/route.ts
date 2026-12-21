import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { parseContractCardData } from "@/lib/ui/contract-card";
import { renderContractCardPng, withCurrentClock } from "@/lib/trading/contract-card-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// معاينة بطاقة صورة العقد في نموذج الصفقة الجديدة. للإدارة فقط، ولا يحفظ شيئاً.
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "admin") {
    return NextResponse.json({ ok: false }, { status: 403 });
  }

  const raw = new URL(request.url).searchParams.get("d") || "";
  const data = parseContractCardData(raw.slice(0, 2000));

  if (!data) {
    return NextResponse.json({ ok: false, reason: "bad_data" }, { status: 400 });
  }

  const png = renderContractCardPng(withCurrentClock(data));

  if (!png) {
    return NextResponse.json({ ok: false, reason: "render_failed" }, { status: 500 });
  }

  return new NextResponse(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, no-store",
    },
  });
}
