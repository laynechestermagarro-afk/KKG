-- [S2-DBA-01] pgTAP tests for Customer active view, grants, and lookup indexes.
BEGIN;

SELECT plan(11);

-- View existence and security_invoker --------------------------------------

SELECT has_view('public', 'customer_active', 'customer_active view exists');
SELECT has_view('public', 'product_active', 'product_active view exists');

SELECT ok(
    EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class AS cls
        JOIN pg_catalog.pg_namespace AS ns ON ns.oid = cls.relnamespace
        WHERE ns.nspname = 'public'
          AND cls.relname = 'customer_active'
          AND 'security_invoker=true' = ANY(coalesce(cls.reloptions, ARRAY[]::text[]))
    ),
    'customer_active enforces security_invoker = true'
);

-- View privilege checks ----------------------------------------------------

SELECT ok(
    has_table_privilege('service_role', 'public.customer_active', 'SELECT')
    AND has_table_privilege('authenticated', 'public.customer_active', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.customer_active', 'SELECT'),
    'customer_active grants SELECT to service_role and authenticated only'
);

SELECT ok(
    has_table_privilege('service_role', 'public.product_active', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.product_active', 'SELECT'),
    'product_active grants SELECT to service_role and denies anon'
);

-- Active view filtering ----------------------------------------------------

SELECT ok(
    EXISTS (SELECT 1 FROM public.customer_active WHERE cust_no = 'C-001')
    AND NOT EXISTS (SELECT 1 FROM public.customer_active WHERE cust_no = 'C-004'),
    'customer_active exposes active records and excludes soft-deleted rows'
);

-- Indexes ------------------------------------------------------------------

SELECT has_index('public', 'customer', 'customer_cust_no_lower_key', 'case-insensitive customer code unique index exists');
SELECT has_index('public', 'customer', 'customer_search_text_trgm_idx', 'customer trigram search index exists');
SELECT has_index('public', 'customer', 'customer_active_name_idx', 'customer active name partial index exists');
SELECT has_index('public', 'customer', 'customer_active_pay_terms_idx', 'customer active pay_terms partial index exists');
SELECT has_index('public', 'customer', 'customer_inactive_name_idx', 'customer inactive name partial index exists');

SELECT * FROM finish();

ROLLBACK;
