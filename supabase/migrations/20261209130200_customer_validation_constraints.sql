-- [S2-DBA-03] Customer and product validation constraints.
--
-- Rewritten 2026-12-09 for the live HOPE schema (customer.custno, custname,
-- address; product.prodcode, description). The first version used the
-- archived cust_no / cust_name / prod_code columns.
--
-- Already enforced before this migration: payterm in ('COD','30D','45D')
-- (pay_ck), unit in ('pc','ea','mtr','pkg','ltr') (unit_ck), column lengths,
-- and custname / description NOT NULL (20261208100700).
--
-- Added here: codes have no control characters, and names, addresses and
-- descriptions have no leading or trailing spaces or control characters
-- (address may contain line breaks).
--
-- Existing values with extra spaces are trimmed first. On the live data this
-- changes product descriptions such as 'WD Ultra 1TB '; the normal stamp and
-- audit triggers record those edits.

UPDATE public.customer
SET custname = btrim(custname)
WHERE custname <> btrim(custname);

UPDATE public.customer
SET address = btrim(address)
WHERE address <> btrim(address);

UPDATE public.product
SET description = btrim(description)
WHERE description <> btrim(description);

ALTER TABLE public.customer
    DROP CONSTRAINT IF EXISTS customer_custno_no_control_chars,
    ADD CONSTRAINT customer_custno_no_control_chars
        CHECK (custno !~ '[\x00-\x1F\x7F]'),
    DROP CONSTRAINT IF EXISTS customer_custname_trimmed_clean,
    ADD CONSTRAINT customer_custname_trimmed_clean
        CHECK (custname = btrim(custname) AND custname !~ '[\x00-\x1F\x7F]'),
    DROP CONSTRAINT IF EXISTS customer_address_trimmed_clean,
    ADD CONSTRAINT customer_address_trimmed_clean
        CHECK (address = btrim(address) AND address !~ '[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]');

ALTER TABLE public.product
    DROP CONSTRAINT IF EXISTS product_prodcode_no_control_chars,
    ADD CONSTRAINT product_prodcode_no_control_chars
        CHECK (prodcode !~ '[\x00-\x1F\x7F]'),
    DROP CONSTRAINT IF EXISTS product_description_trimmed_clean,
    ADD CONSTRAINT product_description_trimmed_clean
        CHECK (description = btrim(description) AND description !~ '[\x00-\x1F\x7F]');
