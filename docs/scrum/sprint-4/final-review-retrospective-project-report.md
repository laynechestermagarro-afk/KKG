# [S4-SM-05] Final Capstone Review, Retrospective & Project Report

- **Task ID:** `S4-SM-05`
- **Sprint / Week:** Sprint 4, Week 8 (Due: Sprint Day 10)
- **Author:** Scrum Master
- **Project:** **HOPE, Inc. ERP** (`laynechestermagarro-afk/KKG`)
- **Tech Stack:** Next.js 16 (App Router, React 19, TypeScript), Tailwind CSS v4, Vitest, Supabase Auth & Hosted PostgreSQL

---

## 1. Executive Project Summary

Over **8 weeks (4 two-week sprints)**, the HOPE, Inc. ERP team designed, built, secured, and tested all **six Student Guide ERP modules** plus **User Management**, **36 granular per-action rights**, **7 printable business reports**, and a **Superadmin Audit Log Viewer** on a hosted Supabase PostgreSQL database with zero Docker dependency.

### Six-Module Delivery Matrix
| # | ERP Module | Sprint | Key Capabilities Delivered |
| :---: | :--- | :---: | :--- |
| **1** | **Authentication, User Management & Rights** | Sprint 1 | Pending-by-default registration, login/logout, first-login `/set-password?first=1`, password reset, Admin vs. Superadmin isolation, last-Superadmin DB guard, Rights Dialog (5 modules, 36 rights, atomic `audit_log` recording) |
| **2** | **Customer Management** | Sprint 2 | Active views, `pg_trgm` full-text search, `pay_terms` filter, field/control-char constraints, create/edit with audit logging, soft-delete/restore with active-sales child-record guards (`23503` / `409`), per-action rights & polished loading/empty/error/delete states |
| **3** | **Product Catalog & Price History** | Sprint 2 | Active product view, unit constraints, effective-dated Price History (`product_price_as_of`), `Current` / `Scheduled` / `Historical` timeline badges, local-date evaluation, `add_price`/`edit_price`/`delete_price` guards |
| **4** | **Human Resources** | Sprint 3 | Departments, Jobs, Employees (`is_deleted` vs. `separation_date`), `employee_current_job` view, unique `(empno, effdate)` Job History timeline, `app_user.empno` link, server-enforced `view_job_history` salary gating, accessible focus-trapped modals, DB backup/restore scripts |
| **5** | **Sales, Payments & Balances** | Sprint 4 | Auto-numbered transactions, line-item CRUD with auto-filled price-as-of-date, row-locked payment recording (`record_sale_payment`) blocking overpayments, `sale_totals` / `sale_balance` / `customer_balance` views, per-transaction & per-customer balances + Customer Profile financial summary |
| **6** | **Reports (7 Reports) & Audit Log** | Sprint 4 | Product Master List, Active Employees, All Employees, Employee Job History, Top Customers, Top Products, Top Sales — each guarded by its own report right, with ISO date-range & Top N (`1..100`) validation, landscape Print / Save as PDF, and filtered Superadmin Audit Log Viewer |

---

## 2. Four-Sprint Velocity & Delivery Metrics

| Sprint | Weeks | Planned Tasks | Completed Tasks | Completion % | Key PR Milestones |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Sprint 1** | 1–2 | 30 | 28 | 93% | Auth, User Management, Rights Dialog, Hosted Supabase Setup (PRs #16–#30, #62, #78) |
| **Sprint 2** | 3–4 | 30 | 29 | 97% | Customers, Products, Price History, UI States, Index Tuning (PRs #36–#45, #65, #67, #79–#88) |
| **Sprint 3** | 5–6 | 30 | 30 | 100% | Departments, Jobs, Employees, Job Timeline, Salary Gating, Backups (PRs #46, #52–#55, #68, #75) |
| **Sprint 4** | 7–8 | 30 | 30 | 100% | Sales, Payments, Balances, 7 Reports, Audit Log, Live Schema & RLS (PRs #56–#60, #69, #74, #89–#94) |
| **Total** | **8 weeks** | **120** | **117** | **97.5%** | **94+ Pull Requests across 5 contributors** |

---

## 3. Architecture, Security & Database Highlights

- **Defense-in-Depth Authorization:** Every route authenticates the session (`requireAppUser`) and checks active/unblocked status + specific right codes (`hasAnyRight`) before touching the service-role client. At the database layer, `20261209160000_hope_tables_rls_by_rights.sql` enforces approved-account + `has_right(...)` RLS policies across HOPE business tables, while `audit_log` is append-only and Superadmin-read-only (`20261209100100`).
- **Live Schema Rebuild Verification:** All canonical migrations in `supabase/migrations/` were verified against a scratch schema on the hosted Supabase project (`docs/live-database-review.md`), achieving 507-object parity with `public`.
- **Automated Quality Gates:** Vitest suite expanded across permission checks, catalog validation, HR validation, payment balance math, date bounds, audit formatting, UI modal accessibility, and API route permission matrices (`40+` passing tests).
- **Operational Readiness:** PowerShell (`scripts/supabase-backup.ps1`) and POSIX (`scripts/backup-restore-supabase.sh`) backup/restore runners plus preview-first migration runners (`scripts/run-supabase-migrations.ps1` / `.sh`) documented in `README.md` and `docs/team-database-setup.md`.

---

## 4. Transparent Known Follow-Ups (Post-Capstone Backlog)

1. **Web-to-Live-Schema Identifier Alignment:** As documented in `docs/live-database-review.md`, `supabase/migrations/` now canonically matches the live `HopeDB_audit.sql` identifiers (`custno`, `pricehist`, `sales`, `salesdetail`, `empno`), while `web/` business routes still reference the earlier snake_case prototype names (`cust_no`, `price_hist`, `sale`, `employee_code`). Aligning the `web/` query layer (or exposing compatibility views) is the #1 post-capstone deployment step.
2. **Customer Route `writeAudit` Actor Patch (`IMP-S4-02`):** Update the 3 `writeAudit` calls in `web/src/app/api/customers/route.ts` and `[customerCode]/route.ts` from `auth.user.id` to `auth.user` (`AuditActor`) to match PR #91's live audit helper signature.
3. **Production Backup Rehearsal & Auth Leaked-Password Toggle:** Run one live `pg_dump` backup using PostgreSQL 17 client tools and enable Supabase Auth leaked-password protection before production launch.

---

## 5. Final Capstone Retrospective & Lessons Learned

### Biggest Wins
- **Modularization Eliminated Merge Bottlenecks:** Moving HR (`hr-organization-screens.tsx`) and Reports (`report-center.tsx`) into dedicated components cut conflict time dramatically compared to Sprint 2's shared `workspace-client.tsx`.
- **Automated API Permission Matrix Tests:** Catching `401`/`403`/`405`/`409` regressions in seconds via Vitest prevented security regressions during rapid late-sprint merges.
- **No-Docker Hosted Workflow:** Allowed every student workstation (Windows & macOS) to collaborate on one real PostgreSQL database safely.

### Key Lessons for Future Projects
1. **Import Legacy SQL (`HopeDB_audit.sql`) on Day 1:** Starting Sprint 1 with the exact canonical table/column names avoids parallel naming drift between DB Admin and Web Developer tracks.
2. **Enforce CI Typecheck + Test + Lint on Every PR:** Automating `npm test`, `tsc --noEmit`, and `eslint` via GitHub Actions would immediately catch cross-file signature changes (such as `writeAudit`) before merge.
3. **Keep Shared UI Containers Thin:** Treat the root workspace shell purely as a router/layout container and keep every ERP module in its own component directory from Sprint 1 onward.

---

## 6. Project Sign-Off

| Role | Deliverable Sign-Off | Status |
| :--- | :--- | :---: |
| **Scrum Master** | All 20 SM tasks (`S1-SM-01`–`S4-SM-05`), templates, boards, metrics, release checklist, demo script & final report | Complete |
| **DB Admin** | Canonical migrations, RLS by rights, audit triggers, reports/balance queries, backup scripts & live DB review | Complete |
| **Developer** | All 6 ERP modules, 36-right enforcement, API validation, Print/PDF reports & Vitest suites | Complete |
| **UI/UX Designer** | Design system, wireframes, hi-fi handoffs, accessibility modals & Sprint 1–4 usability reviews | Complete |
| **Tester (QA)** | Sprint 1–4 test plans, permission matrix, soft-delete/balance/report verification & final sign-off | Complete |
