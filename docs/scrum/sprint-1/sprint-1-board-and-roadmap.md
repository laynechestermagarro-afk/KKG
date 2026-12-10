# [S1-SM-02] Sprint 1 Board & 8-Week Six-Module Roadmap

- **Task ID:** `S1-SM-02`
- **Sprint / Week:** Sprint 1, Week 1 (Due: Sprint Day 1)
- **Owner:** Scrum Master
- **Revision Note:** Updated per revised task plan to explicitly incorporate **User Management & Per-Action Rights (36 rights, Guide §3.8)** in Sprint 1 and the **Reports Module (7 per-report rights + Print / Save as PDF)** in Sprint 4.

---

## 1. Eight-Week Release Roadmap (All Six Guide Modules)

The HOPE, Inc. ERP capstone spans **8 weeks** organized into **4 two-week sprints (10 working days each)**:

| Sprint | Weeks | Guide Modules Covered | Core Release Increment |
| :--- | :--- | :--- | :--- |
| **Sprint 1** | Weeks 1–2 | **1. Authentication, Account Lifecycle & User Management** (Roles, 36 Per-Action Rights, Main Workspace) | Hosted Supabase setup (no Docker), registration (pending approval), login/logout, password reset & first-login set-password, User Management, Rights Dialog with audit logging, role/right-driven sidebar & server guards |
| **Sprint 2** | Weeks 3–4 | **2. Customer Management** & **3. Product Catalog + Price History** | Active views, trigram search, field/terms/unit constraints, child-delete guards, Customer & Product CRUD with soft-delete/restore, effective-dated Price History, per-action rights (`Add`/`Edit`/`Delete`) |
| **Sprint 3** | Weeks 5–6 | **4. Human Resources** (Departments, Jobs, Employees & Job History) | Current-job views, duplicate effective-date guard, `app_user.empno` linking, Department/Job/Employee CRUD, Employee profile timeline, salary & job-history gating via `view_job_history`, DB backup/restore scripts |
| **Sprint 4** | Weeks 7–8 | **5. Sales, Line Items & Payments/Balances** & **6. Reports (7 Reports + Print/PDF) & Audit Log** | Auto-numbered sales with price-as-of-date auto-fill, overpayment-safe payments, per-sale & per-customer balances, all 7 per-right reports with Print / Save as PDF, Superadmin Audit Log Viewer, full E2E regression & release sign-off |

---

## 2. Sprint 1 Goal

> Deliver a secure, database-backed authentication, account lifecycle, User Management, and per-action Rights foundation (`36` rights across `5` business modules) so every subsequent module inherits role- and right-enforced navigation, server API guards, and `audit_user()` logging.

---

## 3. Sprint 1 User Stories & Acceptance Criteria

### Story 1.1 — Project Scaffold & Hosted Database Setup (`S1-DEV-01`, `S1-DBA-01`, `S1-DBA-02`)
- **As a** team member, **I want** a reproducible Next.js + hosted Supabase setup without Docker, **so that** every teammate can run the app and preview migrations consistently.
- **Acceptance Criteria:**
  - Next.js App Router + Tailwind CSS scaffold boots cleanly with `.env.example` documenting public and server-only keys.
  - Migration runner (`scripts/run-supabase-migrations.ps1` / `.sh`) defaults to dry-run preview and only pushes with explicit `-Apply` / `--apply`.
  - Base HOPE tables and sample data from `HopeDB_audit.sql` exist in the canonical `supabase/migrations/` track.

### Story 1.2 — Self-Registration, Login/Logout & Password Recovery (`S1-DEV-02`, `S1-DEV-03`, `S1-DEV-04`, `S1-DBA-04`)
- **As a** new or returning employee, **I want** to register, sign in securely, set my first password, or reset a forgotten password, **so that** only approved, unblocked accounts can access HOPE, Inc. ERP.
- **Acceptance Criteria:**
  - Newly registered accounts start with `role = 'user'` and `status = 'Pending'`; pending or blocked users cannot enter the workspace.
  - Login validates credentials via Supabase Auth; first-login invited users are redirected to `/set-password?first=1`.
  - Password reset issues hashed, expiring, single-use recovery flows without disclosing whether an email exists.

### Story 1.3 — User Management & Superadmin Governance (`S1-DEV-05`, `S1-DEV-06`, `S1-DBA-03`, `S1-DBA-05`)
- **As an** Admin or Superadmin, **I want** to manage accounts according to my role hierarchy, **so that** user onboarding and account deactivation stay controlled.
- **Acceptance Criteria:**
  - Superadmins can approve pending users, designate Admins, add/edit users, and block/unblock accounts.
  - Admins manage `User` accounts only and cannot see, edit, or escalate `Superadmin` accounts.
  - A database trigger blocks demoting, blocking, disabling, or deleting the last remaining active Superadmin.
  - Seed data creates the 5 modules (`Customer`, `Product`, `Human Resources`, `Sales`, `Reports`) and all 36 rights without committing any plaintext passwords.

### Story 1.4 — Per-Action Rights Dialog, Workspace Navigation & Audit Logging (`S1-DEV-07`, `S1-DEV-08`, `S1-DBA-06`)
- **As an** Administrator, **I want** to assign granular per-action rights by module and audit every change, **so that** sidebar visibility, module tiles, and server APIs enforce least-privilege access.
- **Acceptance Criteria:**
  - Rights dialog groups all 36 rights under the 5 modules with module-level checkbox and `All` / `None` helpers.
  - Every permission update commits atomically and records an audit event with actor identity in `audit_log`.
  - `audit_user()` logs the authenticated user in `audit_log` and is verified by SQL tests.
  - Main page sidebar, module tiles, and server routes enforce role and per-action rights identically.

---

## 4. Sprint 1 Board (All 30 Planned Tasks)

| Task ID | Role | Planned PR Summary | Due Day | Initial Status |
| :--- | :--- | :--- | :---: | :--- |
| `S1-SM-01` | Scrum Master | Repo setup: branch protection, PR and issue templates | 1 | In Progress |
| `S1-SM-02` | Scrum Master | Sprint 1 board: stories, acceptance criteria, 6-module roadmap | 1 | In Progress |
| `S1-SM-03` | Scrum Master | Team working agreement, Definition of Done, role guide | 2 | To Do |
| `S1-SM-04` | Scrum Master | Mid-sprint check notes and impediment log | 5 | To Do |
| `S1-SM-05` | Scrum Master | Sprint 1 review and retrospective report | 10 | To Do |
| `S1-DEV-01` | Developer | Project scaffold: app skeleton, env config, DB connection | 2 | To Do |
| `S1-DEV-02` | Developer | Register user form and API (new users start as pending) | 4 | To Do |
| `S1-DEV-03` | Developer | Login/logout with session, password hashing, set-password, block guard | 6 | To Do |
| `S1-DEV-04` | Developer | Reset password: request, emailed token, reset form | 7 | To Do |
| `S1-DEV-05` | Developer | User Management screen (Admin manages Users only; Superadmin hidden) | 8 | To Do |
| `S1-DEV-06` | Developer | Superadmin approve pending, designate admin, last-superadmin guard | 8 | To Do |
| `S1-DEV-07` | Developer | Rights dialog: per-action rights by module + `audit_log` recording | 9 | To Do |
| `S1-DEV-08` | Developer | Main page: sidebar/tiles by role & rights + server-side checks | 9 | To Do |
| `S1-DBA-01` | DB Admin | Team database setup, migration runner script, student setup README | 2 | To Do |
| `S1-DBA-02` | DB Admin | Migration: HOPE base tables and sample data from `HopeDB_audit.sql` | 3 | To Do |
| `S1-DBA-03` | DB Admin | Migration: `app_user`, `role`, `module`, `rights_catalogue`, `user_permission` | 4 | To Do |
| `S1-DBA-04` | DB Admin | Migration: password reset token table (hashed, expiry, used flag) | 5 | To Do |
| `S1-DBA-05` | DB Admin | Seed data: team superadmins template, 5 modules, 36 rights, default roles | 5 | To Do |
| `S1-DBA-06` | DB Admin | Make `audit_user()` record logged-in user in `audit_log` and test it | 8 | To Do |
| `S1-UIX-01` | UI/UX | Design system: colors, typography, core components | 2 | To Do |
| `S1-UIX-02` | UI/UX | Wireframes: login, register, set/reset password | 3 | To Do |
| `S1-UIX-03` | UI/UX | Wireframes: main page, User Management list, Rights dialog | 4 | To Do |
| `S1-UIX-04` | UI/UX | Hi-fi mockups and developer handoff notes | 6 | To Do |
| `S1-UIX-05` | UI/UX | Usability review of built screens and fix list | 9 | To Do |
| `S1-TST-01` | Tester | Sprint 1 test plan and acceptance criteria | 3 | To Do |
| `S1-TST-02` | Tester | Test cases: register, login/logout, set/reset password | 7 | To Do |
| `S1-TST-03` | Tester | Test cases: User Management & last-superadmin guard | 8 | To Do |
| `S1-TST-04` | Tester | Permission matrix tests (`superadmin`/`admin`/`user` × each right) | 9 | To Do |
| `S1-TST-05` | Tester | Automated smoke test: login and main page | 9 | To Do |
| `S1-TST-06` | Tester | Bug reports and fix verification | 9 | To Do |
