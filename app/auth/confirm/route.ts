
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);

  const tokenHash = requestUrl.searchParams.get("token_hash");
  const type = requestUrl.searchParams.get("type");
  const next = requestUrl.searchParams.get("next") || "/login";

  if (tokenHash && type) {
    const supabase = await createClient();

    const { error } = await supabase.auth.verifyOtp({
      type: type as
        | "signup"
        | "invite"
        | "magiclink"
        | "recovery"
        | "email_change",
      token_hash: tokenHash,
    });

    if (!error) {
      return NextResponse.redirect(
        new URL(next, requestUrl.origin)
      );
    }
  }

  return NextResponse.redirect(
    new URL(
      `/login?error=${encodeURIComponent(
        "تعذر تأكيد البريد الإلكتروني. يرجى المحاولة مرة أخرى."
      )}`,
      requestUrl.origin
    )
  );
}
