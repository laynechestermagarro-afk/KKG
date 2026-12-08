"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthField, AuthFrame, PasswordToggle } from "@/components/auth-layout";
import { createClient } from "@/lib/supabase/client";

const isSupabaseConfigured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

export default function SetPasswordPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const form = new FormData(event.currentTarget);
    if (String(form.get("password")) !== String(form.get("confirm"))) {
      setError("Those passwords don't match. Please check both fields.");
      return;
    }

    if (!isSupabaseConfigured) {
      setError("Password setup is unavailable until Supabase is configured.");
      return;
    }

    setIsSubmitting(true);
    const supabase = createClient();
    const { error: authError } = await supabase.auth.updateUser({ password: String(form.get("password")) });
    if (authError) {
      setError(authError.message);
      setIsSubmitting(false);
      return;
    }
    const response = await fetch("/api/auth/complete-setup", { method: "POST" });
    if (!response.ok) { const result = await response.json().catch(() => ({})); setError(result.error ?? "Could not finish password setup."); setIsSubmitting(false); return; }
    router.push("/");
  }

  return (
    <AuthFrame
      eyebrow="Secure your account"
      title="Choose a new password"
      description={isSupabaseConfigured ? "Create a strong password to restore access to your Hope, Inc. workspace." : "This preview cannot change an account password. Connect Supabase to enable secure password recovery."}
    >
      <form onSubmit={submit} className="space-y-4" aria-busy={isSubmitting}>
              {error && <div role="alert" className="flex items-start gap-2.5 rounded-[11px] border border-rose-100 bg-rose-50 px-3.5 py-3 text-[10px] leading-5 text-rose-800"><span aria-hidden="true" className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-100 font-bold">!</span>{error}</div>}
        <AuthField name="password" label="New password" type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="At least 8 characters" minLength={8} hint="Use at least 8 characters." trailing={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((visible) => !visible)}/>}/>
        <AuthField name="confirm" label="Confirm new password" type={showConfirmation ? "text" : "password"} autoComplete="new-password" placeholder="Re-enter your new password" minLength={8} trailing={<PasswordToggle visible={showConfirmation} onToggle={() => setShowConfirmation((visible) => !visible)}/>}/>
        <button type="submit" disabled={isSubmitting} className="group flex h-12 w-full items-center justify-center gap-2 rounded-[11px] bg-[#2563eb] text-[12px] font-bold text-white shadow-[0_8px_18px_rgba(37,99,235,.2)] transition hover:bg-[#1d4ed8] hover:shadow-[0_10px_22px_rgba(37,99,235,.25)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-wait disabled:opacity-70">{isSubmitting ? "Updating password..." : "Update password"}{!isSubmitting && <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>}</button>
      </form>
    </AuthFrame>
  );
}
