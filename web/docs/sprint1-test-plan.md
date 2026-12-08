# Sprint 1 Test Plan

## Acceptance criteria

- New registrations start as User and remain Pending until a Superadmin approves them.
- Login and set-password work with Supabase Auth. A blocked or pending account cannot enter the ERP.
- Logout clears the Supabase session and local demo session.
- Supabase sends password-reset email links to the reset form, and password updates require a valid Auth session.
- Admin and Superadmin can block and unblock eligible user accounts.
- Admin cannot see or edit Superadmin accounts.
- The system prevents removal or demotion of the last active Superadmin.
- The Rights dialog exposes the complete 36-right catalogue with per-module All/None controls.
- Every rights change and its `audit_log` entry commit atomically.
- The menu, module buttons, and server-side permission checks follow role and granted rights.

## Required smoke flow

1. Register a pending account.
2. Approve the account as Superadmin.
3. Set the account password.
4. Log in and open the main page.
5. Assign a limited rights set.
6. Confirm denied modules are hidden by the server-rendered workspace and API routes reject unauthorized account/rights changes.
7. Block the account and confirm login fails.
8. Unblock the account and confirm login succeeds again.

## Permission matrix

Test Superadmin, Admin, and User against each of the 36 rights. Superadmin and Admin have module access; users pass only explicitly granted active rights. Blocked users pass no rights. Admin lists must never return Superadmin profiles.

## Local automated checks

Run `npm test`, `npm run lint`, and `npx tsc --noEmit` from `web/`. Live email delivery, role transitions, RLS, and database triggers require a configured Supabase project and should be smoke-tested using a non-production project.
