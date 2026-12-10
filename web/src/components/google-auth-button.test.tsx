// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const signInWithOAuthMock = vi.fn();
const fetchMock = vi.fn();

function mockAuthSettings(google: boolean) {
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ external: { google, email: true } }) });
}

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      signInWithOAuth: (...args: unknown[]) => signInWithOAuthMock(...args),
    },
  }),
}));

describe("GoogleAuthButton & AuthDivider", () => {
  const originalEnv = { ...process.env };
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", { value: true, configurable: true });
    process.env = { ...originalEnv };
    vi.stubGlobal("fetch", fetchMock);
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    process.env = originalEnv;
    vi.unstubAllGlobals();
  });

  it("disables the Google button when Supabase env vars are missing", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const { GoogleAuthButton, AuthDivider } = await import("./google-auth-button");

    act(() =>
      root.render(
        <div>
          <GoogleAuthButton mode="login" onError={() => undefined} />
          <AuthDivider label="or sign in with email" />
        </div>,
      ),
    );

    const button = host.querySelector("button") as HTMLButtonElement;
    expect(button.textContent).toContain("Continue with Google");
    expect(button.disabled).toBe(true);
    expect(host.querySelector('[role="separator"]')?.getAttribute("aria-label")).toBe("or sign in with email");
  });

  it("starts Google OAuth flow with select_account prompt and callback params", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    mockAuthSettings(true);
    signInWithOAuthMock.mockResolvedValue({ error: null });
    const onError = vi.fn();
    const { GoogleAuthButton } = await import("./google-auth-button");

    act(() => root.render(<GoogleAuthButton mode="register" onError={onError} />));
    const button = host.querySelector("button") as HTMLButtonElement;
    expect(button.textContent).toContain("Sign up with Google");
    expect(button.disabled).toBe(false);

    await act(async () => {
      button.click();
    });

    expect(onError).toHaveBeenCalledWith("");
    expect(fetchMock).toHaveBeenCalledWith("https://example.supabase.co/auth/v1/settings", expect.objectContaining({ headers: { apikey: "sb_publishable_test" } }));
    expect(signInWithOAuthMock).toHaveBeenCalledWith({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=%2F&provider=google&flow=register`,
        queryParams: { prompt: "select_account" },
      },
    });
  });

  it("stays on the page with a helpful message when Supabase reports Google is disabled", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    mockAuthSettings(false);
    const onError = vi.fn();
    const { GoogleAuthButton } = await import("./google-auth-button");

    act(() => root.render(<GoogleAuthButton mode="login" onError={onError} />));
    const button = host.querySelector("button") as HTMLButtonElement;

    await act(async () => {
      button.click();
    });

    expect(signInWithOAuthMock).not.toHaveBeenCalled();
    expect(onError).toHaveBeenLastCalledWith(
      "Google sign-in is not enabled in Supabase yet. Ask your administrator to enable the Google provider in Supabase Auth.",
    );
    expect(button.disabled).toBe(false);
    expect(button.textContent).toContain("Continue with Google");
  });

  it("still starts Google OAuth when the Supabase settings can't be read", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    fetchMock.mockRejectedValue(new Error("network down"));
    signInWithOAuthMock.mockResolvedValue({ error: null });
    const { GoogleAuthButton } = await import("./google-auth-button");

    act(() => root.render(<GoogleAuthButton mode="login" onError={vi.fn()} />));
    await act(async () => {
      (host.querySelector("button") as HTMLButtonElement).click();
    });

    expect(signInWithOAuthMock).toHaveBeenCalledTimes(1);
  });

  it("shows a helpful message when Supabase rejects the Google provider", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    mockAuthSettings(true);
    signInWithOAuthMock.mockResolvedValue({ error: { message: "Unsupported provider: provider is not enabled" } });
    const onError = vi.fn();
    const { GoogleAuthButton } = await import("./google-auth-button");

    act(() => root.render(<GoogleAuthButton mode="login" onError={onError} />));
    const button = host.querySelector("button") as HTMLButtonElement;

    await act(async () => {
      button.click();
    });

    expect(onError).toHaveBeenLastCalledWith(
      "Google sign-in is not enabled in Supabase yet. Ask your administrator to enable the Google provider in Supabase Auth.",
    );
  });
});
