-- Customer, product, and price history tables.
--
-- Rows are soft-deleted with is_deleted so history is kept. Hard deletes of a
-- customer or product are blocked while child rows reference it: every foreign
-- key to these tables must use ON DELETE RESTRICT (see
-- supabase/tests/customer_product.test.sql).

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

CREATE TABLE public.customer (
    cust_no text PRIMARY KEY,
    cust_name text NOT NULL,
    address text NOT NULL,
    pay_terms text NOT NULL,
    is_deleted boolean NOT NULL DEFAULT false,
    stamp text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT customer_cust_no_format
        CHECK (cust_no = btrim(cust_no) AND length(cust_no) BETWEEN 1 AND 20),
    CONSTRAINT customer_cust_name_not_blank
        CHECK (length(btrim(cust_name)) BETWEEN 1 AND 100),
    CONSTRAINT customer_address_not_blank
        CHECK (length(btrim(address)) BETWEEN 1 AND 200),
    CONSTRAINT customer_pay_terms_valid
        CHECK (pay_terms IN (
            'COD', 'Prepaid',
            'Net 7', 'Net 15', 'Net 30', 'Net 45', 'Net 60', 'Net 90'
        ))
);

CREATE TABLE public.product (
    prod_code text PRIMARY KEY,
    description text NOT NULL,
    unit text NOT NULL,
    is_deleted boolean NOT NULL DEFAULT false,
    stamp text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT product_prod_code_format
        CHECK (prod_code = btrim(prod_code) AND length(prod_code) BETWEEN 1 AND 20),
    CONSTRAINT product_description_not_blank
        CHECK (length(btrim(description)) BETWEEN 1 AND 150),
    CONSTRAINT product_unit_valid
        CHECK (unit IN (
            'unit', 'pc', 'pcs', 'set', 'box', 'pack', 'pair',
            'roll', 'meter', 'kg', 'liter'
        ))
);

CREATE TABLE public.price_hist (
    prod_code text NOT NULL
        REFERENCES public.product(prod_code)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    eff_date date NOT NULL,
    unit_price numeric(12, 2) NOT NULL,
    is_deleted boolean NOT NULL DEFAULT false,
    stamp text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (prod_code, eff_date),
    CONSTRAINT price_hist_unit_price_positive CHECK (unit_price > 0)
);

-- The app treats codes as case-insensitive when checking for duplicates.
CREATE UNIQUE INDEX customer_cust_no_lower_key
    ON public.customer (lower(cust_no));
CREATE UNIQUE INDEX product_prod_code_lower_key
    ON public.product (lower(prod_code));

CREATE TRIGGER customer_set_updated_at
    BEFORE UPDATE ON public.customer
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER product_set_updated_at
    BEFORE UPDATE ON public.product
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER price_hist_set_updated_at
    BEFORE UPDATE ON public.price_hist
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.customer ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_hist ENABLE ROW LEVEL SECURITY;
