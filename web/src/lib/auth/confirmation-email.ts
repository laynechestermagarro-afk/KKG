import nodemailer from "nodemailer";

export type ConfirmationEmailInput = {
  to: string;
  fullName?: string | null;
  loginUrl: string;
};

export type ConfirmationEmailResult =
  | { sent: true; provider: "resend" | "smtp" }
  | { sent: false; provider: "resend" | "smtp" | null; reason: "not_configured" | "invalid_recipient" | "send_failed" };

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildGoogleConfirmationEmail(input: ConfirmationEmailInput) {
  const recipient = input.to.trim().toLowerCase();
  const displayName = (input.fullName ?? "").trim() || recipient.split("@")[0] || "there";
  const safeName = escapeHtml(displayName);
  const safeEmail = escapeHtml(recipient);
  const safeLoginUrl = escapeHtml(input.loginUrl);

  const subject = "Hope Technologies ERP — Google sign-up confirmation";
  const text = [
    `Hi ${displayName},`,
    "",
    `We received your Hope Technologies ERP workspace access request for ${recipient} via Google.`,
    "",
    "Your Google email address is confirmed. A Superadmin will review and approve your account before workspace access is enabled.",
    "",
    `Once approved, sign in with Google here: ${input.loginUrl}`,
    "",
    "If you did not request access to Hope Technologies ERP, you can ignore this email.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
      <tr>
        <td style="padding:24px 28px;background:linear-gradient(135deg,#0b1120,#0f2942,#0284c7);color:#ffffff;">
          <div style="font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#7dd3fc;font-weight:700;">Hope Technologies ERP</div>
          <h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;font-weight:700;">Your Google sign-up is confirmed</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;">Hi <strong>${safeName}</strong>,</p>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
            We received your workspace access request for <strong>${safeEmail}</strong> using Google Sign-In.
          </p>
          <div style="margin:18px 0;padding:14px 16px;border-radius:10px;background:#f0f9ff;border:1px solid #bae6fd;font-size:13px;line-height:1.5;color:#0c4a6e;">
            Your Google email is confirmed. A Superadmin must approve your account before you can enter the workspace.
          </div>
          <p style="margin:22px 0 0;">
            <a href="${safeLoginUrl}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#0284c7;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;">Open Hope Technologies ERP</a>
          </p>
          <p style="margin:22px 0 0;font-size:12px;line-height:1.5;color:#64748b;">
            If you did not request access, you can safely ignore this message.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { recipient, subject, text, html };
}

export async function sendGoogleSignupConfirmationEmail(
  input: ConfirmationEmailInput
): Promise<ConfirmationEmailResult> {
  const recipient = input.to.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    return { sent: false, provider: null, reason: "invalid_recipient" };
  }

  const { subject, text, html } = buildGoogleConfirmationEmail(input);

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    const from = process.env.CONFIRMATION_EMAIL_FROM?.trim() || "Hope Technologies ERP <onboarding@resend.dev>";
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ from, to: [recipient], subject, text, html }),
      });
      if (!response.ok) {
        console.warn("[auth] Resend confirmation email failed with status", response.status);
        return { sent: false, provider: "resend", reason: "send_failed" };
      }
      return { sent: true, provider: "resend" };
    } catch (error) {
      console.warn("[auth] Resend confirmation email threw an error:", error instanceof Error ? error.message : "unknown");
      return { sent: false, provider: "resend", reason: "send_failed" };
    }
  }

  const smtpUser = (process.env.SMTP_USER ?? process.env.GMAIL_USER)?.trim();
  const smtpPass = (process.env.SMTP_PASS ?? process.env.GMAIL_APP_PASSWORD)?.trim();
  if (smtpUser && smtpPass) {
    const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
    const port = Number(process.env.SMTP_PORT || 465);
    const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465;
    const from = process.env.CONFIRMATION_EMAIL_FROM?.trim() || `Hope Technologies ERP <${smtpUser}>`;

    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({ from, to: recipient, subject, text, html });
      return { sent: true, provider: "smtp" };
    } catch (error) {
      console.warn("[auth] SMTP confirmation email failed:", error instanceof Error ? error.message : "unknown");
      return { sent: false, provider: "smtp", reason: "send_failed" };
    }
  }

  return { sent: false, provider: null, reason: "not_configured" };
}
