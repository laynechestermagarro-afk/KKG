"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthField, AuthFrame } from "@/components/auth-layout";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [request, setRequest] = useState<{ email: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim().toLowerCase();
    const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Enter a valid email address.");
      setIsSubmitting(false);
      return;
    }

    if (!configured) {
      setError("Password recovery is unavailable until Supabase is configured.");
      setIsSubmitting(false);
      return;
    }
    const supabase = createClient();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/set-password?recovery=1")}`,
    });
    if (resetError) {
      setError(resetError.message);
      setIsSubmitting(false);
      return;
    }
    setRequest({ email });
    setIsSubmitting(false);
  }

  return (
    <AuthFrame
      eyebrow="Account recovery"
      title={request ? "Check your inbox" : "Reset your password"}
      description={request ? "We've received your password recovery request." : "Enter the email address linked to your account and we'll send recovery instructions."}
      footer={<p className="text-center text-[12px] text-slate-400">Remembered your password? <Link href="/login" className="font-bold text-cyan-400 hover:text-cyan-300">Back to sign in</Link></p>}
    >
      {request ? (
        <div role="status" aria-live="polite">
          <div className="flex items-start gap-3 rounded-[12px] border border-emerald-400/25 bg-emerald-500/10 p-4">
            <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-sm font-bold text-emerald-300">✓</span>
            <div>
              <p className="text-[12px] font-bold text-emerald-200">If an active account matches, instructions are on the way.</p>
              <p className="mt-1 text-[11px] leading-5 text-emerald-100/80">Check <strong className="text-white">{request.email}</strong> (including Spam or Promotions in Gmail) for your secure recovery link. Links expire after 1 hour.</p>
            </div>
          </div>
          <button type="button" onClick={() => setRequest(null)} className="mt-4 h-11 w-full rounded-[10px] border border-white/15 bg-white/[0.06] text-[12px] font-bold text-slate-100 transition hover:bg-white/[0.11]">Try another email</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" aria-busy={isSubmitting}>
          {error && <div role="alert" className="flex items-start gap-2.5 rounded-[11px] border border-rose-400/30 bg-rose-500/10 px-3.5 py-3 text-[11px] leading-5 text-rose-200"><span aria-hidden="true" className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-500/25 font-bold">!</span>{error}</div>}
          <AuthField name="email" label="Work email" type="email" autoComplete="email" placeholder="you@company.com"/>
          <button type="submit" disabled={isSubmitting} className="group flex h-12 w-full items-center justify-center gap-2 rounded-[11px] bg-[#06b6d4] text-[13px] font-bold text-white transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-400/30 disabled:cursor-wait disabled:opacity-70">{isSubmitting ? "Sending request..." : "Send recovery link"}{!isSubmitting && <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>}</button>
          <p className="text-center text-[10px] leading-4 text-slate-500">For your privacy, the response won&apos;t reveal whether an email is registered.</p>
        </form>
      )}
    </AuthFrame>
  );
}
