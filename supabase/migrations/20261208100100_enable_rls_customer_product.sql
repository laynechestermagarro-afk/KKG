-- Task: row level security for customer, product, pricehist. Same SQL as supabase/manual/20261208_enable_rls_customer_product.sql, which was
-- applied to the live database by hand on 2026-12-08 before it became a migration.
--
-- Turns on Row Level Security for customer, product, and pricehist in the
-- live Supabase project.
--
-- Before this, RLS was off, so anyone with the project's public
-- (publishable/anon) key could read and change these tables through the API.
-- After this:
--   * Signed-in users (role authenticated) can read, add, and edit rows.
--   * Requests with only the public key (role anon) see no rows and cannot
--     change anything.
--   * There is no DELETE policy. Hard deletes are also blocked by the
--     existing *_bd_block triggers; use UPDATE ... SET is_deleted = true.
--   * The *_active views now run with the caller's permissions
--     (security_invoker), so they no longer bypass RLS.
--
-- The Supabase dashboard and SQL Editor are not affected by RLS.
-- Safe to re-run.
--
-- To undo:
--   ALTER TABLE public.customer  DISABLE ROW LEVEL SECURITY;
--   ALTER TABLE public.product   DISABLE ROW LEVEL SECURITY;
--   ALTER TABLE public.pricehist DISABLE ROW LEVEL SECURITY;
--   ALTER VIEW public.customer_active  RESET (security_invoker);
--   ALTER VIEW public.product_active   RESET (security_invoker);
--   ALTER VIEW public.pricehist_active RESET (security_invoker);


ALTER TABLE public.customer ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pricehist ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS customer_select_signed_in ON public.customer;
DROP POLICY IF EXISTS customer_insert_signed_in ON public.customer;
DROP POLICY IF EXISTS customer_update_signed_in ON public.customer;
DROP POLICY IF EXISTS product_select_signed_in ON public.product;
DROP POLICY IF EXISTS product_insert_signed_in ON public.product;
DROP POLICY IF EXISTS product_update_signed_in ON public.product;
DROP POLICY IF EXISTS pricehist_select_signed_in ON public.pricehist;
DROP POLICY IF EXISTS pricehist_insert_signed_in ON public.pricehist;
DROP POLICY IF EXISTS pricehist_update_signed_in ON public.pricehist;

CREATE POLICY customer_select_signed_in ON public.customer
    FOR SELECT TO authenticated USING (true);
CREATE POLICY customer_insert_signed_in ON public.customer
    FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY customer_update_signed_in ON public.customer
    FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY product_select_signed_in ON public.product
    FOR SELECT TO authenticated USING (true);
CREATE POLICY product_insert_signed_in ON public.product
    FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY product_update_signed_in ON public.product
    FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY pricehist_select_signed_in ON public.pricehist
    FOR SELECT TO authenticated USING (true);
CREATE POLICY pricehist_insert_signed_in ON public.pricehist
    FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY pricehist_update_signed_in ON public.pricehist
    FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

ALTER VIEW public.customer_active SET (security_invoker = true);
ALTER VIEW public.product_active SET (security_invoker = true);
ALTER VIEW public.pricehist_active SET (security_invoker = true);


-- Check afterwards (read-only; the role switch ends with the query):
--
-- select set_config('role', 'anon', true);
-- select (select count(*) from public.customer) as customer,
--        (select count(*) from public.customer_active) as customer_active,
--        (select count(*) from public.pricehist_active) as pricehist_active;
-- -- expect 0 / 0 / 0
--
-- select set_config('role', 'authenticated', true);
-- select count(*) from public.customer;  -- expect all rows
