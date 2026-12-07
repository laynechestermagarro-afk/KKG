"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    if (!email || password.length < 6) {
      setError("Enter a valid email and password of at least 6 characters.");
      return;
    }

    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      const supabase = createClient();
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) {
        setError(authError.message);
        return;
      }
      const { data: appUser } = await supabase
        .from("app_user")
        .select("blocked,status")
        .eq("user_id", data.user.id)
        .single();
      if (appUser?.blocked || appUser?.status !== "Active") {
        await supabase.auth.signOut();
        setError(appUser?.blocked ? "This account has been blocked." : "This account is pending approval.");
        return;
      }
    }

    localStorage.setItem("hope_session", JSON.stringify({ email, role: "Superadmin", name: "Alex Rivera" }));
    router.push("/");
  }

  return (
    <main className="min-h-screen bg-[#f5f6fa] font-sans flex items-center justify-center p-5">
      <section className="w-full max-w-[430px] overflow-hidden rounded-[18px] border border-[#e8eaf0] bg-white shadow-[0_18px_50px_rgba(30,41,59,.10)]">
        <div className="bg-[#101b2d] px-8 py-7 text-white"><div className="w-11 h-11 rounded-[12px] bg-[#2563eb] flex items-center justify-center font-black shadow-[0_8px_24px_rgba(37,99,235,.28)]">H</div><h1 className="mt-5 text-xl font-bold">Sign in to Hope, Inc.</h1><p className="mt-1 text-xs text-slate-400">Use your approved ERP account</p></div>
        <form onSubmit={submit} className="p-8 space-y-4">
          {error && <div className="rounded-[8px] bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">{error}</div>}
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Email<input name="email" type="email" required className="mt-2 h-11 w-full rounded-[9px] border border-slate-200 px-3.5 text-sm outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/10"/></label>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Password<input name="password" type="password" required className="mt-2 h-11 w-full rounded-[9px] border border-slate-200 px-3.5 text-sm outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/10"/></label>
          <div className="flex justify-end"><Link href="/forgot-password" className="text-[11px] font-bold text-[#0f766e]">Forgot password?</Link></div>
          <button type="submit" className="h-11 w-full rounded-[9px] bg-[#2563eb] text-sm font-bold text-white shadow-[0_8px_20px_rgba(37,99,235,.20)]">Sign In</button>
          <p className="text-center text-[11px] text-slate-500">No account? <Link href="/register" className="font-bold text-[#0f766e]">Register</Link></p>
        </form>
      </section>
    </main>
  );
}
