-- [S2-DBA-06] Customer search performance tuning and composite indexes.
--
-- Extends 20261206090100_customer_product_views_search.sql without modifying
-- prior migrations:
--   1. Adds a partial composite B-tree index on (cust_name, cust_no) for active
--      customers so default directory listings satisfy ORDER BY cust_name, cust_no
--      without an extra sort step.
--   2. Adds a partial GIN trigram index scoped to active customers for faster
--      trigram scans on the common active-only search path.
--   3. Adds search_customers_filtered() that skips ILIKE when the search query
--      is blank and supports optional pay_terms filtering.

CREATE INDEX IF NOT EXISTS customer_active_name_code_idx
    ON public.customer (cust_name, cust_no)
    WHERE NOT is_deleted;

CREATE INDEX IF NOT EXISTS customer_active_search_text_trgm_idx
    ON public.customer USING gin (search_text extensions.gin_trgm_ops)
    WHERE NOT is_deleted;

CREATE OR REPLACE FUNCTION public.search_customers_filtered(
    p_query text DEFAULT '',
    p_include_deleted boolean DEFAULT false,
    p_pay_terms text DEFAULT NULL
)
RETURNS TABLE (
    cust_no text,
    cust_name text,
    address text,
    pay_terms text,
    is_deleted boolean,
    stamp text
)
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
    v_trimmed text := btrim(coalesce(p_query, ''));
    v_terms text := nullif(btrim(coalesce(p_pay_terms, '')), '');
    v_pattern text;
BEGIN
    IF v_trimmed = '' THEN
        RETURN QUERY
        SELECT c.cust_no, c.cust_name, c.address, c.pay_terms, c.is_deleted, c.stamp
        FROM public.customer AS c
        WHERE (p_include_deleted OR NOT c.is_deleted)
          AND (v_terms IS NULL OR c.pay_terms = v_terms)
        ORDER BY c.cust_name, c.cust_no;
        RETURN;
    END IF;

    v_pattern := public.contains_pattern(v_trimmed);

    RETURN QUERY
    SELECT c.cust_no, c.cust_name, c.address, c.pay_terms, c.is_deleted, c.stamp
    FROM public.customer AS c
    WHERE c.search_text ILIKE v_pattern
      AND (p_include_deleted OR NOT c.is_deleted)
      AND (v_terms IS NULL OR c.pay_terms = v_terms)
    ORDER BY c.cust_name, c.cust_no;
END;
$$;

REVOKE ALL ON FUNCTION public.search_customers_filtered(text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_customers_filtered(text, boolean, text) TO authenticated, service_role;
