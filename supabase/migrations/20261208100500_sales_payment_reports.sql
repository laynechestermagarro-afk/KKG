-- Task: S4-DBA-01, S4-DBA-02 and S4-DBA-03. Same SQL as supabase/manual/20261208_sales_payment_reports.sql, which was
-- applied to the live database by hand on 2026-12-08 before it became a migration.
--
-- Applied by hand to the live Supabase project (rhhkyndphgdwlwjlpmbl) on
-- 2026-12-08.
--
-- Sales and payment queries, and report queries.
--
-- salesdetail stores only a quantity, so a line amount is
-- quantity x the product's price on the sale date (the latest active
-- pricehist row on or before salesdate).
--
-- Views (signed-in users only, RLS applies through security_invoker):
--   salesdetail_amount  one row per active sale line, with price and amount
--   sales_total         one row per active sale, with line count and total
--   payment_balance     one row per active sale: total, paid, balance, due
--                       date (COD = sale date, 30D / 45D = +30 / +45 days)
--                       and status (Paid, Overpaid, Overdue, Due today, Open)
--
-- Report functions (signed-in users only):
--   report_customer_master(include_deleted)
--   report_product_master(include_deleted)         with current price
--   report_employees(include_deleted)              active or all employees,
--                                                  with current job
--   report_employee_job_history(empno, include_deleted)
--   report_top_customers(from, to, top_n)          by sales amount
--   report_top_products(from, to, top_n)           by sales amount
--   report_top_sales(from, to, top_n)              largest sales
-- Dates are inclusive; a null date means no limit. top_n defaults to 10
-- (1 to 1000); ties share a rank, so a tie can return more than top_n rows.


create or replace view public.salesdetail_amount
with (security_invoker = true)
as
select sd.transno, s.salesdate, s.custno, s.empno,
       sd.prodcode, p.description, p.unit, sd.quantity,
       pr.effdate as price_effdate, pr.unitprice,
       round(sd.quantity * pr.unitprice, 2) as amount
from public.salesdetail sd
join public.sales s on s.transno = sd.transno
left join public.product p on p.prodcode = sd.prodcode
left join lateral (
    select ph.effdate, ph.unitprice
    from public.pricehist ph
    where ph.prodcode = sd.prodcode
      and not ph.is_deleted
      and ph.effdate <= s.salesdate
    order by ph.effdate desc
    limit 1
) pr on true
where not sd.is_deleted
  and not s.is_deleted;

create or replace view public.sales_total
with (security_invoker = true)
as
select s.transno, s.salesdate, s.custno, c.custname, s.empno,
       concat_ws(' ', e.firstname, e.lastname) as empname,
       count(a.prodcode) as line_count,
       coalesce(sum(a.quantity), 0) as total_quantity,
       coalesce(sum(a.amount), 0) as total_amount,
       count(a.prodcode) filter (where a.unitprice is null) as unpriced_lines
from public.sales s
left join public.customer c on c.custno = s.custno
left join public.employee e on e.empno = s.empno
left join public.salesdetail_amount a on a.transno = s.transno
where not s.is_deleted
group by s.transno, s.salesdate, s.custno, c.custname, s.empno, e.firstname, e.lastname;

create or replace view public.payment_balance
with (security_invoker = true)
as
select t.transno, t.salesdate, t.custno, t.custname, c.payterm,
       d.due_date, t.total_amount,
       coalesce(p.amount_paid, 0) as amount_paid,
       d.balance,
       coalesce(p.payment_count, 0) as payment_count,
       p.last_paydate,
       case
           when d.balance < 0 then 'Overpaid'
           when d.balance = 0 then 'Paid'
           when current_date > d.due_date then 'Overdue'
           when current_date = d.due_date then 'Due today'
           else 'Open'
       end as status
from public.sales_total t
left join public.customer c on c.custno = t.custno
left join (
    select pm.transno, sum(pm.amount) as amount_paid,
           count(*) as payment_count, max(pm.paydate) as last_paydate
    from public.payment pm
    where not pm.is_deleted
    group by pm.transno
) p on p.transno = t.transno
cross join lateral (
    select t.salesdate + case c.payterm when '30D' then 30 when '45D' then 45 else 0 end as due_date,
           t.total_amount - coalesce(p.amount_paid, 0) as balance
) d;

create or replace function public.report_customer_master(p_include_deleted boolean default false)
returns table (custno text, custname text, address text, payterm text, status text, stamp text)
language sql stable security invoker set search_path = public, pg_temp
as $$
    select c.custno::text, c.custname::text, c.address::text, c.payterm::text,
           case when c.is_deleted then 'Inactive' else 'Active' end, c.stamp::text
    from public.customer c
    where p_include_deleted or not c.is_deleted
    order by c.custno;
$$;

create or replace function public.report_product_master(p_include_deleted boolean default false)
returns table (prodcode text, description text, unit text, current_price numeric, price_effdate date, status text, stamp text)
language sql stable security invoker set search_path = public, pg_temp
as $$
    select p.prodcode::text, p.description::text, p.unit::text, pr.unitprice, pr.effdate,
           case when p.is_deleted then 'Inactive' else 'Active' end, p.stamp::text
    from public.product p
    left join lateral (
        select ph.effdate, ph.unitprice
        from public.pricehist ph
        where ph.prodcode = p.prodcode
          and not ph.is_deleted
          and ph.effdate <= current_date
        order by ph.effdate desc
        limit 1
    ) pr on true
    where p_include_deleted or not p.is_deleted
    order by p.prodcode;
$$;

create or replace function public.report_employees(p_include_deleted boolean default false)
returns table (empno text, lastname text, firstname text, gender text, birthdate date, hiredate date, sepdate date,
               jobcode text, jobdesc text, deptcode text, deptname text, salary numeric, job_effdate date, status text)
language sql stable security invoker set search_path = public, pg_temp
as $$
    select e.empno::text, e.lastname::text, e.firstname::text, e.gender::text, e.birthdate, e.hiredate, e.sepdate,
           h.jobcode::text, j.jobdesc::text, h.deptcode::text, d.deptname::text, h.salary, h.effdate,
           case when e.is_deleted then 'Inactive' when e.sepdate is not null and e.sepdate <= current_date then 'Separated' else 'Active' end
    from public.employee e
    left join lateral (
        select jh.effdate, jh.jobcode, jh.deptcode, jh.salary
        from public.jobhistory jh
        where jh.empno = e.empno
          and not jh.is_deleted
          and jh.effdate <= current_date
        order by jh.effdate desc
        limit 1
    ) h on true
    left join public.job j on j.jobcode = h.jobcode
    left join public.department d on d.deptcode = h.deptcode
    where p_include_deleted or not e.is_deleted
    order by e.lastname, e.firstname, e.empno;
$$;

create or replace function public.report_employee_job_history(p_empno text default null, p_include_deleted boolean default false)
returns table (empno text, lastname text, firstname text, effdate date, jobcode text, jobdesc text,
               deptcode text, deptname text, salary numeric, status text)
language sql stable security invoker set search_path = public, pg_temp
as $$
    select e.empno::text, e.lastname::text, e.firstname::text, jh.effdate, jh.jobcode::text, j.jobdesc::text,
           jh.deptcode::text, d.deptname::text, jh.salary,
           case when jh.is_deleted then 'Inactive' else 'Active' end
    from public.jobhistory jh
    join public.employee e on e.empno = jh.empno
    left join public.job j on j.jobcode = jh.jobcode
    left join public.department d on d.deptcode = jh.deptcode
    where (p_empno is null or jh.empno = p_empno)
      and (p_include_deleted or (not jh.is_deleted and not e.is_deleted))
    order by e.lastname, e.firstname, e.empno, jh.effdate;
$$;

create or replace function public.report_top_customers(p_from date default null, p_to date default null, p_top_n integer default 10)
returns table (sales_rank bigint, custno text, custname text, sales_count bigint, total_amount numeric)
language sql stable security invoker set search_path = public, pg_temp
as $$
    select x.sales_rank, x.custno, x.custname, x.sales_count, x.total_amount
    from (
        select rank() over (order by sum(t.total_amount) desc) as sales_rank,
               t.custno::text as custno, max(t.custname)::text as custname,
               count(*) as sales_count, sum(t.total_amount) as total_amount
        from public.sales_total t
        where (p_from is null or t.salesdate >= p_from)
          and (p_to is null or t.salesdate <= p_to)
        group by t.custno
    ) x
    where x.sales_rank <= greatest(1, least(coalesce(p_top_n, 10), 1000))
    order by x.sales_rank, x.custno;
$$;

create or replace function public.report_top_products(p_from date default null, p_to date default null, p_top_n integer default 10)
returns table (sales_rank bigint, prodcode text, description text, unit text, total_quantity numeric, total_amount numeric, sales_count bigint)
language sql stable security invoker set search_path = public, pg_temp
as $$
    select x.sales_rank, x.prodcode, x.description, x.unit, x.total_quantity, x.total_amount, x.sales_count
    from (
        select rank() over (order by coalesce(sum(a.amount), 0) desc) as sales_rank,
               a.prodcode::text as prodcode, max(a.description)::text as description, max(a.unit)::text as unit,
               sum(a.quantity) as total_quantity, coalesce(sum(a.amount), 0) as total_amount,
               count(distinct a.transno) as sales_count
        from public.salesdetail_amount a
        where (p_from is null or a.salesdate >= p_from)
          and (p_to is null or a.salesdate <= p_to)
        group by a.prodcode
    ) x
    where x.sales_rank <= greatest(1, least(coalesce(p_top_n, 10), 1000))
    order by x.sales_rank, x.prodcode;
$$;

create or replace function public.report_top_sales(p_from date default null, p_to date default null, p_top_n integer default 10)
returns table (sales_rank bigint, transno text, salesdate date, custno text, custname text, empno text, empname text,
               line_count bigint, total_amount numeric)
language sql stable security invoker set search_path = public, pg_temp
as $$
    select x.sales_rank, x.transno, x.salesdate, x.custno, x.custname, x.empno, x.empname, x.line_count, x.total_amount
    from (
        select rank() over (order by t.total_amount desc) as sales_rank,
               t.transno::text as transno, t.salesdate, t.custno::text as custno, t.custname::text as custname,
               t.empno::text as empno, t.empname, t.line_count, t.total_amount
        from public.sales_total t
        where (p_from is null or t.salesdate >= p_from)
          and (p_to is null or t.salesdate <= p_to)
    ) x
    where x.sales_rank <= greatest(1, least(coalesce(p_top_n, 10), 1000))
    order by x.sales_rank, x.transno;
$$;

revoke all on public.salesdetail_amount, public.sales_total, public.payment_balance from anon;
grant select on public.salesdetail_amount, public.sales_total, public.payment_balance to authenticated;

revoke all on function public.report_customer_master(boolean) from public, anon;
revoke all on function public.report_product_master(boolean) from public, anon;
revoke all on function public.report_employees(boolean) from public, anon;
revoke all on function public.report_employee_job_history(text, boolean) from public, anon;
revoke all on function public.report_top_customers(date, date, integer) from public, anon;
revoke all on function public.report_top_products(date, date, integer) from public, anon;
revoke all on function public.report_top_sales(date, date, integer) from public, anon;

grant execute on function public.report_customer_master(boolean) to authenticated;
grant execute on function public.report_product_master(boolean) to authenticated;
grant execute on function public.report_employees(boolean) to authenticated;
grant execute on function public.report_employee_job_history(text, boolean) to authenticated;
grant execute on function public.report_top_customers(date, date, integer) to authenticated;
grant execute on function public.report_top_products(date, date, integer) to authenticated;
grant execute on function public.report_top_sales(date, date, integer) to authenticated;
