"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AuthField, AuthFrame, PasswordToggle } from "@/components/auth-layout";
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const hasPendingRegistration = searchParams.get("registered") === "pending";
  const hasVerifiedEmail = searchParams.get("verified") === "1";
  const hasPasswordSet = searchParams.get("passwordSet") === "1";
  const authErrorParam = searchParams.get("authError");
  const accountState = searchParams.get("account");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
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
    {
      const supabase = createClient();
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) {
        setError(authError.message);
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
      if (process.env.NODE_ENV === "development") {
        const previewResponse = await fetch("/api/auth/dev-login", { method: "DELETE" });
        if (!previewResponse.ok) {
          await supabase.auth.signOut();
          setError("Could not leave local preview. Please try signing in again.");
          setIsSubmitting(false);
          return;
        }
      }
      if (appUser.must_set_password) { router.push("/set-password?first=1"); return; }
    }
    router.push("/");
  }

  return (
    <AuthFrame
      eyebrow="Welcome back"
      title="Sign in to your workspace"
      description="Use your approved Hope, Inc. account to continue."
      footer={<p className="text-center text-[11px] text-slate-500">New to Hope, Inc.? <Link href="/register" className="font-bold text-[#0f766e] hover:text-[#115e59]">Create an account</Link></p>}
    >
      <form onSubmit={submit} className="space-y-4" aria-busy={isSubmitting}>
        {hasPendingRegistration && isSupabaseConfigured && <div role="status" aria-live="polite" className="rounded-[11px] border border-emerald-100 bg-emerald-50 px-3.5 py-3 text-[11px] leading-5 text-emerald-800">Your access request was received. Check your email if verification is required, and wait for an administrator to approve your account before signing in.</div>}
        {hasVerifiedEmail && isSupabaseConfigured && <div role="status" aria-live="polite" className="rounded-[11px] border border-emerald-100 bg-emerald-50 px-3.5 py-3 text-[11px] leading-5 text-emerald-800">Your email is verified. Once a Superadmin approves your account, you can sign in below.</div>}
        {hasPasswordSet && isSupabaseConfigured && <div role="status" aria-live="polite" className="rounded-[11px] border border-emerald-100 bg-emerald-50 px-3.5 py-3 text-[11px] leading-5 text-emerald-800">Your password has been saved.</div>}
        {authErrorParam === "invalid_link" && <div role="alert" className="rounded-[11px] border border-rose-100 bg-rose-50 px-3.5 py-3 text-[11px] leading-5 text-rose-800">That verification or recovery link is invalid or has expired. Request a new link or try signing in.</div>}
        {!isSupabaseConfigured && <div role="status" aria-live="polite" className="rounded-[11px] border border-amber-100 bg-amber-50 px-3.5 py-3 text-[11px] leading-5 text-amber-900">Supabase is not configured. Sign-in is unavailable.</div>}
        {error && <div role="alert" className="flex items-start gap-2.5 rounded-[11px] border border-rose-100 bg-rose-50 px-3.5 py-3 text-[10px] leading-5 text-rose-800"><span aria-hidden="true" className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-100 font-bold">!</span>{error}</div>}
        <AuthField name="email" label="Work email" type="email" autoComplete="email" placeholder="you@company.com"/>
        {accountState && <div role="status" className="rounded-[11px] border border-amber-100 bg-amber-50 px-3.5 py-3 text-[11px] leading-5 text-amber-900">{accountState === "pending" ? "Your account is awaiting Superadmin approval." : accountState === "blocked" ? "This account has been blocked. Contact your administrator." : "We could not verify this account. Contact your administrator."}</div>}
        <AuthField name="password" label="Password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" minLength={6} trailing={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((visible) => !visible)}/>}/>
        <div className="-mt-1 flex justify-end"><Link href="/forgot-password" className="text-[10px] font-semibold text-[#0f766e] transition hover:text-[#115e59]">Forgot password?</Link></div>
        <button type="submit" disabled={isSubmitting} className="group flex h-12 w-full items-center justify-center gap-2 rounded-[11px] bg-[#2563eb] text-[12px] font-bold text-white shadow-[0_8px_18px_rgba(37,99,235,.2)] transition hover:bg-[#1d4ed8] hover:shadow-[0_10px_22px_rgba(37,99,235,.25)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-wait disabled:opacity-70">{isSubmitting ? "Signing in..." : "Sign in"}{!isSubmitting && <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>}</button>
        <p className="pt-1 text-center text-[9px] text-slate-400">Access is provided by your Hope, Inc. administrator.</p>
      </form>
    </AuthFrame>
  );
}
