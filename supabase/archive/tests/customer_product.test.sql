BEGIN;

SELECT plan(33);

-- Demo data ---------------------------------------------------------------

SELECT is((SELECT count(*)::integer FROM public.customer), 5, 'demo seed contains five customers');
SELECT is((SELECT count(*)::integer FROM public.product), 5, 'demo seed contains five products');
SELECT is((SELECT count(*)::integer FROM public.price_hist), 8, 'demo seed contains eight price-history rows');

-- Active views ------------------------------------------------------------

SELECT has_view('public', 'customer_active', 'customer_active view exists');
SELECT has_view('public', 'product_active', 'product_active view exists');

SELECT ok(
    NOT EXISTS (SELECT 1 FROM public.customer_active WHERE cust_no = 'C-004'),
    'customer_active hides soft-deleted customers'
);
SELECT ok(
    EXISTS (SELECT 1 FROM public.customer_active WHERE cust_no = 'C-001'),
    'customer_active shows active customers'
);
SELECT ok(
    NOT EXISTS (SELECT 1 FROM public.product_active WHERE prod_code = 'P-004'),
    'product_active hides soft-deleted products'
);
SELECT is(
    (SELECT current_price FROM public.product_active WHERE prod_code = 'P-001'),
    1199.99::numeric,
    'product_active shows the latest effective price'
);

-- Current price as of a given date -----------------------------------------

SELECT is(
    public.product_price_as_of('P-001', DATE '2026-05-31'),
    1249.99::numeric,
    'price the day before a price change is the old price'
);
SELECT is(
    public.product_price_as_of('P-001', DATE '2026-06-01'),
    1199.99::numeric,
    'price on the effective date is the new price'
);
SELECT is(
    public.product_price_as_of('P-001', DATE '2025-12-31'),
    NULL::numeric,
    'no price before the first effective date'
);
SELECT is(
    public.product_price_as_of('P-004', DATE '2026-12-01'),
    NULL::numeric,
    'soft-deleted prices are ignored'
);
SELECT results_eq(
    $$SELECT prod_code, unit_price
      FROM public.product_prices_as_of(DATE '2026-03-01')
      ORDER BY prod_code$$,
    $$VALUES ('P-001'::text, 1249.99::numeric),
             ('P-002'::text, 599.99::numeric),
             ('P-003'::text, 99.99::numeric)$$,
    'product_prices_as_of lists each product''s price on that date'
);

-- Validation constraints ------------------------------------------------------

SELECT throws_ok(
    $$INSERT INTO public.customer (cust_no, cust_name, address, pay_terms)
      VALUES ('C-900', 'Test', 'Test St', 'Net 31')$$,
    '23514', NULL,
    'rejects an unknown pay_terms value'
);
SELECT throws_ok(
    $$INSERT INTO public.product (prod_code, description, unit)
      VALUES ('P-900', 'Test', 'bucket')$$,
    '23514', NULL,
    'rejects an unknown unit value'
);
SELECT throws_ok(
    $$INSERT INTO public.price_hist (prod_code, eff_date, unit_price)
      VALUES ('P-001', DATE '2026-12-01', 0)$$,
    '23514', NULL,
    'rejects a zero or negative unit price'
);
SELECT throws_ok(
    $$INSERT INTO public.customer (cust_no, cust_name, address, pay_terms)
      VALUES ('C-901', '   ', 'Test St', 'COD')$$,
    '23514', NULL,
    'rejects a blank customer name'
);
SELECT throws_ok(
    $$INSERT INTO public.customer (cust_no, cust_name, address, pay_terms)
      VALUES ('c-001', 'Duplicate', 'Test St', 'COD')$$,
    '23505', NULL,
    'customer numbers are unique regardless of case'
);

-- Child-record delete checks ------------------------------------------------

SELECT throws_ok(
    $$DELETE FROM public.product WHERE prod_code = 'P-001'$$,
    '23503', NULL,
    'cannot hard-delete a product that has price history'
);

INSERT INTO public.product (prod_code, description, unit)
VALUES ('P-999', 'Product with no children', 'pcs');

SELECT lives_ok(
    $$DELETE FROM public.product WHERE prod_code = 'P-999'$$,
    'can hard-delete a product with no child records'
);

-- Every table that references customer or product must restrict hard deletes.
SELECT is_empty(
    $$SELECT con.conrelid::regclass::text || '.' || con.conname
      FROM pg_catalog.pg_constraint AS con
      WHERE con.contype = 'f'
        AND con.confrelid IN ('public.customer'::regclass, 'public.product'::regclass)
        AND con.confdeltype NOT IN ('r', 'a')$$,
    'every foreign key to customer/product uses ON DELETE RESTRICT or NO ACTION'
);
SELECT is(
    (SELECT count(*)::integer FROM pg_catalog.pg_constraint
      WHERE contype='f' AND confrelid='public.customer'::regclass AND confdeltype='r'),
    1,
    'sale customer reference uses ON DELETE RESTRICT'
);
SELECT is(
    (SELECT count(*)::integer FROM pg_catalog.pg_constraint
      WHERE contype='f' AND confrelid='public.product'::regclass AND confdeltype='r'),
    2,
    'price history and sale details restrict product hard deletes'
);

-- Search -----------------------------------------------------------------------

SELECT results_eq(
    $$SELECT cust_no FROM public.search_customers('pixel')$$,
    ARRAY['C-002'],
    'search_customers matches part of a name, ignoring case'
);
SELECT is_empty(
    $$SELECT cust_no FROM public.search_customers('byteworks')$$,
    'search_customers hides soft-deleted customers by default'
);
SELECT results_eq(
    $$SELECT cust_no FROM public.search_customers('byteworks', true)$$,
    ARRAY['C-004'],
    'search_customers can include soft-deleted customers'
);
SELECT is_empty(
    $$SELECT cust_no FROM public.search_customers('%')$$,
    'search input wildcards are treated as literal characters'
);
SELECT is_empty(
    $$SELECT cust_no FROM public.search_customers('Studio 456')$$,
    'a search term cannot match across two fields'
);
SELECT results_eq(
    $$SELECT prod_code FROM public.search_products('gaming')$$,
    ARRAY['P-001', 'P-005'],
    'search_products matches descriptions, sorted by description'
);

-- Search performance: the planner can use the tuned indexes ----------------------

CREATE FUNCTION pg_temp.plan_of(p_sql text)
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

-- The demo tables are tiny, so turn off sequential scans to see whether an
-- index can serve each query at all.
SET LOCAL enable_seqscan = off;

SELECT matches(
    pg_temp.plan_of($$SELECT cust_no FROM public.customer WHERE search_text ILIKE '%pixel%'$$),
    'customer_search_text_trgm_idx',
    'customer search uses the trigram index'
);
SELECT matches(
    pg_temp.plan_of($$SELECT prod_code FROM public.product WHERE search_text ILIKE '%gaming%'$$),
    'product_search_text_trgm_idx',
    'product search uses the trigram index'
);
SELECT matches(
    pg_temp.plan_of($$SELECT unit_price FROM public.price_hist
                      WHERE prod_code = 'P-001' AND NOT is_deleted
                        AND eff_date <= DATE '2026-07-01'
                      ORDER BY eff_date DESC LIMIT 1$$),
    'Index (Only )?Scan using price_hist_',
    'price-as-of lookup uses an index on price_hist'
);

SELECT * FROM finish();

ROLLBACK;
