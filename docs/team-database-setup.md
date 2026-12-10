# Team database setup

This repository manages the KKG PostgreSQL schema using Supabase CLI migration
files in `supabase/migrations`. The database is hosted by Supabase. Team
members do not need Docker to link to that hosted project or apply migrations.

> `supabase/migrations` rebuilds the live database (checked 2026-12-09). Live
> is behind by the migrations marked "pending" in the table below until they
> are merged and pushed. See [live-database-review.md](live-database-review.md)
> for what is live and the review findings.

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

## First team accounts (S1-DBA-05)

`20261209090000_app_user_signin_superadmins.sql` gives every sign-in account
(`auth.users`) an `app_user` row and makes the existing team accounts Active
superadmins. No emails or passwords are stored in the repository and no
password changes: each team member keeps the password they already set.

- A new account created with Supabase Auth (sign-up, or **Authentication >
  Users > Add user** in the dashboard) gets an `app_user` row automatically.
  New accounts are `user` and `Pending` (the column defaults, from
  `20261209120000_app_user_role_management.sql` and
  `20261209150000_app_user_new_signups_pending.sql`). A Pending account cannot
  sign in or read any data until an Admin or Superadmin approves it in User
  Management (S1-DEV-02, S1-DEV-06). After approval a User sees only the
  Dashboard until they are granted rights.
- The last Active superadmin cannot be blocked, deactivated, demoted or
  removed.
- To add a team member later, create their account in **Authentication >
  Users** (they choose or receive a password there), then check their row in
  `app_user`.

## Migration history

The live migration history lists every migration up to `20261209120000`.
The migrations marked "pending" in the table below are not on live yet;
`npx.cmd supabase db push` applies them once they are merged.

All the migrations were last run, in order, into a scratch schema on
2026-12-09 and compared with live: 507 objects (tables, columns, constraints,
indexes, triggers, views, policies, functions and the demo rows). The only
differences were the objects the pending migrations add or change.

SQL run by hand in the Dashboard SQL Editor is not stored in the repository or
in the migration history. Make every change as a new migration instead. If a
change was already made by hand, add the same SQL as a migration and record
it with `npx.cmd supabase migration repair --status applied <version>`.
`migration repair` only edits the history; it does not run or check the SQL.

Do not put `begin;` or `commit;` in a migration file: the CLI already runs
each file in its own transaction.

## Current schema migrations

| Migration | Task | Contents |
|---|---|---|
| `20261028022200_app_user_roles_rights.sql` | S1-DBA-03 | `role`, `app_user`, `module`, `rights_catalogue`, `user_permission` (soft delete) |
| `20261028022600_password_reset_tokens.sql` | S1-DBA-04 | `password_reset_token` (hashed, expiry, used flag) |
| `20261028023000_seed_modules_rights.sql` | S1-DBA-05 | 3 roles, 5 modules, the 36 rights |
| `20261028023400_audit_user.sql` | S1-DBA-06 | first version of `audit_log` / `audit_user()`, replaced by the next file |
| `20261028090000_hope_base_schema.sql` | S1-DBA-02 | `HopeDB_audit.sql`: the 10 HOPE tables, demo rows, `audit_log`, stamp / audit / soft-delete triggers, `*_active` views |
| `20261208100000_price_as_of_and_search.sql` | S2-DBA-02, S2-DBA-06 | price as of a date, trigram search indexes, `search_customers` / `search_products` |
| `20261208100100_enable_rls_customer_product.sql` | access | row level security for customer, product, pricehist |
| `20261208100200_enable_rls_remaining_tables.sql` | access | row level security for the other HOPE tables and `audit_log` |
| `20261208100300_hr_current_job_and_app_user_link.sql` | S3-DBA-01 to 03 | `employee_current_job`, one job history row per employee per date, `app_user.empno` |
| `20261208100400_foreign_key_indexes.sql` | S3-DBA-06 | indexes on foreign key columns |
| `20261208100500_sales_payment_reports.sql` | S4-DBA-01 to 03 | `salesdetail_amount`, `sales_total`, `payment_balance`, the 7 report functions |
| `20261208100600_audit_log_query.sql` | S4-DBA-04, S1-DBA-06 | `audit_user()` records the signed-in email, `report_audit_log(...)` |
| `20261208100700_final_review_fixes.sql` | S4-DBA-06 | pinned function search paths, required columns, payment amount > 0 |
| `20261209090000_app_user_signin_superadmins.sql` | S1-DBA-05 | `app_user` sign-in columns, sign-up trigger, superadmin seed, `has_right()`, read policies, `replace_user_rights()` |
| `20261209100100_audit_log_superadmin_read.sql` | access | only active superadmins can read `audit_log` |
| `20261209100200_report_audit_log_app_access.sql` | S4-DBA-04 | the web app (service role) can read and add `audit_log` rows and run `report_audit_log`; its search also matches the actor and record key |
| `20261209120000_app_user_role_management.sql` | access | new accounts default to `user`; `admin_update_app_user(...)` for User Management |
| `20261209130100_customer_active_views_indexes.sql` (pending) | S2-DBA-01 | `customer_active` / `product_active` grants, pay-term and inactive-customer indexes |
| `20261209130200_customer_validation_constraints.sql` (pending) | S2-DBA-03 | trims names, addresses and descriptions; no leading or trailing spaces or control characters in customer and product text |
| `20261209130300_customer_child_delete_checks.sql` (pending) | S2-DBA-04 | `sales_custno_fkey` restricts update and delete; delete checks raise `23503`; `customer_has_active_sales(...)` |
| `20261209130500_customer_search_index_tuning.sql` (pending) | S2-DBA-06 | active-customer name and trigram indexes, `search_customers_filtered(...)` |
| `20261209130800_customer_audit_helper.sql` (pending) | S2-DEV-02 | `audit_customer_event(...)` for the web app |
| `20261209131200_customer_balance_view.sql` (pending) | S4-DEV-06 | `customer_balance` view (sales, paid and outstanding per customer) |
| `20261209140000_sales_transaction_functions.sql` (pending) | S4-DBA-05 | `payment.method` / `reference`; `create_sale_with_details`, `mutate_sale_detail`, `record_sale_payment`, `set_sale_deleted` |
| `20261209150000_app_user_new_signups_pending.sql` (pending) | S1-DEV-02 | new accounts start `Pending` |
| `20261209160000_hope_tables_rls_by_rights.sql` (pending) | S1-TST-04 | HOPE table policies: approved accounts read, the table's add / edit / delete rights write; `trg_enforce_row_rights` tells an edit from a soft delete |

S2-DBA-01 (active views), S2-DBA-03 (payterm and unit checks), S2-DBA-04 and
S3-DBA-04 (child-record delete checks), S2-DBA-05 and S3-DBA-05 (demo data) and
S4-DBA-05 (sales delete rules) are part of `HopeDB_audit.sql`. For what each
table, view and function does, see
[live-database-review.md](live-database-review.md).

Older migrations for a different schema (`cust_no`, `price_hist`, `sale`) and
their tests are kept in `supabase/archive/` for reference only.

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
