-- Task: S3-DBA-06 (indexes). Same SQL as supabase/manual/20261208_foreign_key_indexes.sql, which was
-- applied to the live database by hand on 2026-12-08 before it became a migration.
--
-- Applied by hand to the live Supabase project (rhhkyndphgdwlwjlpmbl) on
-- 2026-12-08.
--
-- Indexes on foreign key columns that had none. The soft-delete checks
-- (trg_check_children) search these columns before letting a parent row be
-- marked inactive, e.g. "does any active job history still use this job?".
-- They also speed up joins such as sales by customer or by employee.
-- Columns already covered: jobhistory.empno (primary key), salesdetail.transno
-- (primary key), pricehist.prodcode (pricehist_active_lookup_idx),
-- app_user.empno (app_user_empno_key).


create index if not exists jobhistory_jobcode_idx on public.jobhistory (jobcode);
create index if not exists jobhistory_deptcode_idx on public.jobhistory (deptcode);
create index if not exists sales_custno_idx on public.sales (custno);
create index if not exists sales_empno_idx on public.sales (empno);
create index if not exists salesdetail_prodcode_idx on public.salesdetail (prodcode);
create index if not exists payment_transno_idx on public.payment (transno);
