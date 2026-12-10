-- Task: row level security for the other tables. Same SQL as supabase/manual/20261208_enable_rls_remaining_tables.sql, which was
-- applied to the live database by hand on 2026-12-08 before it became a migration.
--
-- Turns on Row Level Security for the remaining business tables and the
-- audit log in the live Supabase project:
--   department, job, employee, jobhistory, sales, salesdetail, payment,
--   audit_log
-- (customer, product, and pricehist were done in
-- 20261208_enable_rls_customer_product.sql.)
--
-- After this:
--   * Signed-in users (role authenticated) can read, add, and edit rows in the
--     business tables. There is no DELETE policy; hard deletes are also
--     blocked by the existing *_bd_block triggers.
--   * Requests with only the public key (role anon) see no rows and cannot
--     change anything.
--   * audit_log has no policies at all: only the dashboard/SQL Editor and the
--     service-role key (used by the web app's server code) can read or write
--     it, so users cannot read it through the API or add fake entries.
--   * trg_audit_log now runs as its owner (SECURITY DEFINER) so the audit
--     triggers can still write to audit_log when a signed-in user edits data.
--     The user it records (session_user via audit_user()) is unchanged.
--   * The *_active views run with the caller's permissions
--     (security_invoker), so they no longer bypass RLS.
--
-- Safe to re-run.
--
-- To undo:
--   ALTER TABLE public.<table> DISABLE ROW LEVEL SECURITY;   -- for each table
--   ALTER VIEW public.<table>_active RESET (security_invoker);
--   ALTER FUNCTION public.trg_audit_log() SECURITY INVOKER RESET search_path;


-- Audit trigger: write to audit_log as the function owner.
ALTER FUNCTION public.trg_audit_log() SECURITY DEFINER;
ALTER FUNCTION public.trg_audit_log() SET search_path = public, pg_temp;

ALTER TABLE public.department ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobhistory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salesdetail ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS department_select_signed_in ON public.department;
DROP POLICY IF EXISTS department_insert_signed_in ON public.department;
DROP POLICY IF EXISTS department_update_signed_in ON public.department;
DROP POLICY IF EXISTS job_select_signed_in ON public.job;
DROP POLICY IF EXISTS job_insert_signed_in ON public.job;
DROP POLICY IF EXISTS job_update_signed_in ON public.job;
DROP POLICY IF EXISTS employee_select_signed_in ON public.employee;
DROP POLICY IF EXISTS employee_insert_signed_in ON public.employee;
DROP POLICY IF EXISTS employee_update_signed_in ON public.employee;
DROP POLICY IF EXISTS jobhistory_select_signed_in ON public.jobhistory;
DROP POLICY IF EXISTS jobhistory_insert_signed_in ON public.jobhistory;
DROP POLICY IF EXISTS jobhistory_update_signed_in ON public.jobhistory;
DROP POLICY IF EXISTS sales_select_signed_in ON public.sales;
DROP POLICY IF EXISTS sales_insert_signed_in ON public.sales;
DROP POLICY IF EXISTS sales_update_signed_in ON public.sales;
DROP POLICY IF EXISTS salesdetail_select_signed_in ON public.salesdetail;
DROP POLICY IF EXISTS salesdetail_insert_signed_in ON public.salesdetail;
DROP POLICY IF EXISTS salesdetail_update_signed_in ON public.salesdetail;
DROP POLICY IF EXISTS payment_select_signed_in ON public.payment;
DROP POLICY IF EXISTS payment_insert_signed_in ON public.payment;
DROP POLICY IF EXISTS payment_update_signed_in ON public.payment;

CREATE POLICY department_select_signed_in ON public.department FOR SELECT TO authenticated USING (true);
CREATE POLICY department_insert_signed_in ON public.department FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY department_update_signed_in ON public.department FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY job_select_signed_in ON public.job FOR SELECT TO authenticated USING (true);
CREATE POLICY job_insert_signed_in ON public.job FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY job_update_signed_in ON public.job FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY employee_select_signed_in ON public.employee FOR SELECT TO authenticated USING (true);
CREATE POLICY employee_insert_signed_in ON public.employee FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY employee_update_signed_in ON public.employee FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY jobhistory_select_signed_in ON public.jobhistory FOR SELECT TO authenticated USING (true);
CREATE POLICY jobhistory_insert_signed_in ON public.jobhistory FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY jobhistory_update_signed_in ON public.jobhistory FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY sales_select_signed_in ON public.sales FOR SELECT TO authenticated USING (true);
CREATE POLICY sales_insert_signed_in ON public.sales FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY sales_update_signed_in ON public.sales FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY salesdetail_select_signed_in ON public.salesdetail FOR SELECT TO authenticated USING (true);
CREATE POLICY salesdetail_insert_signed_in ON public.salesdetail FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY salesdetail_update_signed_in ON public.salesdetail FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY payment_select_signed_in ON public.payment FOR SELECT TO authenticated USING (true);
CREATE POLICY payment_insert_signed_in ON public.payment FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY payment_update_signed_in ON public.payment FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

ALTER VIEW public.department_active SET (security_invoker = true);
ALTER VIEW public.job_active SET (security_invoker = true);
ALTER VIEW public.employee_active SET (security_invoker = true);
ALTER VIEW public.jobhistory_active SET (security_invoker = true);
ALTER VIEW public.sales_active SET (security_invoker = true);
ALTER VIEW public.salesdetail_active SET (security_invoker = true);
ALTER VIEW public.payment_active SET (security_invoker = true);
