import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { sendGoogleSignupConfirmationEmail } from "@/lib/auth/confirmation-email";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>(["signup", "invite", "magiclink", "recovery", "email_change", "email"]);

function safeRedirectPath(nextParam: string | null, fallback: string) {
  if (!nextParam || !nextParam.startsWith("/") || nextParam.startsWith("//")) return fallback;
  return nextParam;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const oauthError = url.searchParams.get("error");
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const provider = url.searchParams.get("provider");
  const rawNext = url.searchParams.get("next");

  if (oauthError) {
    const reason = oauthError === "access_denied" ? "oauth_cancelled" : "oauth_failed";
    return NextResponse.redirect(new URL(`/login?authError=${reason}`, url.origin));
  }

  const defaultNext = type === "recovery"
    ? "/set-password"
    : type === "invite"
      ? "/set-password?first=1"
      : provider === "google"
        ? "/"
        : "/login?verified=1";
  const nextPath = safeRedirectPath(rawNext, defaultNext);

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return NextResponse.redirect(new URL("/login?setup=missing", url.origin));
  }

  const supabase = await createClient();
  let authenticated = false;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      authenticated = true;
    } else {
      const errorCode = provider === "google" ? "oauth_failed" : "invalid_link";
      return NextResponse.redirect(new URL(`/login?authError=${errorCode}`, url.origin));
    }
  } else if (tokenHash && type && ALLOWED_OTP_TYPES.has(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) {
      authenticated = true;
    } else {
      return NextResponse.redirect(new URL("/login?authError=invalid_link", url.origin));
    }
  }

  if (!authenticated) {
    return NextResponse.redirect(new URL("/login?authError=invalid_link", url.origin));
  }

  if (nextPath.startsWith("/set-password")) {
    return NextResponse.redirect(new URL(nextPath, url.origin));
  }

  if (nextPath.startsWith("/login") || type === "signup") {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL(nextPath, url.origin));
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login?authError=oauth_failed", url.origin));
  }

  const { data: profile, error: profileError } = await supabase
    .from("app_user")
    .select("id,email,full_name,status,blocked,must_set_password,status_stamp")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?account=unavailable", url.origin));
  }

  if (profile.blocked) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?account=blocked", url.origin));
  }

  const isGoogleAuth = provider === "google" || user.app_metadata?.provider === "google";

  if (profile.status !== "Active") {
    if (isGoogleAuth && profile.status === "Pending") {
      if (!profile.status_stamp) {
        const recipient = profile.email || user.email || "";
        const emailResult = await sendGoogleSignupConfirmationEmail({
          to: recipient,
          fullName: profile.full_name,
          loginUrl: `${url.origin}/login`,
        });

        if (emailResult.sent && process.env.SUPABASE_SERVICE_ROLE_KEY) {
          try {
            const admin = createAdminClient();
            await admin
              .from("app_user")
              .update({ status_stamp: "GOOGLE_CONFIRMATION_SENT" })
              .eq("id", user.id)
              .is("status_stamp", null);
          } catch {
            // Keep sign-up flow resilient even if status stamp cannot be updated.
          }
        }

        await supabase.auth.signOut();
        const params = new URLSearchParams({ registered: "pending", provider: "google" });
        if (emailResult.sent) params.set("emailSent", "1");
        return NextResponse.redirect(new URL(`/login?${params.toString()}`, url.origin));
      }

      await supabase.auth.signOut();
      return NextResponse.redirect(new URL("/login?account=pending&provider=google", url.origin));
    }

    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?account=pending", url.origin));
  }

  if (profile.must_set_password) {
    return NextResponse.redirect(new URL("/set-password?first=1", url.origin));
  }

  return NextResponse.redirect(new URL(nextPath, url.origin));
}
