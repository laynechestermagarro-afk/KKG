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
      footer={<p className="text-center text-[12px] text-slate-500">Remembered your password? <Link href="/login" className="font-bold text-sky-700 hover:text-sky-800">Back to sign in</Link></p>}
    >
      {request ? (
        <div role="status" aria-live="polite">
          <div className="flex items-start gap-3 rounded-[12px] border border-emerald-100 bg-emerald-50 p-4">
            <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">✓</span>
            <div><p className="text-[12px] font-bold text-emerald-900">If an active account matches, instructions are on the way.</p><p className="mt-1 text-[11px] leading-5 text-emerald-800/80">Check <strong>{request.email}</strong> for a secure link. It may take a few minutes to arrive.</p></div>
          </div>
          <button type="button" onClick={() => setRequest(null)} className="mt-4 h-11 w-full rounded-[10px] border border-slate-200 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50">Try another email</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" aria-busy={isSubmitting}>
          {error && <div role="alert" className="flex items-start gap-2.5 rounded-[11px] border border-rose-100 bg-rose-50 px-3.5 py-3 text-[11px] leading-5 text-rose-800"><span aria-hidden="true" className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-100 font-bold">!</span>{error}</div>}
          <AuthField name="email" label="Email address" type="email" autoComplete="email" placeholder="you@kkgcomputershop.com"/>
          <button type="submit" disabled={isSubmitting} className="group flex h-12 w-full items-center justify-center gap-2 rounded-[11px] bg-[#2563eb] text-[11px] font-bold text-white shadow-[0_8px_18px_rgba(37,99,235,.2)] transition hover:bg-[#1d4ed8] hover:shadow-[0_10px_22px_rgba(37,99,235,.25)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-wait disabled:opacity-70">{isSubmitting ? "Sending request..." : "Send recovery link"}{!isSubmitting && <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>}</button>
          <p className="text-center text-[9px] leading-4 text-slate-400">For your privacy, the response won&apos;t reveal whether an email is registered.</p>
        </form>
      )}
    </AuthFrame>
  );
}
