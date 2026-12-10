-- [S2-DBA-04] Customer child-record delete checks.
--
-- Rewritten 2026-12-09 for the live HOPE schema (sales.custno,
-- customer.custno). The first version used the archived sale / cust_no
-- names and added a second soft-delete trigger.
--
-- Already in place (20261028090000): hard DELETE and TRUNCATE are blocked on
-- every business table, and customer_bu_check (trg_check_children) stops a
-- soft delete (is_deleted = true) while the row has active child records.
--
-- This migration:
--   1. Makes sales.custno -> customer.custno ON UPDATE / ON DELETE RESTRICT.
--   2. Gives trg_check_children's error SQLSTATE 23503 (foreign_key_violation),
--      which the web app's customer delete route checks for, so the app shows
--      "active sales transactions exist" instead of a generic error. The
--      checks themselves are unchanged and still cover every table.
--   3. Adds customer_has_active_sales(custno), so the app can warn before it
--      tries the delete (service role only).

ALTER TABLE public.sales
    DROP CONSTRAINT IF EXISTS sales_custno_fkey,
    ADD CONSTRAINT sales_custno_fkey
        FOREIGN KEY (custno) REFERENCES public.customer (custno)
        ON UPDATE RESTRICT ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION public.trg_check_children()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_n INT := 0;
BEGIN
    IF NOT (NEW.is_deleted AND NOT OLD.is_deleted) THEN
        RETURN NEW;                                  -- not a soft delete
    END IF;

    CASE TG_TABLE_NAME
        WHEN 'employee' THEN
            SELECT count(*) INTO v_n FROM (
                SELECT 1 FROM jobhistory WHERE empno = OLD.empno AND NOT is_deleted
                UNION ALL
                SELECT 1 FROM sales      WHERE empno = OLD.empno AND NOT is_deleted) c;
        WHEN 'department' THEN
            SELECT count(*) INTO v_n FROM jobhistory
             WHERE deptcode = OLD.deptcode AND NOT is_deleted;
        WHEN 'job' THEN
            SELECT count(*) INTO v_n FROM jobhistory
             WHERE jobcode = OLD.jobcode AND NOT is_deleted;
        WHEN 'customer' THEN
            SELECT count(*) INTO v_n FROM sales
             WHERE custno = OLD.custno AND NOT is_deleted;
        WHEN 'sales' THEN
            SELECT count(*) INTO v_n FROM (
                SELECT 1 FROM salesdetail WHERE transno = OLD.transno AND NOT is_deleted
                UNION ALL
                SELECT 1 FROM payment     WHERE transno = OLD.transno AND NOT is_deleted) c;
        WHEN 'product' THEN
            SELECT count(*) INTO v_n FROM (
                SELECT 1 FROM salesdetail WHERE prodcode = OLD.prodcode AND NOT is_deleted
                UNION ALL
                SELECT 1 FROM pricehist   WHERE prodcode = OLD.prodcode AND NOT is_deleted) c;
        ELSE
            NULL;                                    -- child tables: nothing to check
    END CASE;

    IF v_n > 0 THEN
        RAISE EXCEPTION 'Cannot delete % row: % active related record(s) still exist.', TG_TABLE_NAME, v_n
            USING ERRCODE = '23503';
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.customer_has_active_sales(p_custno text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.sales AS s
        WHERE s.custno = p_custno
          AND NOT s.is_deleted
    );
$$;

REVOKE ALL ON FUNCTION public.customer_has_active_sales(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.customer_has_active_sales(text) TO service_role;
