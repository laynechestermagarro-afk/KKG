-- Active views, price-as-of queries, and search indexes for customer/product.

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

---------------------------------------------------------------------------
-- Search
--
-- The app searches several columns at once with a "contains" match. Instead
-- of one trigram index per column (which only helps if every OR branch is
-- indexed), each table gets one stored search column and one GIN trigram
-- index. Fields are joined with the unit separator (U+001F) so a search term
-- cannot match across two fields.
---------------------------------------------------------------------------

ALTER TABLE public.customer
    ADD COLUMN search_text text GENERATED ALWAYS AS (
        cust_no || E'\x1f' || cust_name || E'\x1f' || address || E'\x1f' || pay_terms
    ) STORED;

ALTER TABLE public.product
    ADD COLUMN search_text text GENERATED ALWAYS AS (
        prod_code || E'\x1f' || description || E'\x1f' || unit
    ) STORED;

CREATE INDEX customer_search_text_trgm_idx
    ON public.customer USING gin (search_text extensions.gin_trgm_ops);
CREATE INDEX product_search_text_trgm_idx
    ON public.product USING gin (search_text extensions.gin_trgm_ops);

-- Active lists are sorted by name/description.
CREATE INDEX customer_active_name_idx
    ON public.customer (cust_name)
    WHERE NOT is_deleted;
CREATE INDEX product_active_description_idx
    ON public.product (description)
    WHERE NOT is_deleted;

-- Covering index for "latest active price on or before a date" lookups, so
-- they can be answered with an index-only scan that skips deleted prices.
CREATE INDEX price_hist_active_lookup_idx
    ON public.price_hist (prod_code, eff_date DESC)
    INCLUDE (unit_price)
    WHERE NOT is_deleted;

---------------------------------------------------------------------------
-- Current price as of a given date
---------------------------------------------------------------------------

-- Latest non-deleted price for one product effective on or before p_as_of.
-- Returns NULL when the product has no price yet on that date.
CREATE OR REPLACE FUNCTION public.product_price_as_of(
    p_prod_code text,
    p_as_of date DEFAULT current_date
)
RETURNS numeric
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    SELECT ph.unit_price
    FROM public.price_hist AS ph
    WHERE ph.prod_code = p_prod_code
      AND NOT ph.is_deleted
      AND ph.eff_date <= p_as_of
    ORDER BY ph.eff_date DESC
    LIMIT 1;
$$;

-- Price of every product (including inactive ones, for historical reports)
-- as of p_as_of. Products without a price on that date are omitted.
CREATE OR REPLACE FUNCTION public.product_prices_as_of(
    p_as_of date DEFAULT current_date
)
RETURNS TABLE (prod_code text, eff_date date, unit_price numeric)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    SELECT DISTINCT ON (ph.prod_code)
        ph.prod_code, ph.eff_date, ph.unit_price
    FROM public.price_hist AS ph
    WHERE NOT ph.is_deleted
      AND ph.eff_date <= p_as_of
    ORDER BY ph.prod_code, ph.eff_date DESC;
$$;

---------------------------------------------------------------------------
-- Active views (security_invoker so the caller's RLS policies apply)
---------------------------------------------------------------------------

CREATE VIEW public.customer_active
WITH (security_invoker = true) AS
SELECT
    c.cust_no,
    c.cust_name,
    c.address,
    c.pay_terms,
    c.stamp,
    c.created_at,
    c.updated_at
FROM public.customer AS c
WHERE NOT c.is_deleted;

CREATE VIEW public.product_active
WITH (security_invoker = true) AS
SELECT
    p.prod_code,
    p.description,
    p.unit,
    cp.unit_price AS current_price,
    cp.eff_date AS price_eff_date,
    p.stamp,
    p.created_at,
    p.updated_at
FROM public.product AS p
LEFT JOIN LATERAL (
    SELECT ph.unit_price, ph.eff_date
    FROM public.price_hist AS ph
    WHERE ph.prod_code = p.prod_code
      AND NOT ph.is_deleted
      AND ph.eff_date <= current_date
    ORDER BY ph.eff_date DESC
    LIMIT 1
) AS cp ON true
WHERE NOT p.is_deleted;

---------------------------------------------------------------------------
-- Search functions (callable from the app with supabase.rpc)
---------------------------------------------------------------------------

-- Turns user input into a "contains" ILIKE pattern, escaping LIKE wildcards.
CREATE OR REPLACE FUNCTION public.contains_pattern(p_query text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    SELECT '%' || replace(replace(replace(
        coalesce(btrim(p_query), ''),
        '\', '\\'), '%', '\%'), '_', '\_') || '%';
$$;

CREATE OR REPLACE FUNCTION public.search_customers(
    p_query text,
    p_include_deleted boolean DEFAULT false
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
    v_pattern text := public.contains_pattern(p_query);
BEGIN
    RETURN QUERY
    SELECT c.cust_no, c.cust_name, c.address, c.pay_terms, c.is_deleted, c.stamp
    FROM public.customer AS c
    WHERE c.search_text ILIKE v_pattern
      AND (p_include_deleted OR NOT c.is_deleted)
    ORDER BY c.cust_name, c.cust_no;
END;
$$;

CREATE OR REPLACE FUNCTION public.search_products(
    p_query text,
    p_include_deleted boolean DEFAULT false
)
RETURNS TABLE (
    prod_code text,
    description text,
    unit text,
    current_price numeric,
    is_deleted boolean,
    stamp text
)
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
    v_pattern text := public.contains_pattern(p_query);
BEGIN
    RETURN QUERY
    SELECT
        p.prod_code,
        p.description,
        p.unit,
        public.product_price_as_of(p.prod_code, current_date),
        p.is_deleted,
        p.stamp
    FROM public.product AS p
    WHERE p.search_text ILIKE v_pattern
      AND (p_include_deleted OR NOT p.is_deleted)
    ORDER BY p.description, p.prod_code;
END;
$$;

-- Functions run as the caller (SECURITY INVOKER), so RLS still applies.
REVOKE ALL ON FUNCTION public.product_price_as_of(text, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.product_prices_as_of(date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.contains_pattern(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.search_customers(text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.search_products(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.product_price_as_of(text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.product_prices_as_of(date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.contains_pattern(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_customers(text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_products(text, boolean) TO authenticated;
