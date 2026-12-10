"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { EmailOtpType } from "@supabase/supabase-js";
import { AuthField, AuthFrame, PasswordToggle } from "@/components/auth-layout";
import { createClient } from "@/lib/supabase/client";

const isSupabaseConfigured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
const ALLOWED_OTP_TYPES = new Set<EmailOtpType>(["recovery", "invite", "signup", "magiclink", "email_change", "email"]);

export default function SetPasswordPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sessionState, setSessionState] = useState<"checking" | "ready" | "invalid">(isSupabaseConfigured ? "checking" : "invalid");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState("");

  const hasLength = passwordDraft.length >= 8;
  const hasMixedCase = /[a-z]/.test(passwordDraft) && /[A-Z]/.test(passwordDraft);
  const hasNumberOrSymbol = /[\d\W_]/.test(passwordDraft);
  const strengthScore = [hasLength, hasMixedCase, hasNumberOrSymbol].filter(Boolean).length;
  const strengthLabel = passwordDraft.length === 0 ? "" : strengthScore <= 1 ? "Weak" : strengthScore === 2 ? "Fair" : "Strong";

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;

    async function verifyRecoveryOrSession() {
      const supabase = createClient();
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const urlError = searchParams.get("error_description") || hashParams.get("error_description") || searchParams.get("error") || hashParams.get("error");

      if (urlError) {
        if (active) {
          setError("This password setup or recovery link is invalid or has expired.");
          setSessionState("invalid");
        }
        return;
      }

      const tokenHash = searchParams.get("token_hash");
      const otpType = searchParams.get("type") as EmailOtpType | null;
      const code = searchParams.get("code");
      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");

      let { data: { user } } = await supabase.auth.getUser();

      if (!user && tokenHash && otpType && ALLOWED_OTP_TYPES.has(otpType)) {
        const { error: otpError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: otpType });
        if (!otpError) {
          ({ data: { user } } = await supabase.auth.getUser());
        }
      } else if (!user && code) {
        const { error: codeError } = await supabase.auth.exchangeCodeForSession(code);
        if (!codeError) {
          ({ data: { user } } = await supabase.auth.getUser());
        }
      } else if (!user && accessToken && refreshToken) {
        const { error: sessionError } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
        if (!sessionError) {
          ({ data: { user } } = await supabase.auth.getUser());
        }
      }

      if (code || tokenHash || window.location.hash) {
        const nextUrl = searchParams.get("first") === "1" ? "/set-password?first=1" : "/set-password";
        window.history.replaceState(null, "", nextUrl);
      }

      if (!active) return;
      if (!user) {
        setError("Your password setup or recovery link is missing, invalid, or has expired. Request a new recovery link to continue.");
        setSessionState("invalid");
        return;
      }
      setSessionState("ready");
    }

    void verifyRecoveryOrSession();
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Those passwords don't match. Please check both fields.");
      return;
    }

    if (!isSupabaseConfigured) {
      setError("Password setup is unavailable until Supabase is configured.");
      return;
    }
    if (sessionState !== "ready") {
      setError("A valid recovery or invitation session is required before updating your password.");
      return;
    }

    setIsSubmitting(true);
    const supabase = createClient();
    const { error: authError } = await supabase.auth.updateUser({ password });
    if (authError) {
      setError(authError.message);
      setIsSubmitting(false);
      return;
    }
    const response = await fetch("/api/auth/complete-setup", { method: "POST" });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      setError(result.error ?? "Could not finish password setup.");
      setIsSubmitting(false);
      return;
    }
    const result = await response.json().catch(() => ({ canEnterWorkspace: true }));
    if (result.canEnterWorkspace === false) {
      await supabase.auth.signOut();
      router.push(`/login?account=${result.blocked ? "blocked" : "pending"}&passwordSet=1`);
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <AuthFrame
      eyebrow="Secure your account"
      title="Choose a new password"
      description={isSupabaseConfigured ? "Create a strong password to restore access to your Hope, Inc. workspace." : "This preview cannot change an account password. Connect Supabase to enable secure password recovery."}
      footer={<p className="text-center text-[12px] text-slate-400">Need a new link? <Link href="/forgot-password" className="font-bold text-cyan-400 hover:text-cyan-300">Request password reset</Link> <span className="mx-1.5 text-slate-600">·</span> <Link href="/login" className="font-bold text-cyan-400 hover:text-cyan-300">Sign in</Link></p>}
    >
      {sessionState === "checking" ? (
        <p role="status" className="text-center text-[12px] text-slate-400">Verifying your recovery session...</p>
      ) : (
        <form
          onSubmit={submit}
          onInput={(event) => {
            const target = event.target as HTMLInputElement | null;
            if (target?.name === "password") setPasswordDraft(target.value);
          }}
          className="space-y-4"
          aria-busy={isSubmitting}
        >
          {error && <div role="alert" className="flex items-start gap-2.5 rounded-[11px] border border-rose-400/30 bg-rose-500/10 px-3.5 py-3 text-[11px] leading-5 text-rose-200"><span aria-hidden="true" className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-500/25 font-bold">!</span>{error}</div>}
          <AuthField name="password" label="New password" type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="At least 8 characters" minLength={8} hint="Use at least 8 characters." trailing={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((visible) => !visible)}/>}/>
          {passwordDraft.length > 0 && (
            <div className="space-y-2 rounded-[10px] border border-white/10 bg-white/[0.03] px-3.5 py-2.5" aria-live="polite">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono uppercase tracking-wider text-slate-400">Password strength</span>
                <span className={`font-bold ${strengthScore === 3 ? "text-emerald-300" : strengthScore === 2 ? "text-cyan-300" : "text-amber-300"}`}>{strengthLabel}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[1, 2, 3].map((segment) => (
                  <span key={segment} className={`h-1.5 rounded-full transition ${strengthScore >= segment ? (strengthScore === 3 ? "bg-emerald-400" : strengthScore === 2 ? "bg-cyan-400" : "bg-amber-400") : "bg-white/10"}`} />
                ))}
              </div>
              <p className="text-[10px] text-slate-400">
                {hasLength ? "✓" : "○"} 8+ chars · {hasMixedCase ? "✓" : "○"} Upper &amp; lower · {hasNumberOrSymbol ? "✓" : "○"} Number or symbol
              </p>
            </div>
          )}
          <AuthField name="confirm" label="Confirm new password" type={showConfirmation ? "text" : "password"} autoComplete="new-password" placeholder="Re-enter your new password" minLength={8} trailing={<PasswordToggle visible={showConfirmation} onToggle={() => setShowConfirmation((visible) => !visible)}/>}/>
          <button type="submit" disabled={isSubmitting || sessionState !== "ready"} className="group flex h-12 w-full items-center justify-center gap-2 rounded-[11px] bg-[#06b6d4] text-[13px] font-bold text-white transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-400/30 disabled:cursor-not-allowed disabled:opacity-60">{isSubmitting ? "Updating password..." : "Update password"}{!isSubmitting && <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>}</button>
        </form>
      )}
    </AuthFrame>
  );
}
