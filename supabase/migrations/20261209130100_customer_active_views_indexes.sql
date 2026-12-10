-- [S2-DBA-01] Customer active views: access and lookup indexes.
--
-- Rewritten 2026-12-09 for the live HOPE schema (customer.custno, custname,
-- payterm). The first version used the archived cust_no / cust_name /
-- pay_terms columns and could not run on the live database.
--
-- customer_active and product_active already exist (20261028090000) and run
-- as the caller (security_invoker, 20261208100100). This migration:
--   * keeps them away from anon and gives signed-in users and the service
--     role read access;
--   * adds partial indexes for the Customer screen's two lists: active
--     customers filtered by pay term and sorted by name, and deleted
--     customers sorted by name.

REVOKE ALL ON public.customer_active, public.product_active FROM PUBLIC, anon;
GRANT SELECT ON public.customer_active, public.product_active TO authenticated, service_role;

CREATE INDEX IF NOT EXISTS customer_active_payterm_idx
    ON public.customer (payterm, custname)
    WHERE NOT is_deleted;

CREATE INDEX IF NOT EXISTS customer_inactive_name_idx
    ON public.customer (custname)
    WHERE is_deleted;
