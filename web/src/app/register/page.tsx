"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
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
      const { error: authError } = await supabase.auth.signUp({
        email: String(form.get("email")),
        password: String(form.get("password")),
        options: { data: { full_name: String(form.get("name")) } },
      });
      if (authError) {
        setError(authError.message);
        return;
      }
    }
    localStorage.setItem("hope_pending_registration", JSON.stringify({ name: form.get("name"), email: form.get("email"), role: "User", status: "Pending" }));
    router.push("/login?registered=pending");
  }

  return (
    <main className="min-h-screen bg-[#f5f6fa] font-sans flex items-center justify-center p-5">
      <section className="w-full max-w-[470px] overflow-hidden rounded-[18px] border border-[#e8eaf0] bg-white shadow-[0_18px_50px_rgba(30,41,59,.10)]">
        <div className="bg-[#151a2d] px-8 py-7 text-white"><div className="w-11 h-11 rounded-[12px] bg-[#7774f6] flex items-center justify-center font-black">H</div><h1 className="mt-5 text-xl font-bold">Create an account</h1><p className="mt-1 text-xs text-slate-400">New accounts remain pending until approved</p></div>
        <form onSubmit={submit} className="p-8 grid gap-4">
          {error && <div className="rounded-[8px] bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">{error}</div>}
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Full Name<input name="name" required className="mt-2 h-11 w-full rounded-[9px] border border-slate-200 px-3.5 text-sm"/></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Email<input name="email" type="email" required className="mt-2 h-11 w-full rounded-[9px] border border-slate-200 px-3.5 text-sm"/></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Password<input name="password" type="password" minLength={8} required className="mt-2 h-11 w-full rounded-[9px] border border-slate-200 px-3.5 text-sm"/></label>
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Confirm Password<input name="confirm" type="password" minLength={8} required className="mt-2 h-11 w-full rounded-[9px] border border-slate-200 px-3.5 text-sm"/></label>
          <button type="submit" className="h-11 rounded-[9px] bg-[#7774f6] text-sm font-bold text-white">Register</button>
          <p className="text-center text-[11px] text-slate-500">Already have an account? <Link href="/login" className="font-bold text-[#6262d9]">Sign in</Link></p>
        </form>
      </section>
    </main>
  );
}
