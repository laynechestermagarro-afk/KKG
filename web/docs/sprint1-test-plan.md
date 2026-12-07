# Sprint 1 Test Plan

## Acceptance criteria

- New registrations start as User and remain Pending until a Superadmin or Admin approves them.
- Login and set-password work with Supabase Auth. A blocked or pending account cannot enter the ERP.
- Logout clears the Supabase session and local demo session.
- Expired or reused password-reset tokens fail safely.
- Admin and Superadmin can block and unblock users.
- Admin cannot see or edit Superadmin accounts.
- The system prevents removal or demotion of the last active Superadmin.
- The Rights dialog exposes the complete 36-right catalogue.
- Every rights change writes to `audit_log`.
- The menu, module buttons, and server-side permission checks follow role and granted rights.

## Required smoke flow

1. Register a pending account.
2. Approve the account as Superadmin.
3. Set the account password.
4. Log in and open the main page.
5. Assign a limited rights set.
6. Confirm denied rights are hidden in the UI and rejected by the server.
7. Block the account and confirm login fails.
8. Unblock the account and confirm login succeeds again.

## Permission matrix

Test Superadmin, Admin, and User against each of the 36 rights. Superadmin and Admin pass administrative controls; users pass only explicitly granted active rights. Blocked users pass no rights.
