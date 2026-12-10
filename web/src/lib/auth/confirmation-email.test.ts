import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendMailMock = vi.fn();
const createTransportMock = vi.fn((config: unknown) => {
  void config;
  return { sendMail: sendMailMock };
});

vi.mock("nodemailer", () => ({
  default: {
    createTransport: (config: unknown) => createTransportMock(config),
  },
}));

import { buildGoogleConfirmationEmail, sendGoogleSignupConfirmationEmail } from "./confirmation-email";

describe("confirmation-email helper", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.RESEND_API_KEY;
    delete process.env.CONFIRMATION_EMAIL_FROM;
    delete process.env.GMAIL_USER;
    delete process.env.GMAIL_APP_PASSWORD;
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_PORT;
    delete process.env.SMTP_SECURE;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.unstubAllGlobals();
  });

  it("escapes HTML in user name and email when building confirmation markup", () => {
    const built = buildGoogleConfirmationEmail({
      to: "User@Gmail.com",
      fullName: '<script>alert("x")</script>',
      loginUrl: "https://app.example.com/login",
    });

    expect(built.recipient).toBe("user@gmail.com");
    expect(built.html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(built.html).not.toContain("<script>");
  });

  it("returns not_configured when no email provider env vars are set", async () => {
    const result = await sendGoogleSignupConfirmationEmail({
      to: "user@gmail.com",
      fullName: "Jane Doe",
      loginUrl: "https://app.example.com/login",
    });

    expect(result).toEqual({ sent: false, provider: null, reason: "not_configured" });
  });

  it("rejects invalid recipient addresses", async () => {
    const result = await sendGoogleSignupConfirmationEmail({
      to: "not-an-email",
      fullName: "Jane Doe",
      loginUrl: "https://app.example.com/login",
    });

    expect(result).toEqual({ sent: false, provider: null, reason: "invalid_recipient" });
  });

  it("sends confirmation email via Resend when RESEND_API_KEY is configured", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.CONFIRMATION_EMAIL_FROM = "Hope ERP <noreply@hope.test>";
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendGoogleSignupConfirmationEmail({
      to: "jane@gmail.com",
      fullName: "Jane Doe",
      loginUrl: "https://app.example.com/login",
    });

    expect(result).toEqual({ sent: true, provider: "resend" });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("sends confirmation email via Gmail SMTP when GMAIL_USER and GMAIL_APP_PASSWORD are set", async () => {
    process.env.GMAIL_USER = "sender@gmail.com";
    process.env.GMAIL_APP_PASSWORD = "abcd efgh ijkl mnop";
    sendMailMock.mockResolvedValue({ messageId: "msg-1" });

    const result = await sendGoogleSignupConfirmationEmail({
      to: "jane@gmail.com",
      fullName: "Jane Doe",
      loginUrl: "https://app.example.com/login",
    });

    expect(result).toEqual({ sent: true, provider: "smtp" });
    expect(createTransportMock).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user: "sender@gmail.com", pass: "abcd efgh ijkl mnop" },
      })
    );
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "jane@gmail.com",
        subject: expect.stringContaining("Google sign-up confirmation"),
      })
    );
  });
});
