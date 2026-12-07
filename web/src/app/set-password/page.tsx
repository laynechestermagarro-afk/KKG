"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

export default function SetPasswordPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (String(form.get("password")) !== String(form.get("confirm"))) {
      setError("Passwords do not match.");
      return;
    }
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.updateUser({ password: String(form.get("password")) });
      if (authError) {
        setError(authError.message);
        return;
      }
    }
    router.push("/login");
  }
  return (
    <main className="min-h-screen bg-[#f5f6fa] font-sans flex items-center justify-center p-5">
      <section className="w-full max-w-[430px] rounded-[18px] border border-[#e8eaf0] bg-white p-8 shadow-[0_18px_50px_rgba(30,41,59,.10)]">
        <h1 className="text-xl font-bold text-slate-900">Set your password</h1>
        <p className="mt-2 text-xs text-slate-500">This link should only be used once.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {error && <div className="rounded-[8px] bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">{error}</div>}
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">New Password<input name="password" type="password" minLength={8} required className="mt-2 h-11 w-full rounded-[9px] border border-slate-200 px-3.5 text-sm"/></label>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Confirm Password<input name="confirm" type="password" minLength={8} required className="mt-2 h-11 w-full rounded-[9px] border border-slate-200 px-3.5 text-sm"/></label>
          <button type="submit" className="h-11 w-full rounded-[9px] bg-[#7774f6] text-sm font-bold text-white">Set Password</button>
        </form>
      </section>
    </main>
  );
}
