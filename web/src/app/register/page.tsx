"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthField, AuthFrame, PasswordToggle } from "@/components/auth-layout";
import { createClient } from "@/lib/supabase/client";

const isSupabaseConfigured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const form = new FormData(event.currentTarget);
    if (String(form.get("name")).trim().length < 2) { setError("Enter your full name."); return; }
    if (String(form.get("password")) !== String(form.get("confirm"))) {
      setError("Those passwords don't match. Please check both fields.");
      return;
    }

    setIsSubmitting(true);
    if (!isSupabaseConfigured) { setError("Registration is unavailable until Supabase is configured."); setIsSubmitting(false); return; }
    {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signUp({
        email: String(form.get("email")),
        password: String(form.get("password")),
        options: { data: { full_name: String(form.get("name")).trim() } },
      });
      if (authError) {
        setError(authError.message);
        setIsSubmitting(false);
        return;
      }
      await supabase.auth.signOut();
    }
    router.push("/login?registered=pending");
  }

  return (
    <AuthFrame
      eyebrow="Request workspace access"
      title="Create your account"
      description="Set up your profile to request access to the Hope, Inc. workspace."
      footer={<p className="text-center text-[11px] text-slate-500">Already have an account? <Link href="/login" className="font-bold text-[#0f766e] hover:text-[#115e59]">Sign in</Link></p>}
    >
      <form onSubmit={submit} className="space-y-3.5" aria-busy={isSubmitting}>
        {error && <div role="alert" className="flex items-start gap-2.5 rounded-[11px] border border-rose-100 bg-rose-50 px-3.5 py-3 text-[10px] leading-5 text-rose-800"><span aria-hidden="true" className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-100 font-bold">!</span>{error}</div>}
        <AuthField name="name" label="Full name" type="text" autoComplete="name" placeholder="Your first and last name"/>
        <AuthField name="email" label="Work email" type="email" autoComplete="email" placeholder="you@company.com"/>
        <AuthField name="password" label="Create password" type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="At least 8 characters" minLength={8} hint="Use at least 8 characters." trailing={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((visible) => !visible)}/>}/>
        <AuthField name="confirm" label="Confirm password" type={showConfirmation ? "text" : "password"} autoComplete="new-password" placeholder="Re-enter your password" minLength={8} trailing={<PasswordToggle visible={showConfirmation} onToggle={() => setShowConfirmation((visible) => !visible)}/>}/>
        <div className="flex items-start gap-2.5 rounded-[10px] border border-blue-100 bg-blue-50/70 px-3.5 py-3"><span aria-hidden="true" className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700">i</span><p className="text-[11px] leading-4 text-blue-900/75">New registrations require administrator approval before access is enabled.</p></div>
        <button type="submit" disabled={isSubmitting} className="group flex h-12 w-full items-center justify-center gap-2 rounded-[11px] bg-[#2563eb] text-[12px] font-bold text-white shadow-[0_8px_18px_rgba(37,99,235,.2)] transition hover:bg-[#1d4ed8] hover:shadow-[0_10px_22px_rgba(37,99,235,.25)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-wait disabled:opacity-70">{isSubmitting ? "Creating account..." : "Create account"}{!isSubmitting && <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>}</button>
      </form>
    </AuthFrame>
  );
}
