"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const isSupabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
);

const GOOGLE_DISABLED_MESSAGE =
  "Google sign-in is not enabled in Supabase yet. Ask your administrator to enable the Google provider in Supabase Auth.";

type GoogleAuthButtonProps = {
  mode: "login" | "register";
  disabled?: boolean;
  onError: (message: string) => void;
};

/**
 * Asks Supabase Auth whether the Google provider is turned on.
 * signInWithOAuth redirects straight to Supabase without checking, so a
 * disabled provider would otherwise leave the user on a raw JSON error page.
 * Returns null when the settings can't be read, so sign-in is still attempted.
 */
async function isGoogleProviderEnabled(): Promise<boolean | null> {
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "" },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const settings = (await response.json()) as { external?: { google?: boolean } };
    return typeof settings.external?.google === "boolean" ? settings.external.google : null;
  } catch {
    return null;
  }
}

export function GoogleAuthButton({ mode, disabled = false, onError }: GoogleAuthButtonProps) {
  const [isRedirecting, setIsRedirecting] = useState(false);

  async function handleGoogleAuth() {
    onError("");
    if (!isSupabaseConfigured) {
      onError("Google sign-in is unavailable until Supabase is configured.");
      return;
    }

    setIsRedirecting(true);
    try {
      if ((await isGoogleProviderEnabled()) === false) {
        onError(GOOGLE_DISABLED_MESSAGE);
        setIsRedirecting(false);
        return;
      }

      const supabase = createClient();
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      callbackUrl.searchParams.set("next", "/");
      callbackUrl.searchParams.set("provider", "google");
      callbackUrl.searchParams.set("flow", mode);

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl.toString(),
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) {
        const message = /provider is not enabled|unsupported provider/i.test(error.message)
          ? GOOGLE_DISABLED_MESSAGE
          : error.message;
        onError(message);
        setIsRedirecting(false);
      }
    } catch {
      onError("Could not start Google sign-in. Please try again.");
      setIsRedirecting(false);
    }
  }

  const label = isRedirecting
    ? "Redirecting to Google..."
    : mode === "register"
      ? "Sign up with Google"
      : "Continue with Google";

  return (
    <button
      type="button"
      onClick={handleGoogleAuth}
      disabled={disabled || isRedirecting || !isSupabaseConfigured}
      className="flex h-12 w-full items-center justify-center gap-3 rounded-[11px] border border-white/15 bg-white/[0.06] px-4 text-[13px] font-semibold text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-sm transition hover:border-cyan-400/40 hover:bg-white/[0.11] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-55"
    >
      <svg aria-hidden="true" className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24">
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.65Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.29A7.19 7.19 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.76c1.76 0 3.34.61 4.59 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
        />
      </svg>
      <span>{label}</span>
    </button>
  );
}

export function AuthDivider({ label }: { label: string }) {
  return (
    <div className="relative flex items-center gap-3 py-0.5" role="separator" aria-label={label}>
      <span aria-hidden="true" className="h-px flex-1 bg-white/10" />
      <span className="font-mono text-[10px] font-semibold uppercase tracking-[.14em] text-slate-500">{label}</span>
      <span aria-hidden="true" className="h-px flex-1 bg-white/10" />
    </div>
  );
}
