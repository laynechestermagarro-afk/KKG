-- Task: S4-DBA-06. Same SQL as supabase/manual/20261208_final_review_fixes.sql, which was
-- applied to the live database by hand on 2026-12-08 before it became a migration.
--
-- Applied by hand to the live Supabase project (rhhkyndphgdwlwjlpmbl) on
-- 2026-12-08, as part of the final database review.
--
-- 1. Security Advisor "Function Search Path Mutable": pin search_path on the
--    stamp/audit/trigger helpers (they use unqualified public table names).
-- 2. Security Advisor "SECURITY DEFINER function executable by anon /
--    authenticated": trg_audit_log() is only meant to run as a trigger.
--    Triggers still fire without EXECUTE privilege on the function.
-- 3. Required columns that allowed NULL now require a value, and payments
--    must be greater than 0 (all existing rows already comply; the whole
--    script rolls back if any row does not).


alter function public.audit_user() set search_path = public, pg_temp;
alter function public.audit_stamp(text) set search_path = public, pg_temp;
alter function public.trg_set_stamp() set search_path = public, pg_temp;
alter function public.trg_block_hard_delete() set search_path = public, pg_temp;
alter function public.trg_protect_audit_log() set search_path = public, pg_temp;
alter function public.trg_check_children() set search_path = public, pg_temp;

revoke execute on function public.trg_audit_log() from public, anon, authenticated;

alter table public.customer alter column custname set not null;
alter table public.product alter column description set not null, alter column unit set not null;
alter table public.pricehist alter column unitprice set not null;
alter table public.employee alter column lastname set not null, alter column firstname set not null, alter column hiredate set not null;
alter table public.job alter column jobdesc set not null;
alter table public.department alter column deptname set not null;
alter table public.jobhistory alter column salary set not null;
alter table public.sales alter column salesdate set not null, alter column custno set not null, alter column empno set not null;
alter table public.salesdetail alter column quantity set not null;
alter table public.payment alter column paydate set not null, alter column amount set not null, alter column transno set not null;

alter table public.payment add constraint payment_amount_ck check (amount > 0);
