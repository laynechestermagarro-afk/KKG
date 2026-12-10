import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const exchangeCodeForSessionMock = vi.fn();
const verifyOtpMock = vi.fn();
const signOutMock = vi.fn();
const getUserMock = vi.fn();
const maybeSingleMock = vi.fn();
const adminUpdateIsMock = vi.fn();
const sendGoogleConfirmationMock = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      exchangeCodeForSession: (...args: unknown[]) => exchangeCodeForSessionMock(...args),
      verifyOtp: (...args: unknown[]) => verifyOtpMock(...args),
      signOut: (...args: unknown[]) => signOutMock(...args),
      getUser: (...args: unknown[]) => getUserMock(...args),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: (...args: unknown[]) => maybeSingleMock(...args),
        }),
      }),
    }),
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      update: () => ({
        eq: () => ({
          is: (...args: unknown[]) => adminUpdateIsMock(...args),
        }),
      }),
    }),
  }),
}));

vi.mock("@/lib/auth/confirmation-email", () => ({
  sendGoogleSignupConfirmationEmail: (...args: unknown[]) => sendGoogleConfirmationMock(...args),
}));

import { GET } from "./route";

describe("GET /auth/callback", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
      SUPABASE_SERVICE_ROLE_KEY: "sb_service_test",
    };
    exchangeCodeForSessionMock.mockResolvedValue({ error: null });
    verifyOtpMock.mockResolvedValue({ error: null });
    signOutMock.mockResolvedValue({ error: null });
    adminUpdateIsMock.mockResolvedValue({ error: null });
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("redirects cancelled Google OAuth attempts cleanly to /login", async () => {
    const res = await GET(new Request("https://hope.test/auth/callback?error=access_denied&provider=google"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://hope.test/login?authError=oauth_cancelled");
  });

  it("signs out and redirects email signup confirmations to /login?verified=1", async () => {
    const res = await GET(new Request("https://hope.test/auth/callback?code=abc123&next=%2Flogin%3Fverified%3D1"));
    expect(exchangeCodeForSessionMock).toHaveBeenCalledWith("abc123");
    expect(signOutMock).toHaveBeenCalledTimes(1);
    expect(res.headers.get("location")).toBe("https://hope.test/login?verified=1");
  });

  it("sends a confirmation email and signs out first-time pending Google sign-ups", async () => {
    getUserMock.mockResolvedValue({
      data: { user: { id: "u-1", email: "newuser@gmail.com", app_metadata: { provider: "google" } } },
    });
    maybeSingleMock.mockResolvedValue({
      data: {
        id: "u-1",
        email: "newuser@gmail.com",
        full_name: "New User",
        status: "Pending",
        blocked: false,
        must_set_password: false,
        status_stamp: null,
      },
      error: null,
    });
    sendGoogleConfirmationMock.mockResolvedValue({ sent: true, provider: "smtp" });

    const res = await GET(new Request("https://hope.test/auth/callback?code=google-code&next=%2F&provider=google"));
    expect(sendGoogleConfirmationMock).toHaveBeenCalledWith({
      to: "newuser@gmail.com",
      fullName: "New User",
      loginUrl: "https://hope.test/login",
    });
    expect(adminUpdateIsMock).toHaveBeenCalledWith("status_stamp", null);
    expect(signOutMock).toHaveBeenCalledTimes(1);
    expect(res.headers.get("location")).toBe("https://hope.test/login?registered=pending&provider=google&emailSent=1");
  });

  it("does not re-send confirmation email for already-stamped pending Google accounts", async () => {
    getUserMock.mockResolvedValue({
      data: { user: { id: "u-2", email: "pending@gmail.com", app_metadata: { provider: "google" } } },
    });
    maybeSingleMock.mockResolvedValue({
      data: {
        id: "u-2",
        email: "pending@gmail.com",
        full_name: "Pending User",
        status: "Pending",
        blocked: false,
        must_set_password: false,
        status_stamp: "GOOGLE_CONFIRMATION_SENT",
      },
      error: null,
    });

    const res = await GET(new Request("https://hope.test/auth/callback?code=google-code&next=%2F&provider=google"));
    expect(sendGoogleConfirmationMock).not.toHaveBeenCalled();
    expect(signOutMock).toHaveBeenCalledTimes(1);
    expect(res.headers.get("location")).toBe("https://hope.test/login?account=pending&provider=google");
  });

  it("allows active, unblocked Google users into the workspace", async () => {
    getUserMock.mockResolvedValue({
      data: { user: { id: "u-3", email: "active@gmail.com", app_metadata: { provider: "google" } } },
    });
    maybeSingleMock.mockResolvedValue({
      data: {
        id: "u-3",
        email: "active@gmail.com",
        full_name: "Active User",
        status: "Active",
        blocked: false,
        must_set_password: false,
        status_stamp: "APPROVED",
      },
      error: null,
    });

    const res = await GET(new Request("https://hope.test/auth/callback?code=google-code&next=%2F&provider=google"));
    expect(signOutMock).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toBe("https://hope.test/");
  });

  it("blocks open redirects in the next parameter", async () => {
    getUserMock.mockResolvedValue({
      data: { user: { id: "u-3", email: "active@gmail.com", app_metadata: { provider: "google" } } },
    });
    maybeSingleMock.mockResolvedValue({
      data: {
        id: "u-3",
        email: "active@gmail.com",
        full_name: "Active User",
        status: "Active",
        blocked: false,
        must_set_password: false,
        status_stamp: "APPROVED",
      },
      error: null,
    });

    const res = await GET(new Request("https://hope.test/auth/callback?code=google-code&next=//evil.example&provider=google"));
    expect(res.headers.get("location")).toBe("https://hope.test/");
  });
});
