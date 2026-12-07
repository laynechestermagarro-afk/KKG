"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      const supabase = createClient();
      const email = String(new FormData(event.currentTarget).get("email"));
      await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/set-password`,
      });
    }
    setSent(true);
  }
  return (
    <main className="min-h-screen bg-[#f5f6fa] font-sans flex items-center justify-center p-5">
      <section className="w-full max-w-[430px] rounded-[18px] border border-[#e8eaf0] bg-white p-8 shadow-[0_18px_50px_rgba(30,41,59,.10)]">
        <h1 className="text-xl font-bold text-slate-900">Reset your password</h1>
        <p className="mt-2 text-xs leading-5 text-slate-500">Enter your email. If it belongs to an active account, you will receive a secure reset link.</p>
        {sent ? <div className="mt-6 rounded-[10px] bg-emerald-50 p-4 text-[11px] font-semibold text-emerald-700">Reset instructions have been sent.</div> : <form onSubmit={submit} className="mt-6 space-y-4"><label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Email<input name="email" type="email" required className="mt-2 h-11 w-full rounded-[9px] border border-slate-200 px-3.5 text-sm"/></label><button type="submit" className="h-11 w-full rounded-[9px] bg-[#7774f6] text-sm font-bold text-white">Send Reset Link</button></form>}
        <Link href="/login" className="mt-5 block text-center text-[11px] font-bold text-[#6262d9]">Back to sign in</Link>
      </section>
    </main>
  );
}
