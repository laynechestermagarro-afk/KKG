-- Task: S2-DBA-02 and S2-DBA-06. Same SQL as supabase/manual/20261208_price_as_of_and_search.sql, which was
-- applied to the live database by hand on 2026-12-08 before it became a migration.
--
-- Adds the two pieces missing from the live Supabase schema:
--   1. Current price as of a given date
--   2. Search performance: trigram search indexes, search functions, and a
--      covering index for price lookups
--
-- Written for the tables that exist in the hosted project today
-- (customer.custno/custname/address/payterm, product.prodcode/description/unit,
-- pricehist.prodcode/effdate/unitprice, each with is_deleted). It does not
-- match the cust_no/price_hist names in supabase/migrations/2026120609*.
--
-- Safe to re-run: every statement is CREATE ... IF NOT EXISTS or
-- CREATE OR REPLACE. Run it in the Supabase SQL Editor.


CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

---------------------------------------------------------------------------
-- Current price as of a given date
---------------------------------------------------------------------------

-- The primary key (effdate, prodcode) starts with the date, so it cannot
-- find one product's prices quickly. This index can answer "latest price for
-- a product on or before a date" with an index-only scan and skips deleted
-- prices.
CREATE INDEX IF NOT EXISTS pricehist_active_lookup_idx
    ON public.pricehist (prodcode, effdate DESC)
    INCLUDE (unitprice)
    WHERE NOT is_deleted;

-- Latest non-deleted price for one product effective on or before p_as_of.
-- Returns NULL when the product has no price yet on that date.
CREATE OR REPLACE FUNCTION public.product_price_as_of(
    p_prodcode text,
    p_as_of date DEFAULT current_date
)
RETURNS numeric
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    SELECT ph.unitprice
    FROM public.pricehist AS ph
    WHERE ph.prodcode = p_prodcode
      AND NOT ph.is_deleted
      AND ph.effdate <= p_as_of
    ORDER BY ph.effdate DESC
    LIMIT 1;
$$;

-- Price of every product (including inactive ones, for historical reports)
-- as of p_as_of. Products with no price on that date are left out.
CREATE OR REPLACE FUNCTION public.product_prices_as_of(
    p_as_of date DEFAULT current_date
)
RETURNS TABLE (prodcode text, effdate date, unitprice numeric)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    SELECT DISTINCT ON (ph.prodcode)
        ph.prodcode::text, ph.effdate, ph.unitprice
    FROM public.pricehist AS ph
    WHERE NOT ph.is_deleted
      AND ph.effdate <= p_as_of
    ORDER BY ph.prodcode, ph.effdate DESC;
$$;

---------------------------------------------------------------------------
-- Search
--
-- The app searches several columns with a "contains" match. One trigram
-- index per table covers all of them: it indexes the columns joined with the
-- unit separator (U+001F), so a search term cannot match across two fields.
-- The search functions use the same *_search_text function, which is what
-- lets Postgres use the index.
---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.customer_search_text(
    p_custno text, p_custname text, p_address text, p_payterm text
)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    SELECT p_custno
        || chr(31) || coalesce(p_custname, '')
        || chr(31) || coalesce(p_address, '')
        || chr(31) || coalesce(p_payterm, '');
$$;

CREATE OR REPLACE FUNCTION public.product_search_text(
    p_prodcode text, p_description text, p_unit text
)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    SELECT p_prodcode
        || chr(31) || coalesce(p_description, '')
        || chr(31) || coalesce(p_unit, '');
$$;

CREATE INDEX IF NOT EXISTS customer_search_trgm_idx
    ON public.customer
    USING gin (public.customer_search_text(custno, custname, address, payterm)
               extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS product_search_trgm_idx
    ON public.product
    USING gin (public.product_search_text(prodcode, description, unit)
               extensions.gin_trgm_ops);

-- Turns user input into a "contains" ILIKE pattern, escaping % and _.
CREATE OR REPLACE FUNCTION public.contains_pattern(p_query text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    SELECT '%' || replace(replace(replace(
        coalesce(btrim(p_query), ''),
        chr(92), chr(92) || chr(92)), '%', chr(92) || '%'), '_', chr(92) || '_') || '%';
$$;

CREATE OR REPLACE FUNCTION public.search_customers(
    p_query text,
    p_include_deleted boolean DEFAULT false
)
RETURNS SETOF public.customer
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
    v_pattern text := public.contains_pattern(p_query);
BEGIN
    RETURN QUERY
    SELECT c.*
    FROM public.customer AS c
    WHERE public.customer_search_text(c.custno, c.custname, c.address, c.payterm)
          ILIKE v_pattern
      AND (p_include_deleted OR NOT c.is_deleted)
    ORDER BY c.custname, c.custno;
END;
$$;

CREATE OR REPLACE FUNCTION public.search_products(
    p_query text,
    p_include_deleted boolean DEFAULT false
)
RETURNS SETOF public.product
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
    v_pattern text := public.contains_pattern(p_query);
BEGIN
    RETURN QUERY
    SELECT p.*
    FROM public.product AS p
    WHERE public.product_search_text(p.prodcode, p.description, p.unit)
          ILIKE v_pattern
      AND (p_include_deleted OR NOT p.is_deleted)
    ORDER BY p.description, p.prodcode;
END;
$$;

---------------------------------------------------------------------------
-- Access: signed-in users only. Functions run as the caller, so table
-- permissions and any RLS policies still apply.
---------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.product_price_as_of(text, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.product_prices_as_of(date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.customer_search_text(text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.product_search_text(text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.contains_pattern(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.search_customers(text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.search_products(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.product_price_as_of(text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.product_prices_as_of(date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.customer_search_text(text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.product_search_text(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.contains_pattern(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_customers(text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_products(text, boolean) TO authenticated;


-- Checks to run afterwards (read-only):
--
-- SELECT public.product_price_as_of(prodcode, current_date), * FROM public.product LIMIT 5;
-- SELECT * FROM public.product_prices_as_of(current_date) LIMIT 5;
-- SELECT custno, custname FROM public.search_customers('a') LIMIT 5;
--
-- With so few rows Postgres prefers a sequential scan. To confirm the
-- indexes are usable:
--
-- BEGIN;
-- SET LOCAL enable_seqscan = off;
-- EXPLAIN SELECT * FROM public.customer
--   WHERE public.customer_search_text(custno, custname, address, payterm) ILIKE '%abc%';
-- EXPLAIN SELECT unitprice FROM public.pricehist
--   WHERE prodcode = 'P001' AND NOT is_deleted AND effdate <= current_date
--   ORDER BY effdate DESC LIMIT 1;
-- ROLLBACK;
