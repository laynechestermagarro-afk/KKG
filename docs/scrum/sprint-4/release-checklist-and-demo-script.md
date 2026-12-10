# [S4-SM-03] Release Checklist & End-to-End Capstone Demo Script

- **Task ID:** `S4-SM-03`
- **Sprint / Week:** Sprint 4, Week 8 (Due: Sprint Day 8)
- **Owner:** Scrum Master
- **Target Release:** **HOPE, Inc. ERP v1.0 (Capstone Release)**

---

## 1. Pre-Release Go / No-Go Checklist

### A. Repository & Build Quality
- [ ] All planned Sprint 1–4 PRs merged to `main` with zero unresolved merge conflicts.
- [ ] Dependencies synced (`cd web && npm install`) and clean build verified:
  - `npm test` (all Vitest unit, API, and component tests pass)
  - `npx next typegen && npx tsc --noEmit` (zero TypeScript errors)
  - `npm run lint` (zero ESLint errors)
  - `npm run build` (production Next.js bundle succeeds)
- [ ] Zero secrets, `.env*`, service-role keys, or `.dump` files tracked in Git (`git ls-files "*.env*" "*.dump"` returns empty).

### B. Database & Supabase Security
- [ ] Pending migrations previewed via `.\scripts\run-supabase-migrations.ps1 -ProjectRef rhhkyndphgdwlwjlpmbl` and applied with `-Apply` after team approval.
- [ ] `20261209150000_app_user_new_signups_pending.sql` applied so self-registrations start `Pending`.
- [ ] `20261209160000_hope_tables_rls_by_rights.sql` applied so RLS enforces approved accounts + `has_right(...)` policies.
- [ ] `audit_log` read restricted to active Superadmins (`20261209100100`); append-only triggers active.
- [ ] Pre-demo database backup taken with `.\scripts\supabase-backup.ps1 -Action Backup` and stored safely outside Git.

### C. Auth & Demo Accounts Prepared (No Passwords in Repo)
- [ ] **Superadmin account:** active, approved, password configured.
- [ ] **Admin account:** active, approved (verify Superadmins hidden from Admin User Management).
- [ ] **Standard User test account:** registered fresh during demo OR pre-approved with selective rights (e.g., `add_customer`, `add_sale`, `view_top_customers`) to demonstrate per-action rights gating.

---

## 2. Timed 15-Minute Live Demo Script

### Scene 1 — Authentication, Pending Registration & Role Governance (3 min)
1. Open `/register`, submit a new user account, and confirm the account starts as **Pending** and cannot sign in yet.
2. Sign in as **Superadmin**, open **User Management**, approve the pending user, and show the **last-Superadmin protection** guard.
3. Open the **Rights Dialog** for the approved user, toggle specific rights (e.g., `Add Customer`, `Add Sale`, `Top Customers` — leaving `Delete Customer` and `View Job History` unchecked), and click **Save rights**.
4. Briefly show that **Admin** accounts cannot see or modify Superadmin profiles.

### Scene 2 — Customer Management & Per-Action Rights (2.5 min)
1. Sign in as the **User** with selective rights; point out the sidebar only displays permitted modules.
2. Open **Customers**: demonstrate search and `pay_terms` filter, create a new customer (`Add customer` visible), and point out that `Edit` / `Delete` controls are hidden and blocked server-side (`403`).
3. Switch back to **Superadmin**: edit a customer, attempt to soft-delete a customer with active sales (show `409` child-record guard), then soft-delete and restore a customer with no active sales.

### Scene 3 — Products & Effective-Dated Price History (2 min)
1. Open **Products**, inspect a product's current price, and open **Price History**.
2. Add a future-dated price (labeled **Scheduled**) and confirm the current price does not change early.
3. Show that duplicate effective dates and non-positive prices are rejected cleanly.

### Scene 4 — Human Resources & Salary Visibility Gating (2 min)
1. Open **Human Resources** (`Departments`, `Jobs`, `Employees`).
2. Open an employee profile to showcase the **Job History Timeline** (`Current` assignment badge, promotion history, and salary).
3. Switch to a **User** without `view_job_history` and verify salary and timeline entries are withheld both in UI and API.

### Scene 5 — Sales, Payments & Per-Customer Balances (2.5 min)
1. Open **Sales** → **New Sale**: choose an active customer, active salesperson, sales date, and product line items — highlight automatic unit-price fill from Price History as of `sale_date` and auto-calculated total.
2. Open **Payments & Balances** → **Record Payment**: record a partial payment, show overpayment rejection, then verify the updated **Outstanding Balances** (per transaction) and **Customer Balances** (per customer) tables plus the financial summary in the Customer Profile.

### Scene 6 — Seven Reports, Print / Save as PDF & Superadmin Audit Log (3 min)
1. Open **Reports**: run **Product Master List** and **Active Employees**, then switch to **Top Customers**, set a date range + `Top N`, and click **Run report**.
2. Click **Print / Save as PDF** and confirm the clean landscape print preview (`HOPE, Inc. · Report`, filters, summary totals, table, and timestamp with sidebar/buttons hidden).
3. Switch to **View audit log** (Superadmin only), filter by entity/action/date, and expand an audit row showing the recorded rights change, customer edit, sale, and payment events.

---

## 3. Contingency Plan (If Live Network Drops)
- Keep pre-exported PDF samples of **Top Customers** and **Product Master List** plus a local `web/` dev server (`npm run dev`) ready as fallback.
- Present `docs/live-database-review.md` and `web/` Vitest test run (`npm test`) if hosted Supabase experiences transient latency.
