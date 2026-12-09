-- [S2-DBA-01] Customer and product active views privileges and lookup indexes.
--
-- Extends 20261206090100_customer_product_views_search.sql without modifying
-- prior migrations:
--   1. Locks down and explicitly grants SELECT on customer_active and
--      product_active to service_role and authenticated (security_invoker
--      remains enabled so caller RLS policies continue to apply).
--   2. Adds targeted partial indexes for Customer payment-terms filtering and
--      inactive-list sorting.

REVOKE ALL ON public.customer_active, public.product_active FROM PUBLIC, anon;
GRANT SELECT ON public.customer_active, public.product_active TO authenticated, service_role;

-- Supports active customer directory queries filtered by payment terms and
-- ordered by customer name.
CREATE INDEX IF NOT EXISTS customer_active_pay_terms_idx
    ON public.customer (pay_terms, cust_name)
    WHERE NOT is_deleted;

-- Supports administrator views of soft-deleted customer records sorted by name.
CREATE INDEX IF NOT EXISTS customer_inactive_name_idx
    ON public.customer (cust_name)
    WHERE is_deleted;
