This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Sprint 1 setup

1. Create a Supabase project and copy the project URL, publishable key, and service-role key.
2. Copy `.env.example` to `.env.local` and fill in all three values. The service-role key is server-only; never expose it in client code or commit `.env.local`.
3. Link the Supabase CLI from the repository root and preview the canonical migrations:

```sh
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npm run db:migrate
```

The command is preview-only. Run `npm run db:migrate -- --apply` only after reviewing the pending migrations; it applies the root `supabase/migrations` track. Do not use `web/supabase` as a second migration source.

After applying migrations, use a trusted Superadmin account in Supabase Auth and promote its profile once in the SQL Editor:

```sql
UPDATE public.app_user
SET role = 'superadmin', status = 'Active', blocked = false
WHERE lower(email) = lower('YOUR_ADMIN_EMAIL');
```

Configure the Auth site URL and allowed redirects for your local and deployed `/set-password` URLs. Set up Supabase Auth email delivery for registration confirmation, invitation, and password reset emails. New self-registrations and invitations start as Pending; only a Superadmin approves pending accounts. The service role is used by server routes for user administration and must stay private.

No Docker or direct database URL is required for the CLI workflow.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
