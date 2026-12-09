# S1-TST-01: Sprint 1 test plan and acceptance criteria

**Sprint:** 1 | **Due:** sprint day 3 | **Role:** Tester | **Tester:** _(your name)_ | **Build/commit tested:** _(fill in)_ | **Date run:** _(fill in)_

Scope: user accounts, authentication, User Management, rights and main page.

## 1. Scope
**In scope:** Register user, login/logout, set password on first login, reset password, User Management (add/edit/block/unblock/approve/designate admin), superadmin guard, Rights dialog and audit_log, main page (sidebar, tiles, server-side permission check), audit_user().
**Out of scope (later sprints):** Customer, Product, HR, Sales and Reports module screens.

## 2. Test approach
| Level | What | Who | Where |
|---|---|---|---|
| Functional (manual) | Test cases per feature | Tester | S1-TST-02, 03 |
| Permission | Role x right matrix, UI and server | Tester | S1-TST-04 |
| Automated smoke | Login and main page | Tester | S1-TST-05 |
| Defects | Bug reports and fix verification | Tester | S1-TST-06 |

## 3. Test environment and data
- Team database built by the migration runner; sample data from HopeDB_audit.sql.
- Accounts needed: Superadmin (seeded), Admin, User, Pending user, Blocked user.
- Email for reset tokens: use the team test mailbox or the app's mail log.

## 4. Entry criteria
- Feature PR merged to the test branch and the app starts with no errors.
- Migrations run clean on an empty database.

## 5. Exit criteria
- All Sprint 1 test cases executed; no open Critical or High bugs; Medium bugs have an owner and a plan.
- Smoke test passes on the latest merged build.

## 6. Acceptance criteria by feature
| Feature | Acceptance criteria |
|---|---|
| Register | New user is created as **pending**; cannot sign in until approved; duplicate and invalid input rejected. |
| Login/Logout | Valid approved user signs in; wrong password, pending and blocked users cannot; logout ends the session. |
| Set password | First login forces a one-time set-password; no passwords in the repo or seed. |
| Reset password | Emailed token works once, expires, and cannot be reused. |
| User Management | Add, edit, block/unblock work; Admin manages Users only and never sees Superadmin accounts. |
| Superadmin | Can approve pending users and designate admins; last superadmin cannot be removed, blocked or disabled. |
| Rights dialog | Per-action rights by module (Customer, Product, Human Resources, Sales, Reports); module checkbox and All/None work; every change logged in audit_log. |
| Main page | Sidebar and tiles match role and rights; server rejects actions the user has no right for even by direct URL/API. |
| audit_user() | audit_log records the logged-in user. |

## 7. Severity levels
- **Critical:** security hole, data loss, cannot log in.
- **High:** feature broken, no workaround.
- **Medium:** feature broken, workaround exists.
- **Low:** cosmetic or text.

## 8. Risks
- Permissions only enforced in the UI (must test server side).
- Reset token email not delivered in the test environment.
- Late merges leave little time for retest on days 9-10.

## 9. Schedule
| Day | Activity |
|---|---|
| 1-3 | Plan, accounts, data |
| 4-7 | Auth test cases (S1-TST-02) |
| 8 | User Management cases (S1-TST-03) |
| 9 | Permission matrix, smoke test, bug verification (S1-TST-04/05/06) |
