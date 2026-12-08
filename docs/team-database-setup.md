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

Expected project tables from the migrations include `app_user`, `audit_log`,
`customer`, `department`, `employee`, `job`, `job_history`, `module`,
`password_reset_token`, `price_hist`, `product`, `rights_catalogue`, `role`,
and `user_permission`. A migration version marked applied does not by itself prove
that SQL was executed; verify the schema if migrations were manually repaired.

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
has price history cannot be hard-deleted. When the sales tables are added,
their foreign keys to `customer` and `product` must also use
`ON DELETE RESTRICT`; `supabase/tests/customer_product.test.sql` fails if any
foreign key to these tables uses `CASCADE`, `SET NULL`, or `SET DEFAULT`.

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

These tables have RLS enabled and no policies yet, so the app's `anon` and
`authenticated` roles cannot read or write them until policies are added.

## Human resources data

`department`, `job`, `employee`, and `job_history` follow the same rules as
customers and products: soft-delete with `is_deleted`, codes unique regardless
of case, and foreign keys that block hard-deleting a job, department, or
employee that still has job history.

### Job history validation

- An employee can have only one job history row per effective date
  (primary key `emp_no, eff_date`), even for a different job or department.
  Inserting a second row on the same date fails with error `23505`. To change
  that entry, edit the existing row, or restore it if it was soft-deleted.
- `salary` must be greater than 0.
- `employee.sep_date` cannot be before `hire_date`, `birth_date` must be
  before `hire_date`, and `gender` is `M`, `F`, or `O`.

The browser prototype only rejects a duplicate when the job is also the same,
so the database is stricter than the prototype here.

### Employee current job and department

`employee_current_job` lists every employee that is not soft-deleted with
today's job and department, taken from their latest non-deleted job history
row. `is_employed` is false once `sep_date` has passed. Job columns are NULL
for an employee with no job history yet.

```sql
-- Everyone currently in a department
SELECT emp_no, last_name, first_name, job_desc, salary
FROM public.employee_current_job
WHERE dept_code = 'D-001' AND is_employed;

-- Job and department of everyone employed on a past date
SELECT * FROM public.employee_job_as_of(DATE '2022-12-31');
```

`employee_job_as_of` includes employee records that are soft-deleted today, so
historical reports stay complete. Tests are in `supabase/tests/hr.test.sql`.

## Backup and restore

`scripts/supabase-backup.ps1` backs up the `public` schema (tables, views,
functions, triggers, indexes, RLS policies and all rows) with `pg_dump`, and
restores a backup into an empty Supabase project with `psql`.

1. Install the PostgreSQL 17 client tools once: `winget install PostgreSQL.PostgreSQL.17`.
2. In the Supabase dashboard, click **Connect** and copy the **Session pooler**
   connection string. Put your database password in it.
3. Set it for the current PowerShell window only (never save it in a file):

```powershell
$env:SUPABASE_DB_URL = '<session pooler connection string>'
.\scripts\supabase-backup.ps1 -Action Backup
```

Backups are written to `backups\<date-time>\` (git-ignored, because they hold
customer and employee data). To restore, point `SUPABASE_DB_URL` at an
**empty** project and run:

```powershell
.\scripts\supabase-backup.ps1 -Action Restore -BackupDir backups\20261208-153000
```

The restore refuses to run if the target already has the KKG tables, and runs
in one transaction. Supabase Auth users, Storage files and project settings are
not included; re-create sign-ins in the new project.
