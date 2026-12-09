-- [S2-DBA-04] Verify and enforce child-record delete checks for Customer.
--
-- Hard deletion of a customer with any referenced sale is blocked via
-- ON DELETE RESTRICT (established in 20261208140000_sprint4_sales_reports_audit.sql).
-- Soft deletion (is_deleted = true) is also blocked at the database layer while
-- active (non-deleted) child sales transactions exist for that customer.

ALTER TABLE public.sale
    DROP CONSTRAINT IF EXISTS sale_cust_no_fkey,
    ADD CONSTRAINT sale_cust_no_fkey
        FOREIGN KEY (cust_no) REFERENCES public.customer(cust_no)
        ON UPDATE RESTRICT ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION public.customer_has_active_sales(p_cust_no text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.sale AS s
        WHERE s.cust_no = p_cust_no
          AND NOT s.is_deleted
    );
$$;

REVOKE ALL ON FUNCTION public.customer_has_active_sales(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.customer_has_active_sales(text) TO service_role;

CREATE OR REPLACE FUNCTION public.guard_customer_soft_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF COALESCE(OLD.is_deleted, false) = false AND NEW.is_deleted = true THEN
        IF public.customer_has_active_sales(NEW.cust_no) THEN
            RAISE EXCEPTION 'Cannot delete customer % while active sales transactions exist', NEW.cust_no
                USING ERRCODE = '23503';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_customer_soft_delete() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS customer_guard_soft_delete ON public.customer;
CREATE TRIGGER customer_guard_soft_delete
    BEFORE UPDATE OF is_deleted ON public.customer
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_customer_soft_delete();
