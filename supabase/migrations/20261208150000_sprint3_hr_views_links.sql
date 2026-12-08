-- Sprint 3 HR assignment query, account/employee link, and indexed FK checks.

-- Keep hard deletes from orphaning HR records. HR screens use soft deletion;
-- immutable identifiers and referenced records remain in place for history.
alter table public.job
  drop constraint if exists job_department_code_fkey;
alter table public.job
  add constraint job_department_code_fkey
  foreign key (department_code) references public.department(department_code)
  on update restrict on delete restrict;

alter table public.employee_job_history
  drop constraint if exists employee_job_history_employee_code_fkey,
  drop constraint if exists employee_job_history_job_code_fkey,
  drop constraint if exists employee_job_history_department_code_fkey;
alter table public.employee_job_history
  add constraint employee_job_history_employee_code_fkey
    foreign key (employee_code) references public.employee(employee_code)
    on update restrict on delete restrict,
  add constraint employee_job_history_job_code_fkey
    foreign key (job_code) references public.job(job_code)
    on update restrict on delete restrict,
  add constraint employee_job_history_department_code_fkey
    foreign key (department_code) references public.department(department_code)
    on update restrict on delete restrict;

-- An application profile may be linked to one HR employee. Unlinked accounts
-- (including non-employee administrators) remain valid.
alter table public.app_user
  add column if not exists employee_code text;
alter table public.app_user
  drop constraint if exists app_user_employee_code_fkey;
alter table public.app_user
  add constraint app_user_employee_code_fkey
  foreign key (employee_code) references public.employee(employee_code)
  on update restrict on delete restrict;
create unique index if not exists app_user_employee_code_unique
  on public.app_user(employee_code)
  where employee_code is not null;

-- Return the latest non-deleted assignment effective today for currently
-- employed employees. Employees without history remain visible with NULL
-- assignment fields; separated employees are intentionally excluded.
create or replace view public.employee_current_job
with (security_invoker = true) as
select
  e.employee_code,
  e.full_name,
  e.hire_date,
  a.job_code,
  j.title as job_title,
  a.department_code,
  d.name as department_name,
  a.effective_date,
  a.salary
from public.employee e
left join lateral (
  select h.job_code, h.department_code, h.effective_date, h.salary
  from public.employee_job_history h
  where h.employee_code = e.employee_code
    and not h.is_deleted
    and h.effective_date <= current_date
  order by h.effective_date desc
  limit 1
) a on true
left join public.job j on j.job_code = a.job_code
left join public.department d on d.department_code = a.department_code
where not e.is_deleted
  and e.separation_date is null;

revoke all on public.employee_current_job from public, anon, authenticated;
grant select on public.employee_current_job to service_role;

-- Support directory ordering and parent delete checks on all HR child keys.
create index if not exists employee_current_name_idx
  on public.employee(full_name, employee_code)
  where not is_deleted and separation_date is null;
create index if not exists job_department_code_idx
  on public.job(department_code);
create index if not exists employee_job_history_job_code_idx
  on public.employee_job_history(job_code);
create index if not exists employee_job_history_department_code_idx
  on public.employee_job_history(department_code);
create index if not exists sale_employee_code_idx
  on public.sale(employee_code);
