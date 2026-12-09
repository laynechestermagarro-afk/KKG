# Team database setup

This repository manages the KKG PostgreSQL schema using Supabase CLI migration
files in `supabase/migrations`. The database is hosted by Supabase. Team
members do not need Docker to link to that hosted project or apply migrations.

## One-time project setup

1. A project administrator creates or selects the team's Supabase project.
2. Share the project reference with team members. Find it in the project URL
   (`https://<project-ref>.supabase.co`) or in the Supabase project settings.
3. Keep database passwords, Supabase personal access tokens, and service-role
   keys in an approved password manager. Never commit them or put them in
   `supabase/config.toml`.
4. Ensure team members have the Supabase project access required for their
   work. Use individual Supabase accounts rather than sharing a login.

The repository's `supabase/config.toml` is safe to commit; it contains local
CLI configuration, not the hosted database password or service-role key.
Supabase CLI link metadata under `supabase/.temp` is local and ignored by Git.

## Team member setup

From the repository root in PowerShell, each team member runs:

```powershell
npx.cmd supabase login
npx.cmd supabase link --project-ref YOUR_PROJECT_REF
npx.cmd supabase migration list
```

On macOS or Linux, use `npx` instead of `npx.cmd`.

`supabase link` may request the database password. Enter it in the prompt only.
Do not pass it on the command line, commit it, or send it in chat.

## Migration workflow

1. Create a migration for a schema change:

   ```powershell
   npx.cmd supabase migration new descriptive_change_name
   ```

2. Add and review PostgreSQL SQL in the generated file under
   `supabase/migrations`.
3. Open a pull request so the team can review the migration before it reaches
   the shared database.
4. After approval, preview pending migrations:

   ```powershell
   .\scripts\run-supabase-migrations.ps1 -ProjectRef YOUR_PROJECT_REF
   ```

5. Apply only after the preview has been reviewed and the team agrees:

   ```powershell
   .\scripts\run-supabase-migrations.ps1 -ProjectRef YOUR_PROJECT_REF -Apply
   ```

The script does not use Docker. Its default behavior is preview-only. With
`-Apply`, it runs `supabase db push`, which applies all pending local migrations
to the linked hosted project—not only a selected migration.

On macOS, Linux, or Windows with POSIX shell available, use the root runner:

```sh
./scripts/run-supabase-migrations.sh --project-ref YOUR_PROJECT_REF
./scripts/run-supabase-migrations.sh --project-ref YOUR_PROJECT_REF --apply
```

It also defaults to preview and applies the same root migration track. Neither
runner starts Docker or a local database.

## First team accounts

The role, module, and rights migrations seed three roles, five modules, and
the exact 36 rights in Student Guide §3.8. They do not contain member emails or
passwords. Invite each team member using Supabase Auth, then customize and run
[`supabase/templates/bootstrap-team-superadmins.sql`](../supabase/templates/bootstrap-team-superadmins.sql)
once to promote the invited team profiles. Each profile is required to set a
password through the one-time `/set-password?first=1` link. Do not put passwords
or service-role keys in migration files.

The requested `HopeDB_audit.sql` source was not present in this checkout or the
referenced Downloads folder when inspected. The current schema and demo seeds
are organized in the root migration files below; exact sample-row parity with
that SQL source cannot be confirmed until the file is supplied.

### Existing dashboard changes and migration history

SQL run manually in the Dashboard SQL Editor is not automatically stored in
the repository or registered in CLI migration history. Before pushing, compare
the remote schema and migration list with the SQL files. If a change was
already made manually, coordinate a safe reconciliation with the database
owner; blindly pushing can fail on existing objects.

`supabase migration repair` only edits migration history. It does not execute
or validate a migration. Use it only after confirming that the corresponding
SQL changes are actually present and complete.

## Current schema migrations

- `20261028022200_app_user_roles_rights.sql`: roles, user profile, modules,
  rights catalogue, and user permissions.
- `20261028022600_password_reset_tokens.sql`: server-only password reset token
  storage.
- `20261028023000_seed_modules_rights.sql`: five modules and 36 catalogue
  rights.
- `20261028023400_audit_user.sql`: audit log and authenticated-user logging
  function.
- `20261206090000_customer_product_schema.sql`: `customer`, `product`, and
  `price_hist` tables with validation constraints and delete-restricting
  foreign keys.
- `20261206090100_customer_product_views_search.sql`: `customer_active` and
  `product_active` views, price-as-of functions, search functions, and indexes.
- `20261206090200_seed_customer_product_demo.sql`: demo customers, products,
  and price history (same rows as the browser prototype).
- `20261208090000_hr_schema.sql`: `department`, `job`, `employee`, and
  `job_history` tables, including the one-row-per-effective-date rule.
- `20261208090100_hr_current_job_views.sql`: `employee_current_job` view and
  `employee_job_as_of` function.
- `20261208090200_seed_hr_demo.sql`: demo departments, jobs, employees, and
  job history (same rows as the browser prototype).
- `20261208120000_sprint1_auth_management.sql`: account profile fields and
  pending lifecycle, Auth profile trigger, last-Superadmin protection, role and
  permission policies, and atomic rights-change audit logging.
- `20261208130000_sprint2_catalog_service_access.sql`: server-only service
  access for the permission-checked customer, product, and price APIs.
- `20261208140000_sprint4_sales_reports_audit.sql`: HR report data, sales,
  line items, payments, and atomic sale/payment RPCs.
- `20261208150000_sprint3_hr_views_links.sql`: current employee assignment
  view, `app_user.employee_code`, restrictive HR foreign keys, and FK indexes.
- `20261208160000_sprint4_reporting_audit_balance.sql`: calculated sale totals,
  line amount and balance queries, product/employee report views, filtered audit
  search, and explicit delete restrictions for sale details and payments.

Relevant tables enable Row Level Security. Sprint 1 adds read policies for
roles, modules, rights, and account/permission records; profile and permission
mutations go through server routes using the server-only service-role key. Do
not expose a service-role key in client code. Password reset uses Supabase
Auth's email recovery flow.

## Verify tables

In the Supabase Dashboard, open **SQL Editor** and run:

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE'
ORDER BY table_name;
```

Expected project tables include `app_user`, `audit_log`, `customer`,
`department`, `employee`, `employee_job_history`, `job`, `module`, `password_reset_token`,
`payment`, `price_hist`, `product`, `rights_catalogue`, `role`, `sale`,
`sale_detail`, and `user_permission`. A migration version marked applied does
not by itself prove that SQL was executed; verify the schema if migrations were
manually repaired.

## Human Resources relationships and current assignments

`employee_current_job` returns one current, non-deleted assignment for each
currently employed employee. It chooses the latest non-deleted history row
whose effective date is not in the future and returns its job, department, and
salary. Active employees without a history row still appear with empty
assignment fields. Separated employees are not included.

`employee_job_history` permits at most one row per employee and effective
date. `app_user.employee_code` is optional and unique when present; it links a
login account to one employee. The account and HR history references use
`ON DELETE RESTRICT`, so HR history and account links must be unlinked or
retained rather than hard-deleting parent employee, job, or department rows.

The current HR demo seed contains four departments, five jobs, four employees,
and six job-history entries. Run `supabase/tests/hr_database.test.sql` against
a migrated test database to verify current assignments, duplicate-date
rejection, demo rows, indexes, and all HR delete restrictions.

## Sales, payment, reports, and audit queries

`sale_detail.line_total` is generated from quantity and unit price.
`sale_totals` and `sale_balance` aggregate detail and payment rows separately,
so multiple line items and payments cannot multiply each other's totals. The
top sales and top customer reports use these calculated line totals. The
database rejects payments above the computed outstanding balance. Product
master, active/all employee, and employee history reports use dedicated views.

`search_audit_log` filters by timestamp range, user, action, entity, or search
text before returning a bounded page of results. It is callable by the server
role only; the audit API also requires a Superadmin session. Hard deletes of
sales with line items or payments are blocked by `ON DELETE RESTRICT`; normal
application deletion continues to use the sale soft-delete operation.

On a machine with Docker and the Supabase CLI installed, rebuild a disposable
local database from every migration and execute the SQL suites with:

```sh
npx supabase db reset
npx supabase test db
```

The targeted assertions are in `supabase/tests/sprint4_reporting.test.sql`.
Do not run a reset against the shared hosted database.

## Database backup and restore

Install the PostgreSQL 17 command-line client tools (`pg_dump` and
`pg_restore`); this workflow connects to the hosted database directly and does
not start Docker. Supply `HOPE_DB_HOST`, and optionally `HOPE_DB_PORT`,
`HOPE_DB_NAME`, `HOPE_DB_USER`, and `HOPE_DB_SSLMODE` (defaults are 5432,
`postgres`, `postgres`, and `require`). The script prompts for the database
password unless a secure `PGPASSFILE` is set.

```sh
./scripts/backup-restore-supabase.sh backup
./scripts/backup-restore-supabase.sh restore backups/hope-TIMESTAMP.dump
```

Backups use PostgreSQL custom format and are created with private file
permissions under the ignored `backups/` directory. Keep them in an approved
secure location; the archive is not encrypted by this script. The archive
covers PostgreSQL database contents, not files stored in Supabase Storage.
Restore to an empty compatible database. To replace conflicting objects in a target, use
`restore ARCHIVE --clean`; the script requires typing the target database name
before it drops objects. `scripts/test-backup-restore.sh` exercises the backup
and non-destructive restore command flow with mocked client tools; it does not
replace a restore rehearsal against a separate test database.

For a Windows PowerShell backup of the `public` schema, set the Supabase session
pooler connection string for the current terminal and use:

```powershell
$env:SUPABASE_DB_URL = '<session pooler connection string>'
.\scripts\supabase-backup.ps1 -Action Backup
.\scripts\supabase-backup.ps1 -Action Restore -BackupDir backups\<date-time>
```

Restore only into an empty project. The restore is transaction-scoped and refuses
to run if the target already contains KKG tables. Supabase Auth users, Storage
files, and project settings are not included.

## Customer and product data

Customers, products, and prices are soft-deleted: set `is_deleted = true`
instead of running `DELETE`, so history and old sales stay valid.

### Validation rules

| Column | Allowed values |
| --- | --- |
| `customer.pay_terms` | `COD`, `Prepaid`, `Net 7`, `Net 15`, `Net 30`, `Net 45`, `Net 60`, `Net 90` |
| `product.unit` | `unit`, `pc`, `pcs`, `set`, `box`, `pack`, `pair`, `roll`, `meter`, `kg`, `liter` |
| `price_hist.unit_price` | greater than 0, two decimal places |

Codes (`cust_no`, `prod_code`) have no leading or trailing spaces, are at most
20 characters, and are unique regardless of case. Names, addresses, and
descriptions cannot be blank. To allow a new pay term or unit, add a migration
that drops and re-creates the matching `CHECK` constraint.

### Child-record delete checks

`price_hist` references `product` with `ON DELETE RESTRICT`, so a product that
has price history cannot be hard-deleted. Sales foreign keys to `customer` and
`product` also use `ON DELETE RESTRICT`; `supabase/tests/customer_product.test.sql`
fails if any foreign key to these tables uses `CASCADE`, `SET NULL`, or
`SET DEFAULT`.

### Active views

- `customer_active`: customers that are not soft-deleted.
- `product_active`: products that are not soft-deleted, with `current_price`
  and `price_eff_date` as of today.

Both views use `security_invoker`, so the caller's RLS policies apply.

### Price as of a date

```sql
-- One product
SELECT public.product_price_as_of('P-001', DATE '2026-05-31');  -- 1249.99

-- Every product
SELECT * FROM public.product_prices_as_of(DATE '2026-03-01');
```

The price is the latest non-deleted `price_hist` row whose `eff_date` is on or
before the date. `product_price_as_of` returns `NULL` when there is no price
yet; `product_prices_as_of` leaves those products out.

### Search

`search_customers(query, include_deleted)` and
`search_products(query, include_deleted)` do a case-insensitive "contains"
search across every column the app shows. From the app:

```js
const { data } = await supabase.rpc('search_customers', { p_query: 'pixel' });
```

Each table has a generated `search_text` column with one `pg_trgm` GIN index.
Trigram indexes only help for search terms of three or more characters.

To check search performance on real data, run in the SQL Editor:

```sql
EXPLAIN ANALYZE
SELECT cust_no FROM public.customer WHERE search_text ILIKE '%pixel%';

EXPLAIN ANALYZE
SELECT unit_price FROM public.price_hist
WHERE prod_code = 'P-001' AND NOT is_deleted AND eff_date <= current_date
ORDER BY eff_date DESC LIMIT 1;
```

With only demo data, Postgres correctly prefers a sequential scan. Expect
`Bitmap Index Scan on customer_search_text_trgm_idx` and an index scan on
`price_hist_active_lookup_idx` once the tables hold a few thousand rows.

### Access

These tables have RLS enabled and no direct policies for `anon` or
`authenticated`. The app's server routes authenticate the session and check
the caller's action right before using the private `service_role` client.
Browser clients cannot bypass those route checks by querying the tables
directly.

### Extended Customer demo data

The base migration (`20261206090200_seed_customer_product_demo.sql`) seeds five
customers (`C-001`–`C-005`). For larger QA/demo walkthroughs covering all eight
payment terms (`COD`, `Prepaid`, `Net 7`, `Net 15`, `Net 30`, `Net 45`, `Net 60`,
`Net 90`) and additional active/inactive accounts, run the idempotent seed file
[`supabase/seeds/customer_demo_data.sql`](../supabase/seeds/customer_demo_data.sql)
in the SQL Editor or via `psql` against a non-production project.
