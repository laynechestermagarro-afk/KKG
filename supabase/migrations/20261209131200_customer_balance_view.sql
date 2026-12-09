-- [S4-DEV-06] Customer-level balance view built on top of public.sale_balance.
--
-- Aggregates active (non-deleted) sales totals, recorded payments, and
-- remaining outstanding balances per customer without multiplying amounts
-- across line items and payments.

CREATE OR REPLACE VIEW public.customer_balance
WITH (security_invoker = true) AS
SELECT
    c.cust_no,
    c.cust_name,
    c.pay_terms,
    c.is_deleted,
    COUNT(sb.sale_no)::integer AS sales_count,
    COUNT(*) FILTER (WHERE sb.balance > 0)::integer AS open_sales_count,
    COALESCE(SUM(sb.total), 0)::numeric(12, 2) AS total_sales,
    COALESCE(SUM(sb.paid_total), 0)::numeric(12, 2) AS total_paid,
    COALESCE(SUM(sb.balance), 0)::numeric(12, 2) AS outstanding_balance
FROM public.customer AS c
LEFT JOIN public.sale_balance AS sb
    ON sb.cust_no = c.cust_no
   AND NOT sb.is_deleted
GROUP BY c.cust_no, c.cust_name, c.pay_terms, c.is_deleted;

REVOKE ALL ON public.customer_balance FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.customer_balance TO service_role;
