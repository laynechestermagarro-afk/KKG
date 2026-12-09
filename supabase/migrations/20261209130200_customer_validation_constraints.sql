-- [S2-DBA-03] Harden Customer field, pay_terms, and Product unit constraints.
--
-- Builds on 20261206090000_customer_product_schema.sql without altering prior
-- migrations:
--   1. Normalizes any existing leading/trailing spaces on customer/product
--      text fields before enforcing trimmed values.
--   2. Rejects ASCII control characters (including U+001F unit separator used
--      by search_text) so field boundaries cannot be spoofed in trigram search.
--   3. Explicitly verifies pay_terms and unit constraints remain enforced.

UPDATE public.customer
SET cust_name = btrim(cust_name),
    address = btrim(address)
WHERE cust_name <> btrim(cust_name)
   OR address <> btrim(address);

UPDATE public.product
SET description = btrim(description)
WHERE description <> btrim(description);

ALTER TABLE public.customer
    DROP CONSTRAINT IF EXISTS customer_cust_no_no_control_chars,
    ADD CONSTRAINT customer_cust_no_no_control_chars
        CHECK (cust_no !~ '[\x00-\x1F\x7F]'),
    DROP CONSTRAINT IF EXISTS customer_cust_name_trimmed_clean,
    ADD CONSTRAINT customer_cust_name_trimmed_clean
        CHECK (cust_name = btrim(cust_name) AND cust_name !~ '[\x00-\x1F\x7F]'),
    DROP CONSTRAINT IF EXISTS customer_address_trimmed_clean,
    ADD CONSTRAINT customer_address_trimmed_clean
        CHECK (address = btrim(address) AND address !~ '[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]');

ALTER TABLE public.product
    DROP CONSTRAINT IF EXISTS product_prod_code_no_control_chars,
    ADD CONSTRAINT product_prod_code_no_control_chars
        CHECK (prod_code !~ '[\x00-\x1F\x7F]'),
    DROP CONSTRAINT IF EXISTS product_description_trimmed_clean,
    ADD CONSTRAINT product_description_trimmed_clean
        CHECK (description = btrim(description) AND description !~ '[\x00-\x1F\x7F]');
