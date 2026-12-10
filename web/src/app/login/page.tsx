"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AuthField, AuthFrame, PasswordToggle } from "@/components/auth-layout";
import { AuthDivider, GoogleAuthButton } from "@/components/google-auth-button";
import { createClient } from "@/lib/supabase/client";

const isSupabaseConfigured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthFrame variant="landing" eyebrow="Hope Technology Workspace" heroTitle={["Bring your business", "into focus."]} title="Sign in to your workspace" description="One secure workspace for the people, operations, and decisions that move your business forward."><p role="status" className="text-center text-[12px] text-slate-500">Loading sign-in form...</p></AuthFrame>}>
      <LoginForm/>
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState("");
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const hasPendingRegistration = searchParams.get("registered") === "pending";
  const hasVerifiedEmail = searchParams.get("verified") === "1";
  const hasPasswordSet = searchParams.get("passwordSet") === "1";
  const providerParam = searchParams.get("provider");
  const emailSentParam = searchParams.get("emailSent") === "1";
  const authErrorParam = searchParams.get("authError");
  const accountState = searchParams.get("account");

  async function resendConfirmation() {
    if (!unconfirmedEmail || !isSupabaseConfigured) return;
    setIsResending(true);
    setResendMessage("");
    const supabase = createClient();
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email: unconfirmedEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/login?verified=1")}`,
      },
    });
    if (resendError) {
      setError(resendError.message);
    } else {
      setError("");
      setResendMessage(`Confirmation email resent to ${unconfirmedEmail}. Check your inbox or Gmail Spam/Promotions folder.`);
    }
    setIsResending(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setResendMessage("");
    setUnconfirmedEmail(null);
    setIsSubmitting(true);

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    if (!email || password.length < 6) {
      setError("Enter a valid email and password of at least 6 characters.");
      setIsSubmitting(false);
      return;
    }

    if (!isSupabaseConfigured) {
      setError("Sign-in is unavailable until Supabase is configured.");
      setIsSubmitting(false);
      return;
    }

    const supabase = createClient();
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) {
      if (authError.code === "email_not_confirmed" || /email not confirmed/i.test(authError.message)) {
        setUnconfirmedEmail(email);
        setError("Your email address is not confirmed yet. Open the confirmation email sent to your inbox, or resend it below.");
      } else {
        setError(authError.message);
      }
      setIsSubmitting(false);
      return;
    }
    const { data: appUser, error: profileError } = await supabase
      .from("app_user")
      .select("blocked,status,must_set_password")
      .eq("id", data.user.id)
      .single();
    if (profileError) {
      await supabase.auth.signOut();
      setError("We couldn't verify your account status. Please try again or contact your administrator.");
      setIsSubmitting(false);
      return;
    }
    if (appUser.blocked || appUser.status !== "Active") {
      await supabase.auth.signOut();
      setError(appUser.blocked ? "This account has been blocked." : "This account is pending approval.");
      setIsSubmitting(false);
      return;
    }
    if (appUser.must_set_password) { router.push("/set-password?first=1"); return; }
    router.push("/");
  }

  const pendingBannerMessage = providerParam === "google"
    ? emailSentParam
      ? "Your Google account access request was received and a confirmation email was sent to your Google inbox. Wait for a Superadmin to approve your account before signing in."
      : "Your Google account access request was received. Wait for a Superadmin to approve your account before signing in."
    : "Your access request was received. Check your email inbox to confirm your email address, then wait for an administrator to approve your account before signing in.";

  const authErrorMessage = authErrorParam === "oauth_cancelled"
    ? "Google sign-in was cancelled. You can try again anytime."
    : authErrorParam === "oauth_failed"
      ? "Could not complete Google sign-in. Make sure Google Auth is enabled and try again."
      : authErrorParam === "invalid_link"
        ? "That verification or recovery link is invalid or has expired. Request a new link or try signing in."
        : null;

  return (
    <AuthFrame
      eyebrow="Welcome back"
      title="Sign in to your workspace"
      description="Use your approved Hope, Inc. account to continue."
      footer={<p className="text-center text-[12px] text-slate-400">New to Hope, Inc.? <Link href="/register" className="font-bold text-cyan-400 hover:text-cyan-300">Create an account</Link></p>}
    >
      <div className="space-y-4">
        {hasPendingRegistration && isSupabaseConfigured && <div role="status" aria-live="polite" className="rounded-[11px] border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-3 text-[11px] leading-5 text-emerald-200">{pendingBannerMessage}</div>}
        {hasVerifiedEmail && isSupabaseConfigured && <div role="status" aria-live="polite" className="rounded-[11px] border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-3 text-[11px] leading-5 text-emerald-200">Your email is verified. Once a Superadmin approves your account, you can sign in below.</div>}
        {hasPasswordSet && isSupabaseConfigured && <div role="status" aria-live="polite" className="rounded-[11px] border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-3 text-[11px] leading-5 text-emerald-200">Your password has been saved.</div>}
        {resendMessage && <div role="status" aria-live="polite" className="rounded-[11px] border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-3 text-[11px] leading-5 text-emerald-200">{resendMessage}</div>}
        {authErrorMessage && <div role="alert" className="rounded-[11px] border border-rose-400/30 bg-rose-500/10 px-3.5 py-3 text-[11px] leading-5 text-rose-200">{authErrorMessage}</div>}
        {accountState && <div role="status" className="rounded-[11px] border border-amber-400/30 bg-amber-500/10 px-3.5 py-3 text-[11px] leading-5 text-amber-200">{accountState === "pending" ? (providerParam === "google" ? "Your Google account is awaiting Superadmin approval." : "Your account is awaiting Superadmin approval.") : accountState === "blocked" ? "This account has been blocked. Contact your administrator." : "We could not verify this account. Contact your administrator."}</div>}
        {!isSupabaseConfigured && <div role="status" aria-live="polite" className="rounded-[11px] border border-amber-400/30 bg-amber-500/10 px-3.5 py-3 text-[11px] leading-5 text-amber-200">Supabase is not configured. Sign-in is unavailable.</div>}
        {error && (
          <div role="alert" className="space-y-2 rounded-[11px] border border-rose-400/30 bg-rose-500/10 px-3.5 py-3 text-[11px] leading-5 text-rose-200">
            <div className="flex items-start gap-2.5">
              <span aria-hidden="true" className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-500/25 font-bold text-rose-200">!</span>
              <span>{error}</span>
            </div>
            {unconfirmedEmail && (
              <button
                type="button"
                onClick={resendConfirmation}
                disabled={isResending}
                className="ml-6 inline-flex items-center rounded-[8px] border border-rose-400/35 bg-rose-500/15 px-3 py-1.5 text-[11px] font-bold text-rose-100 transition hover:bg-rose-500/25 disabled:opacity-60"
              >
                {isResending ? "Sending confirmation email..." : "Resend confirmation email"}
              </button>
            )}
          </div>
        )}

        <GoogleAuthButton mode="login" disabled={isSubmitting} onError={setError} />
        <AuthDivider label="or sign in with email" />

        <form
          onSubmit={submit}
          onKeyUp={(event) => setCapsLockOn(event.getModifierState("CapsLock"))}
          className="space-y-4"
          aria-busy={isSubmitting}
        >
          <AuthField name="email" label="Work email" type="email" autoComplete="email" placeholder="you@company.com"/>
          <AuthField name="password" label="Password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" minLength={6} trailing={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((visible) => !visible)}/>}/>
          <div className="-mt-1 flex items-center justify-between gap-2">
            {capsLockOn ? (
              <span role="status" className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-amber-300">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Caps Lock is on
              </span>
            ) : <span />}
            <Link href="/forgot-password" className="text-[11px] font-semibold text-cyan-400 transition hover:text-cyan-300">Forgot password?</Link>
          </div>
          <button type="submit" disabled={isSubmitting} className="group flex h-12 w-full items-center justify-center gap-2 rounded-[11px] bg-[#06b6d4] text-[13px] font-bold text-white transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-400/30 disabled:cursor-wait disabled:opacity-70">{isSubmitting ? "Signing in..." : "Sign in"}{!isSubmitting && <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>}</button>
          <p className="pt-1 text-center text-[10px] text-slate-500">Access is provided by your Hope, Inc. administrator.</p>
        </form>
      </div>
    </AuthFrame>
  );
}
