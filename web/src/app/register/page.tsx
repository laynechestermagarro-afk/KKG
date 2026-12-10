"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthField, AuthFrame, PasswordToggle } from "@/components/auth-layout";
import { AuthDivider, GoogleAuthButton } from "@/components/google-auth-button";
import { createClient } from "@/lib/supabase/client";

const isSupabaseConfigured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

export default function RegisterPage() {
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setResendMessage("");

    const form = new FormData(event.currentTarget);
    const fullName = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    if (fullName.length < 2) { setError("Enter your full name."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError("Enter a valid email address."); return; }
    if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
    if (password !== confirm) {
      setError("Those passwords don't match. Please check both fields.");
      return;
    }

    setIsSubmitting(true);
    if (!isSupabaseConfigured) { setError("Registration is unavailable until Supabase is configured."); setIsSubmitting(false); return; }

    const supabase = createClient();
    const { data, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/login?verified=1")}`,
      },
    });
    if (authError) {
      setError(authError.message);
      setIsSubmitting(false);
      return;
    }
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      setError("An account with that email address already exists.");
      setIsSubmitting(false);
      return;
    }
    if (data.session) {
      await supabase.auth.signOut();
    }
    setRegisteredEmail(email);
    setIsSubmitting(false);
  }

  async function resendConfirmationEmail() {
    if (!registeredEmail || !isSupabaseConfigured) return;
    setError("");
    setResendMessage("");
    setIsResending(true);

    const supabase = createClient();
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email: registeredEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/login?verified=1")}`,
      },
    });
    if (resendError) {
      setError(resendError.message);
    } else {
      setResendMessage(`A new confirmation email was sent to ${registeredEmail}. Check your inbox or Gmail Spam/Promotions folder.`);
    }
    setIsResending(false);
  }

  return (
    <AuthFrame
      eyebrow={registeredEmail ? "Confirm your email" : "Request workspace access"}
      title={registeredEmail ? "Check your inbox" : "Create your account"}
      description={registeredEmail ? "Confirm your email address so your Hope, Inc. access request can be reviewed." : "Set up your profile to request access to the Hope, Inc. workspace."}
      footer={<p className="text-center text-[12px] text-slate-400">Already have an account? <Link href="/login" className="font-bold text-cyan-400 hover:text-cyan-300">Sign in</Link></p>}
    >
      {registeredEmail ? (
        <div className="space-y-4" role="status" aria-live="polite">
          {error && <div role="alert" className="flex items-start gap-2.5 rounded-[11px] border border-rose-400/30 bg-rose-500/10 px-3.5 py-3 text-[11px] leading-5 text-rose-200"><span aria-hidden="true" className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-500/25 font-bold">!</span>{error}</div>}
          {resendMessage && <div className="rounded-[11px] border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-3 text-[11px] leading-5 text-cyan-200">{resendMessage}</div>}
          <div className="flex items-start gap-3 rounded-[12px] border border-emerald-400/25 bg-emerald-500/10 p-4">
            <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-sm font-bold text-emerald-300">✓</span>
            <div className="space-y-1.5">
              <p className="text-[12px] font-bold text-emerald-200">Confirmation email sent</p>
              <p className="text-[11px] leading-5 text-emerald-100/85">
                We sent a confirmation link to <strong className="text-white">{registeredEmail}</strong>. Open your email (including Gmail Spam or Promotions) and click the link to verify your address.
              </p>
              <p className="text-[11px] leading-5 text-emerald-100/70">
                After verifying your email, a Superadmin must approve your account before workspace sign-in is enabled.
              </p>
            </div>
          </div>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={resendConfirmationEmail}
              disabled={isResending}
              className="flex h-11 w-full items-center justify-center rounded-[11px] border border-white/15 bg-white/[0.06] text-[12px] font-bold text-slate-100 transition hover:border-cyan-400/40 hover:bg-white/[0.11] disabled:cursor-wait disabled:opacity-65"
            >
              {isResending ? "Sending confirmation email..." : "Resend confirmation email"}
            </button>
            <Link
              href="/login?registered=pending"
              className="flex h-11 w-full items-center justify-center rounded-[11px] bg-gradient-to-r from-cyan-500 to-indigo-600 text-[12px] font-bold text-white shadow-[0_8px_22px_rgba(6,182,212,0.28)] transition hover:from-cyan-400 hover:to-indigo-500"
            >
              Continue to sign in →
            </Link>
            <button
              type="button"
              onClick={() => { setRegisteredEmail(null); setError(""); setResendMessage(""); }}
              className="w-full py-1 text-center text-[11px] font-semibold text-slate-400 transition hover:text-slate-200"
            >
              Use a different email
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {error && <div role="alert" className="flex items-start gap-2.5 rounded-[11px] border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-[11px] leading-5 text-rose-200"><span aria-hidden="true" className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-500/25 font-bold">!</span>{error}</div>}
          <GoogleAuthButton mode="register" disabled={isSubmitting} onError={setError} />
          <AuthDivider label="or register with email" />
          <form onSubmit={submit} className="space-y-3" aria-busy={isSubmitting}>
            <AuthField name="name" label="Full name" type="text" autoComplete="name" placeholder="Your first and last name"/>
            <AuthField name="email" label="Work email" type="email" autoComplete="email" placeholder="you@company.com"/>
            <div className="grid gap-3 sm:grid-cols-2">
              <AuthField name="password" label="Create password" type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="8+ characters" minLength={8} trailing={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((visible) => !visible)}/>}/>
              <AuthField name="confirm" label="Confirm password" type={showConfirmation ? "text" : "password"} autoComplete="new-password" placeholder="Re-enter password" minLength={8} trailing={<PasswordToggle visible={showConfirmation} onToggle={() => setShowConfirmation((visible) => !visible)}/>}/>
            </div>
            <p className="-mt-1 text-[11px] text-slate-500">Use at least 8 characters for a strong account password.</p>
            <div className="flex items-start gap-2.5 rounded-[10px] border border-cyan-400/20 bg-cyan-500/10 px-3.5 py-2.5"><span aria-hidden="true" className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-cyan-400/20 text-[10px] font-bold text-cyan-300">i</span><p className="text-[11px] leading-4 text-cyan-100/85">New registrations require email confirmation and administrator approval before access is enabled.</p></div>
            <button type="submit" disabled={isSubmitting} className="group flex h-12 w-full items-center justify-center gap-2 rounded-[11px] bg-[#06b6d4] text-[13px] font-bold text-white transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-400/30 disabled:cursor-wait disabled:opacity-70">{isSubmitting ? "Creating account..." : "Create account"}{!isSubmitting && <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>}</button>
          </form>
        </div>
      )}
    </AuthFrame>
  );
}
