# Live database review (2026-12-08, updated 2026-12-09)

The hosted Supabase project (`rhhkyndphgdwlwjlpmbl`) was first built by hand from
the course script `HopeDB_audit.sql` and then extended with the SQL files in
`supabase/manual/`. Since 2026-12-09 all of it is in `supabase/migrations/`,
and the migrations rebuild the live database (see "Rebuild check" below).
This page describes what is live and what the review found.

## What is live

### Tables (public schema)

| Area | Tables | Key |
|---|---|---|
| Customers and products | `customer`, `product`, `pricehist` | `custno`, `prodcode`, (`effdate`, `prodcode`) |
| HR | `employee`, `job`, `department`, `jobhistory` | `empno`, `jobcode`, `deptcode`, (`empno`, `jobcode`, `effdate`) + unique (`empno`, `effdate`) |
| Sales | `sales`, `salesdetail`, `payment` | `transno`, (`transno`, `prodcode`), `orno` |
| Sign-in and rights | `app_user`, `role`, `module`, `rights_catalogue`, `user_permission`, `password_reset_token` | from migrations `20261028*` |
| Audit | `audit_log` | `audit_id` (identity) |

Every business table has `is_deleted` and `stamp`, and these triggers:

- `*_bd_block` / `*_bt_block`: permanent DELETE and TRUNCATE are refused; mark rows inactive instead.
- `*_bu_check`: a row cannot be marked inactive while active child rows exist
  (employee: job history, sales; department/job: job history; customer: sales;
  product: sale lines, prices; sale: lines, payments). Tested 2026-12-08.
- `*_biu_stamp`: sets `stamp`, e.g. `EDIT someone@example.com 2026-12-08 03:15 PM`.
- `*_aiu_audit`: writes ADD / EDIT / DELETE / RESTORE rows to `audit_log`.

### Views (all `security_invoker`, signed-in users only)

| View | Purpose |
|---|---|
| `*_active` (one per business table) | rows not marked inactive |
| `employee_current_job` | each active employee's current job, department and salary |
| `salesdetail_amount` | each sale line with the price on the sale date and the line amount |
| `sales_total` | each sale with line count and total |
| `payment_balance` | each sale's total, paid, balance, due date (COD / 30D / 45D) and status |

### Functions (signed-in users only)

| Function | Purpose |
|---|---|
| `product_price_as_of(prodcode, date)`, `product_prices_as_of(date)` | price on a date |
| `search_customers(text, include_deleted)`, `search_products(text, include_deleted)` | fuzzy search (pg_trgm) |
| `employee_jobs_as_of(date)` | every active employee's job on a date |
| `report_customer_master(include_deleted)`, `report_product_master(include_deleted)` | master lists |
| `report_employees(include_deleted)` | active or all employees with current job |
| `report_employee_job_history(empno, include_deleted)` | job history with job and department names |
| `report_top_customers / report_top_products / report_top_sales(from, to, top_n)` | top N in a date range (dates inclusive, ties share a rank) |
| `report_audit_log(table, action, record_key, action_by, from, to, search, limit, offset)` | audit log, newest first, with `changed_fields` and `total_count` for paging |

Example: `select * from report_audit_log(p_table => 'customer', p_action => 'edit', p_from => '2026-12-01');`

### Access

- RLS is on for every public table; signed-out visitors see nothing. Live
  business tables still have select / insert / update policies that let any
  signed-in session read and change them (`USING true`; no delete policy).
  `20261209160000_hope_tables_rls_by_rights.sql` (pending) replaces them:
  only approved (Active, unblocked) accounts can read, and inserts and
  updates need the table's add / edit / delete right; a trigger tells an
  edit from a soft delete. The web app uses the service role and is not
  affected.
- `audit_log`: only active superadmins can read it
  (`20261209100100_audit_log_superadmin_read.sql`); nobody can change it (no
  write policies, plus append-only triggers).
- `app_user` and the rights tables: signed-in users can read the role,
  module and rights lists, their own `app_user` row and their own rights;
  admins and superadmins can read all. Changes go through the server
  (service role). Live has 5 Active superadmins, 1 admin and 1 user. New
  sign-in accounts get a `user` row (`20261209120000`); on live they start
  `Active` until `20261209150000_app_user_new_signups_pending.sql` (pending)
  makes them start `Pending`.

### Manual SQL applied to live

Applied by hand on 2026-12-08. The same SQL, in the same order, is now in
migrations `20261208100000` to `20261208100700`. Some `supabase/manual/` files
are on other branches until merged:

| File | Contents |
|---|---|
| `20261208_price_as_of_and_search.sql` | price-as-of and search functions, indexes |
| `20261208_enable_rls_customer_product.sql`, `20261208_enable_rls_remaining_tables.sql` | RLS and policies |
| `20261208_hr_current_job_and_app_user_link.sql` | `employee_current_job`, no duplicate effective dates, `app_user.empno` |
| `20261208_foreign_key_indexes.sql` | indexes used by the delete checks |
| `20261208_sales_payment_reports.sql` | sales/payment views and report functions |
| `20261208_audit_log_query.sql` | `report_audit_log`, audit indexes, read policy, signed-in user's email in audit/stamps |
| `20261208_final_review_fixes.sql` | review fixes: pinned function search paths, `trg_audit_log` not callable directly, required columns, payments > 0 |

## Review findings

### Supabase Security Advisor (0 errors; 29 warnings before the fixes, 21 after, 23 after the sign-in migration)

| Warning | Count | Status |
|---|---|---|
| RLS policy always true | 20 | Fixed by `20261209160000_hope_tables_rls_by_rights.sql` (pending): policies use `has_right(...)` and approved accounts only. |
| Signed-in users can execute SECURITY DEFINER function (`current_app_user_role()`, `has_right(text)`) | 2 | Intended: the `app_user` / `user_permission` read policies call them, and they only return the caller's own role or right. |
| Function search path mutable (`audit_user`, `audit_stamp`, `trg_set_stamp`, `trg_block_hard_delete`, `trg_protect_audit_log`, `trg_check_children`) | 6 | Fixed (`20261208_final_review_fixes.sql`). |
| `trg_audit_log()` (SECURITY DEFINER) executable by anon and signed-in users | 2 | Fixed (same file). |
| Leaked password protection disabled (Auth) | 1 | Auth setting in the dashboard; decide as a team. |

### Supabase Performance Advisor

0 errors, 0 warnings. Suggestions: unindexed foreign keys on `app_user.role`,
`user_permission.right_id` and `user_permission.granted_by` (team sign-in
tables), and "unused" indexes that were only just added.

### Data and constraints

- Required columns: `customer.custname`,
  `product.description/unit`, `pricehist.unitprice`,
  `employee.lastname/firstname/hiredate`, `job.jobdesc`,
  `department.deptname`, `jobhistory.salary`,
  `sales.salesdate/custno/empno`, `salesdetail.quantity`,
  `payment.paydate/amount/transno` used to allow empty values; they are now
  required, and payments must be greater than 0 (fixed by
  `20261208_final_review_fixes.sql`).
- Demo data quirks: 3 payments are dated before their sale; sale `TR000093`
  is overpaid by 1,000.00.
- `jobhistory.deptcode` is `varchar(4)` but `department.deptcode` is `varchar(3)`.
- Marking an employee inactive does not check for a linked `app_user` login.
- `audit_log` has no history for the demo data (it was loaded before the
  audit triggers).

### Migrations versus live (fixed 2026-12-09)

- The repo migrations described a different schema (`cust_no`, `price_hist`,
  `sale`, `emp_no`, a `user_id` based `audit_log`) that was never applied
  live, and no migration created the HOPE tables. Those files and their tests
  are now in `supabase/archive/`.
- `20261028090000_hope_base_schema.sql` is `HopeDB_audit.sql` (S1-DBA-02),
  without its `DROP TABLE` lines and with a guard so it never runs where the
  tables exist.
- Each `supabase/manual/` file is now a migration, in the order it was
  applied live.
- `20261209090000_app_user_signin_superadmins.sql` adds the web app's sign-in
  columns to `app_user` and seeds the team superadmins. It was applied live on
  2026-12-09.
- Live migration history lists every migration up to `20261209120000`. The
  later ones (marked "pending" in
  [team-database-setup.md](team-database-setup.md)) are applied by
  `npx.cmd supabase db push` once merged.
- The web app (`web/`) still uses the archived names for its business
  screens (`cust_no`, `price_hist`, `sale`, `employee_code`), so only
  its sign-in and user-management parts match the live database.

## Rebuild check

On 2026-12-09 every migration in `supabase/migrations/` was run, in order,
into a scratch schema on the live project and compared with `public`:
507 objects (columns, constraints, indexes, triggers, views, row level
security, policies, functions and the demo rows), ignoring whitespace in
function bodies and the `stamp` text. The only differences were the objects
the pending migrations add or change. The scratch schema was then dropped.
Each pending migration was also tested on live inside a transaction that was
rolled back.

Not compared: table privileges (a scratch schema does not get Supabase's
default grants) and the `stamp` text on demo rows (it holds the load time).

To rebuild in a new, empty Supabase project:

```powershell
npx.cmd supabase link --project-ref NEW_PROJECT_REF
npx.cmd supabase db push
```

Then create the team's sign-in accounts in **Authentication > Users**. Each
gets a Pending `user` row; make the team superadmins with
`supabase/templates/bootstrap-team-superadmins.sql`.

## Backup

`scripts/supabase-backup.ps1` (PowerShell) and
`scripts/backup-restore-supabase.sh` (bash) back up and restore the live
database. Both need the PostgreSQL 17 client tools and the database password,
so no backup has been taken yet. Run
`.\scripts\supabase-backup.ps1 -Action Backup` once and keep the output
somewhere safe.
