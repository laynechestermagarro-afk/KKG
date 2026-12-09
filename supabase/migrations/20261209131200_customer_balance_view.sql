-- [S4-DEV-06] Customer balance view.
--
-- Rewritten 2026-12-09 for the live HOPE schema. The first version read the
-- archived sale_balance view and cust_no / cust_name / pay_terms columns.
--
-- One row per customer, totalled from payment_balance (20261208100500),
-- which already skips deleted sales, deleted sales lines and deleted
-- payments. Customers with no sales show zeros. Runs as the caller; service
-- role only, like the first version.

CREATE OR REPLACE VIEW public.customer_balance
WITH (security_invoker = true) AS
SELECT
    c.custno,
    c.custname,
    c.payterm,
    c.is_deleted,
    count(pb.transno)::integer AS sales_count,
    count(*) FILTER (WHERE pb.balance > 0)::integer AS open_sales_count,
    coalesce(sum(pb.total_amount), 0)::numeric(12, 2) AS total_sales,
    coalesce(sum(pb.amount_paid), 0)::numeric(12, 2) AS total_paid,
    coalesce(sum(pb.balance), 0)::numeric(12, 2) AS outstanding_balance
FROM public.customer AS c
LEFT JOIN public.payment_balance AS pb
    ON pb.custno = c.custno
GROUP BY c.custno, c.custname, c.payterm, c.is_deleted;

REVOKE ALL ON public.customer_balance FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.customer_balance TO service_role;
