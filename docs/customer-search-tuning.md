# Customer Search Performance & Index Tuning (`S2-DBA-06`)

This note documents the Customer query indexes and how to verify query plans
against larger datasets in Supabase SQL Editor or local PostgreSQL.

## Tuned Customer Indexes

| Index | Definition | Query Pattern Served |
| --- | --- | --- |
| `customer_cust_no_lower_key` | `UNIQUE (lower(cust_no))` | Case-insensitive duplicate-code checks on create |
| `customer_active_name_code_idx` | `(cust_name, cust_no) WHERE NOT is_deleted` | Default active directory listing (`ORDER BY cust_name, cust_no`) without an explicit sort |
| `customer_active_search_text_trgm_idx` | `USING gin (search_text gin_trgm_ops) WHERE NOT is_deleted` | Active-only contains search (`ILIKE '%term%'`) across `cust_no`, `cust_name`, `address`, and `pay_terms` |
| `customer_search_text_trgm_idx` | `USING gin (search_text gin_trgm_ops)` | All-status contains search (`p_include_deleted = true`) |

## Verification Queries

Run against a staging/test database with representative row volume (e.g., 5,000+ rows):

```sql
-- 1. Active directory listing (expected: Index Scan using customer_active_name_code_idx)
EXPLAIN (ANALYZE, BUFFERS)
SELECT cust_no, cust_name, address, pay_terms
FROM public.customer
WHERE NOT is_deleted
ORDER BY cust_name, cust_no;

-- 2. Active trigram contains search (expected: Bitmap Index Scan on customer_active_search_text_trgm_idx)
EXPLAIN (ANALYZE, BUFFERS)
SELECT cust_no, cust_name
FROM public.customer
WHERE NOT is_deleted
  AND search_text ILIKE '%northstar%';

-- 3. Filtered search RPC (skips ILIKE when query is blank)
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM public.search_customers_filtered('', false, 'Net 30');
```

> Note: On small demo tables (<100 rows), PostgreSQL intentionally chooses a
> sequential scan because it is cheaper than probing an index. Use
> `SET LOCAL enable_seqscan = off;` in a rolled-back transaction (as in
> `supabase/tests/customer_search_performance.test.sql`) to confirm planner
> index eligibility on small datasets.
