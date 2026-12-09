-- [S2-DBA-06] pgTAP search performance and query-plan tests for Customer queries.
BEGIN;

SELECT plan(10);

SELECT has_index('public', 'customer', 'customer_active_name_code_idx', 'composite active (cust_name, cust_no) index exists');
SELECT has_index('public', 'customer', 'customer_active_search_text_trgm_idx', 'partial active trigram index exists');
SELECT has_function('public', 'search_customers_filtered', ARRAY['text', 'boolean', 'text'], 'search_customers_filtered RPC exists');

SELECT ok(
    has_function_privilege('service_role', 'public.search_customers_filtered(text, boolean, text)', 'EXECUTE')
    AND has_function_privilege('authenticated', 'public.search_customers_filtered(text, boolean, text)', 'EXECUTE')
    AND NOT has_function_privilege('anon', 'public.search_customers_filtered(text, boolean, text)', 'EXECUTE'),
    'search_customers_filtered is restricted to authenticated and service_role'
);

-- Functional accuracy ------------------------------------------------------

SELECT results_eq(
    $$SELECT cust_no FROM public.search_customers_filtered('', false, 'Net 30')$$,
    ARRAY['C-001'],
    'search_customers_filtered filters active customers by pay_terms on blank query'
);

SELECT results_eq(
    $$SELECT cust_no FROM public.search_customers_filtered('pixel', false, 'Net 45')$$,
    ARRAY['C-002'],
    'search_customers_filtered combines trigram search and pay_terms filter'
);

SELECT is_empty(
    $$SELECT cust_no FROM public.search_customers_filtered('byteworks', false, 'Prepaid')$$,
    'search_customers_filtered excludes deleted customers by default'
);

SELECT results_eq(
    $$SELECT cust_no FROM public.search_customers_filtered('byteworks', true, 'Prepaid')$$,
    ARRAY['C-004'],
    'search_customers_filtered includes deleted customers when requested'
);

-- Query plan verification --------------------------------------------------

CREATE FUNCTION pg_temp.customer_plan_of(p_sql text)
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
    v_line text;
    v_plan text := '';
BEGIN
    FOR v_line IN EXECUTE 'EXPLAIN (COSTS OFF) ' || p_sql LOOP
        v_plan := v_plan || v_line || E'\n';
    END LOOP;
    RETURN v_plan;
END;
$$;

SET LOCAL enable_seqscan = off;

SELECT matches(
    pg_temp.customer_plan_of($$SELECT cust_no, cust_name FROM public.customer WHERE NOT is_deleted ORDER BY cust_name, cust_no$$),
    'customer_active_name_code_idx',
    'active customer ordered listing can use composite index customer_active_name_code_idx'
);

SELECT matches(
    pg_temp.customer_plan_of($$SELECT cust_no FROM public.customer WHERE NOT is_deleted AND search_text ILIKE '%northstar%'$$),
    'customer_(active_)?search_text_trgm_idx',
    'active customer contains search uses a trigram GIN index'
);

SELECT * FROM finish();

ROLLBACK;
