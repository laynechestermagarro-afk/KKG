-- [S2-DBA-06] Customer search: index tuning and a pay-term filter.
--
-- Rewritten 2026-12-09 for the live HOPE schema. The first version used the
-- archived cust_no / cust_name / pay_terms / search_text columns.
--
-- search_customers(...) (20261208100000) matches
-- customer_search_text(custno, custname, address, payterm) and is backed by
-- customer_search_trgm_idx. This migration adds:
--   * customer_active_name_code_idx: the empty-search list of active
--     customers, in the order the screen shows (name, then code);
--   * customer_active_search_trgm_idx: the same trigram index limited to
--     active rows, which is what most searches ask for;
--   * search_customers_filtered(query, include_deleted, payterm): the same
--     search plus an optional pay term filter. It returns customer rows, like
--     search_customers, and runs as the caller.

CREATE INDEX IF NOT EXISTS customer_active_name_code_idx
    ON public.customer (custname, custno)
    WHERE NOT is_deleted;

CREATE INDEX IF NOT EXISTS customer_active_search_trgm_idx
    ON public.customer
    USING gin (public.customer_search_text(custno, custname, address, payterm)
               extensions.gin_trgm_ops)
    WHERE NOT is_deleted;

CREATE OR REPLACE FUNCTION public.search_customers_filtered(
    p_query text DEFAULT '',
    p_include_deleted boolean DEFAULT false,
    p_payterm text DEFAULT NULL
)
RETURNS SETOF public.customer
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
    v_trimmed text := btrim(coalesce(p_query, ''));
    v_payterm text := nullif(upper(btrim(coalesce(p_payterm, ''))), '');
BEGIN
    IF v_trimmed = '' THEN
        RETURN QUERY
        SELECT c.*
        FROM public.customer AS c
        WHERE (p_include_deleted OR NOT c.is_deleted)
          AND (v_payterm IS NULL OR c.payterm = v_payterm)
        ORDER BY c.custname, c.custno;
        RETURN;
    END IF;

    RETURN QUERY
    SELECT c.*
    FROM public.customer AS c
    WHERE public.customer_search_text(c.custno, c.custname, c.address, c.payterm)
          ILIKE public.contains_pattern(v_trimmed)
      AND (p_include_deleted OR NOT c.is_deleted)
      AND (v_payterm IS NULL OR c.payterm = v_payterm)
    ORDER BY c.custname, c.custno;
END;
$$;

REVOKE ALL ON FUNCTION public.search_customers_filtered(text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_customers_filtered(text, boolean, text) TO authenticated, service_role;
