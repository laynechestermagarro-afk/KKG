import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>(["signup", "invite", "magiclink", "recovery", "email_change", "email"]);

function safeRedirectPath(nextParam: string | null, fallback: string) {
  if (!nextParam || !nextParam.startsWith("/") || nextParam.startsWith("//")) return fallback;
  return nextParam;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const rawNext = url.searchParams.get("next");

  const defaultNext = type === "recovery"
    ? "/set-password"
    : type === "invite"
      ? "/set-password?first=1"
      : "/login?verified=1";
  const nextPath = safeRedirectPath(rawNext, defaultNext);

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return NextResponse.redirect(new URL("/login?setup=missing", url.origin));
  }

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(nextPath, url.origin));
    }
    return NextResponse.redirect(new URL("/login?authError=invalid_link", url.origin));
  }

  if (tokenHash && type && ALLOWED_OTP_TYPES.has(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) {
      return NextResponse.redirect(new URL(nextPath, url.origin));
    }
    return NextResponse.redirect(new URL("/login?authError=invalid_link", url.origin));
  }

  return NextResponse.redirect(new URL("/login?authError=invalid_link", url.origin));
}
