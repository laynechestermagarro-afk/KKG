# Customer Search Performance & Index Tuning (`S2-DBA-06`)

This note lists the Customer query indexes on the live HOPE `customer` table
(`custno`, `custname`, `address`, `payterm`) and how to check their query
plans in the Supabase SQL Editor. Updated 2026-12-09 for the live schema; the
first version described the archived `cust_no` / `cust_name` / `pay_terms`
table.

## Customer Indexes

| Index | Migration | Definition | Query pattern served |
| --- | --- | --- | --- |
| `customer_pkey` | `20261028090000` | `PRIMARY KEY (custno)` | Lookup by code, duplicate-code check on create |
| `customer_search_trgm_idx` | `20261208100000` | `USING gin (customer_search_text(custno, custname, address, payterm) gin_trgm_ops)` | All-status contains search (`p_include_deleted = true`) |
| `customer_active_search_trgm_idx` | `20261209130500` | same expression, `WHERE NOT is_deleted` | Active-only contains search |
| `customer_active_name_code_idx` | `20261209130500` | `(custname, custno) WHERE NOT is_deleted` | Active list ordered by name, without a sort step |
| `customer_active_payterm_idx` | `20261209130100` | `(payterm, custname) WHERE NOT is_deleted` | Active customers filtered by pay term |
| `customer_inactive_name_idx` | `20261209130100` | `(custname) WHERE is_deleted` | Inactive (deleted) customer list |

`search_customers(p_query, p_include_deleted)` and
`search_customers_filtered(p_query, p_include_deleted, p_payterm)` use the
trigram indexes. `search_customers_filtered` skips the text match when the
query is blank and can filter by pay term (`COD`, `30D` or `45D`).

## Verification Queries

```sql
-- 1. Active list by name (expected: Index Scan using customer_active_name_code_idx)
EXPLAIN (ANALYZE, BUFFERS)
SELECT custno, custname, address, payterm
FROM public.customer
WHERE NOT is_deleted
ORDER BY custname, custno;

-- 2. Active contains search (expected: Bitmap Index Scan on customer_active_search_trgm_idx)
EXPLAIN (ANALYZE, BUFFERS)
SELECT custno, custname
FROM public.customer
WHERE NOT is_deleted
  AND public.customer_search_text(custno, custname, address, payterm)
      ILIKE public.contains_pattern('globus');

-- 3. Filtered search function: blank query, 30-day customers only
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM public.search_customers_filtered('', false, '30D');
```

> Note: the live table has under 100 rows, so PostgreSQL chooses a sequential
> scan because it is cheaper than an index. To check that an index can be
> used, run the query inside `begin; set local enable_seqscan = off; ...
> rollback;`.
