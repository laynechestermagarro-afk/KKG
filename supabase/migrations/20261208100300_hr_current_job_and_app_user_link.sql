-- Task: S3-DBA-01, S3-DBA-02 and S3-DBA-03. Same SQL as supabase/manual/20261208_hr_current_job_and_app_user_link.sql, which was
-- applied to the live database by hand on 2026-12-08 before it became a migration.
--
-- Applied by hand to the live Supabase project (rhhkyndphgdwlwjlpmbl) on
-- 2026-12-08. The live schema uses empno / jobhistory naming, not the
-- emp_no / job_history naming in supabase/migrations.
--
-- 1. employee_current_job view and employee_jobs_as_of(date) query:
--    each active employee's job and department on a date (today for the
--    view), taken from their latest active job history row on or before
--    that date. Employees with no job yet still appear, with empty job
--    columns.
-- 2. Job history may hold only one row per employee per effective date
--    (previously the key also included jobcode, so two jobs could start on
--    the same day).
-- 3. app_user.empno links a login to an employee record (optional, one
--    login per employee).


-- 2. No duplicate effective dates per employee.
alter table public.jobhistory
    add constraint jobhistory_empno_effdate_key unique (empno, effdate);

-- 1. Job and department as of a date.
create or replace function public.employee_jobs_as_of(p_date date)
returns table (
    empno varchar,
    lastname varchar,
    firstname varchar,
    hiredate date,
    sepdate date,
    effdate date,
    jobcode varchar,
    jobdesc varchar,
    deptcode varchar,
    deptname varchar,
    salary numeric
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
    select e.empno, e.lastname, e.firstname, e.hiredate, e.sepdate,
           h.effdate, h.jobcode, j.jobdesc, h.deptcode, d.deptname, h.salary
    from public.employee e
    left join lateral (
        select jh.effdate, jh.jobcode, jh.deptcode, jh.salary
        from public.jobhistory jh
        where jh.empno = e.empno
          and not jh.is_deleted
          and jh.effdate <= p_date
        order by jh.effdate desc
        limit 1
    ) h on true
    left join public.job j on j.jobcode = h.jobcode
    left join public.department d on d.deptcode = h.deptcode
    where not e.is_deleted
    order by e.lastname, e.firstname, e.empno;
$$;

revoke all on function public.employee_jobs_as_of(date) from public, anon;
grant execute on function public.employee_jobs_as_of(date) to authenticated;

create or replace view public.employee_current_job
with (security_invoker = true)
as
select * from public.employee_jobs_as_of(current_date);

revoke all on public.employee_current_job from anon;
grant select on public.employee_current_job to authenticated;

-- 3. Link a login to an employee.
alter table public.app_user
    add column empno varchar(5);

alter table public.app_user
    add constraint app_user_empno_fkey foreign key (empno)
        references public.employee (empno)
        on update cascade on delete restrict,
    add constraint app_user_empno_key unique (empno);
