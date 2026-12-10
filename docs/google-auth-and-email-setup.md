# Google Sign-In & Confirmation Email Setup

This app supports **Sign in / Sign up with Google** and **email confirmation** (both Supabase Auth confirmation links for email/password sign-ups and confirmation emails sent to Google/Gmail accounts on first-time Google sign-up).

## 1. Create Google OAuth Credentials (Google Cloud Console)

1. Open [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials).
2. Click **Create Credentials → OAuth client ID → Web application**.
3. Under **Authorized JavaScript origins**, add:
   - `http://localhost:3000`
   - Your production Vercel URL (e.g., `https://your-app.vercel.app`)
4. Under **Authorized redirect URIs**, add your Supabase callback URL:
   - `https://<YOUR_SUPABASE_PROJECT_REF>.supabase.co/auth/v1/callback`
5. Copy the **Client ID** and **Client Secret**.

## 2. Enable Google Provider & Email Confirmation in Supabase Dashboard

1. Open **Supabase Dashboard → Authentication → Providers → Google**:
   - Toggle **Enable Sign in with Google** ON.
   - Paste your Google **Client ID** and **Client Secret** and save.
2. Open **Supabase Dashboard → Authentication → Providers → Email**:
   - Ensure **Confirm email** is turned **ON** so email/password registrations send a confirmation email before sign-in.
3. Open **Supabase Dashboard → Authentication → URL Configuration**:
   - Set **Site URL** to your production Vercel URL (e.g., `https://your-app.vercel.app`).
   - Add **Redirect URLs**:
     - `http://localhost:3000/auth/callback`
     - `https://your-app.vercel.app/auth/callback`
     - `https://your-app.vercel.app/set-password`
4. *(Recommended for reliable Gmail delivery)* Open **Supabase Dashboard → Project Settings → Authentication → SMTP Settings**:
   - Enable **Custom SMTP** and configure **Gmail SMTP** (host `smtp.gmail.com`, port `465`, your Gmail address, and a 16-character [Google App Password](https://myaccount.google.com/apppasswords)) or Resend/Postmark.
   - Paste `supabase/templates/confirmation.html` into **Authentication → Email Templates → Confirm signup** if you want the branded template in hosted Supabase.

## 3. Enable Confirmation Emails for First-Time Google OAuth Sign-Ups (Vercel / Server Env)

Because Google OAuth pre-verifies emails in Supabase, Supabase does not send a confirmation email automatically after a Google sign-up. This app sends a confirmation email automatically from `/auth/callback` for new pending Google sign-ups when **either** Gmail/SMTP **or** Resend is configured in Vercel Environment Variables:

### Option A: Gmail SMTP (via Google App Password)
- `GMAIL_USER` = your Gmail address (e.g., `hopetechnologies@gmail.com`)
- `GMAIL_APP_PASSWORD` = 16-character Google App Password (requires 2-Step Verification on the Google account)
- `CONFIRMATION_EMAIL_FROM` *(optional)* = `Hope Technologies ERP <hopetechnologies@gmail.com>`

### Option B: Resend API
- `RESEND_API_KEY` = your Resend API key
- `CONFIRMATION_EMAIL_FROM` = verified sender address (e.g., `Hope Technologies ERP <no-reply@yourdomain.com>`)

## 4. Account Approval Flow

- New email/password registrations confirm their email via the link sent to their inbox, then wait for a **Superadmin** to approve them in **User Management**.
- New Google sign-ups create a `Pending` profile automatically, receive a confirmation email (when env vars above are set), and wait for a **Superadmin** to approve them before workspace access is granted.
