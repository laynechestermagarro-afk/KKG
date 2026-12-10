# Notes on the archived schema

These sections were moved out of `docs/team-database-setup.md` on 2026-12-09.
They describe the schema in `supabase/archive/migrations/` (`cust_no`,
`price_hist`, `sale`, `employee_job_history`), which was never applied to the
live database. For the live schema see `docs/live-database-review.md`.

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
