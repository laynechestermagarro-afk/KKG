-- Sprint 4 database queries, authoritative balances, report filters, and delete rules.

-- Use explicit RESTRICT semantics for transaction children. Sales are soft-deleted
-- by the app; physical deletion must not orphan line items or payments.
alter table public.sale_detail
  drop constraint if exists sale_detail_sale_no_fkey;
alter table public.sale_detail
  add constraint sale_detail_sale_no_fkey
  foreign key (sale_no) references public.sale(sale_no)
  on update restrict on delete restrict;
alter table public.payment
  drop constraint if exists payment_sale_no_fkey;
alter table public.payment
  add constraint payment_sale_no_fkey
  foreign key (sale_no) references public.sale(sale_no)
  on update restrict on delete restrict;
create index if not exists audit_log_entity_created_at_idx
  on public.audit_log(entity, created_at desc);
create index if not exists audit_log_action_created_at_idx
  on public.audit_log(action, created_at desc);

-- Line amounts are generated from quantity and unit price. The totals view
-- recalculates transaction totals from those rows, avoiding stale cached totals.
create or replace view public.sale_line_amounts
with (security_invoker = true) as
select
  detail.id as detail_id,
  detail.sale_no,
  sale.sale_date,
  sale.cust_no,
  sale.employee_code,
  detail.prod_code,
  product.description as product_description,
  detail.quantity,
  detail.unit_price,
  detail.line_total,
  sale.is_deleted as sale_is_deleted
from public.sale_detail as detail
join public.sale as sale on sale.sale_no = detail.sale_no
join public.product as product on product.prod_code = detail.prod_code;

create or replace view public.sale_totals
with (security_invoker = true) as
with line_totals as (
  select sale_no, sum(line_total)::numeric(12,2) as total
  from public.sale_detail group by sale_no
), payment_totals as (
  select sale_no, sum(amount)::numeric(12,2) as paid_total
  from public.payment group by sale_no
)
select sale.sale_no, sale.cust_no, sale.employee_code, sale.sale_date,
       sale.is_deleted, sale.total as stored_total,
       coalesce(line_totals.total, 0)::numeric(12,2) as total,
       coalesce(payment_totals.paid_total, 0)::numeric(12,2) as paid_total,
       (coalesce(line_totals.total, 0) - coalesce(payment_totals.paid_total, 0))::numeric(12,2) as balance
from public.sale as sale
left join line_totals on line_totals.sale_no = sale.sale_no
left join payment_totals on payment_totals.sale_no = sale.sale_no;

-- Aggregate payments and line items separately to prevent the many-to-many
-- join from multiplying either amount.
create or replace view public.sale_balance
with (security_invoker = true) as
with line_totals as (
  select sale_no, sum(line_total)::numeric(12,2) as total
  from public.sale_detail group by sale_no
), payment_totals as (
  select sale_no, sum(amount)::numeric(12,2) as paid_total
  from public.payment group by sale_no
)
select sale.sale_no, sale.cust_no, customer.cust_name,
       sale.employee_code, employee.full_name as salesperson,
       sale.sale_date, sale.is_deleted,
       coalesce(line_totals.total, 0)::numeric(12,2) as total,
       coalesce(payment_totals.paid_total, 0)::numeric(12,2) as paid_total,
       (coalesce(line_totals.total, 0) - coalesce(payment_totals.paid_total, 0))::numeric(12,2) as balance
from public.sale as sale
join public.customer as customer on customer.cust_no = sale.cust_no
join public.employee as employee on employee.employee_code = sale.employee_code
left join line_totals on line_totals.sale_no = sale.sale_no
left join payment_totals on payment_totals.sale_no = sale.sale_no;

create or replace view public.product_master_list
with (security_invoker = true) as
select product.prod_code, product.description, product.unit,
       price.unit_price as current_price, price.eff_date as price_eff_date
from public.product as product
left join lateral (
  select price_hist.unit_price, price_hist.eff_date
  from public.price_hist as price_hist
  where price_hist.prod_code = product.prod_code
    and not price_hist.is_deleted
    and price_hist.eff_date <= current_date
  order by price_hist.eff_date desc
  limit 1
) as price on true
where not product.is_deleted;

create or replace view public.all_employees_report
with (security_invoker = true) as
select employee.employee_code, employee.full_name, employee.hire_date,
       employee.separation_date, assignment.job_code, assignment.job_title,
       assignment.department_code, assignment.department_name,
       assignment.effective_date, assignment.salary
from public.employee as employee
left join lateral (
  select history.job_code, job.title as job_title,
         history.department_code, department.name as department_name,
         history.effective_date, history.salary
  from public.employee_job_history as history
  join public.job as job on job.job_code = history.job_code
  join public.department as department on department.department_code = history.department_code
  where history.employee_code = employee.employee_code
    and not history.is_deleted
    and history.effective_date <= current_date
  order by history.effective_date desc
  limit 1
) as assignment on true
where not employee.is_deleted;

create or replace view public.active_employees_report
with (security_invoker = true) as
select * from public.all_employees_report
where separation_date is null;

create or replace view public.employee_job_history_report
with (security_invoker = true) as
select history.id, history.employee_code, employee.full_name as employee_name,
       history.effective_date, history.job_code, job.title as job_title,
       history.department_code, department.name as department_name,
       history.salary
from public.employee_job_history as history
join public.employee as employee on employee.employee_code = history.employee_code
join public.job as job on job.job_code = history.job_code
join public.department as department on department.department_code = history.department_code
where not history.is_deleted and not employee.is_deleted;

revoke all on public.sale_line_amounts, public.sale_totals, public.sale_balance,
  public.product_master_list, public.active_employees_report,
  public.all_employees_report, public.employee_job_history_report
  from public, anon, authenticated;
grant select on public.sale_line_amounts, public.sale_totals, public.sale_balance,
  public.product_master_list, public.active_employees_report,
  public.all_employees_report, public.employee_job_history_report to service_role;

-- Top reports use computed line totals rather than the cached sale.total column.
create or replace function public.report_top_customers(p_from date,p_to date,p_limit integer)
returns table(code text,name text,total numeric,transactions bigint)
language sql stable security definer set search_path=''
as $$
  select sale.cust_no, customer.cust_name, sum(totals.total), count(*)
  from public.sale as sale
  join public.customer as customer on customer.cust_no = sale.cust_no
  join public.sale_totals as totals on totals.sale_no = sale.sale_no
  where not sale.is_deleted and sale.sale_date between p_from and p_to
    and p_from is not null and p_to is not null and p_from <= p_to
  group by sale.cust_no, customer.cust_name
  order by sum(totals.total) desc, customer.cust_name
  limit greatest(1, least(coalesce(p_limit, 10), 100));
$$;

create or replace function public.report_top_products(p_from date,p_to date,p_limit integer)
returns table(code text,name text,quantity numeric,total numeric)
language sql stable security definer set search_path=''
as $$
  select detail.prod_code, product.description, sum(detail.quantity), sum(detail.line_total)
  from public.sale_detail as detail
  join public.sale as sale on sale.sale_no = detail.sale_no
  join public.product as product on product.prod_code = detail.prod_code
  where not sale.is_deleted and sale.sale_date between p_from and p_to
    and p_from is not null and p_to is not null and p_from <= p_to
  group by detail.prod_code, product.description
  order by sum(detail.line_total) desc, product.description
  limit greatest(1, least(coalesce(p_limit, 10), 100));
$$;

create or replace function public.report_top_sales(p_from date,p_to date,p_limit integer)
returns table(sale_no text,sale_date date,cust_no text,customer_name text,total numeric)
language sql stable security definer set search_path=''
as $$
  select sale.sale_no, sale.sale_date, sale.cust_no, customer.cust_name, totals.total
  from public.sale as sale
  join public.customer as customer on customer.cust_no = sale.cust_no
  join public.sale_totals as totals on totals.sale_no = sale.sale_no
  where not sale.is_deleted and sale.sale_date between p_from and p_to
    and p_from is not null and p_to is not null and p_from <= p_to
  order by totals.total desc, sale.sale_date desc, sale.sale_no
  limit greatest(1, least(coalesce(p_limit, 10), 100));
$$;
revoke all on function public.report_top_customers(date,date,integer),
  public.report_top_products(date,date,integer), public.report_top_sales(date,date,integer)
  from public, anon, authenticated;
grant execute on function public.report_top_customers(date,date,integer),
  public.report_top_products(date,date,integer), public.report_top_sales(date,date,integer)
  to service_role;

-- Filter audit events in PostgreSQL before pagination; q searches actor and
-- event fields, while action/entity/user/date filters remain independently usable.
create or replace function public.search_audit_log(
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_user_id uuid default null,
  p_entity text default null,
  p_action text default null,
  p_search text default null,
  p_limit integer default 200,
  p_offset integer default 0
)
returns table(id bigint,user_id uuid,actor_email text,actor_name text,
              created_at timestamptz,action text,entity text,entity_id text,details jsonb)
language sql stable security definer set search_path=''
as $$
  select log.id, log.user_id, app_user.email, app_user.full_name,
         log.created_at, log.action, log.entity, log.entity_id, log.details
  from public.audit_log as log
  left join public.app_user as app_user on app_user.id = log.user_id
  where (p_from is null or log.created_at >= p_from)
    and (p_to is null or log.created_at < p_to)
    and (p_user_id is null or log.user_id = p_user_id)
    and (nullif(btrim(p_entity), '') is null or log.entity = p_entity)
    and (nullif(btrim(p_action), '') is null or log.action = p_action)
    and (nullif(btrim(p_search), '') is null or concat_ws(' ', app_user.email,
         app_user.full_name, log.action, log.entity, log.entity_id, log.details::text)
         ilike '%' || btrim(p_search) || '%')
  order by log.created_at desc, log.id desc
  limit greatest(1, least(coalesce(p_limit, 200), 1000))
  offset greatest(coalesce(p_offset, 0), 0);
$$;
revoke all on function public.search_audit_log(timestamptz,timestamptz,uuid,text,text,text,integer,integer)
  from public, anon, authenticated;
grant execute on function public.search_audit_log(timestamptz,timestamptz,uuid,text,text,text,integer,integer)
  to service_role;

-- Payment eligibility and returned balance are based on current line items.
create or replace function public.record_sale_payment(p_actor uuid,p_sale_no text,p_date date,p_method text,p_reference text,p_amount numeric)
returns table(payment_no text,balance numeric)
language plpgsql security definer set search_path=''
as $$
declare v_sale public.sale%rowtype; v_paid numeric(12,2); v_total numeric(12,2); v_payment_no text;
begin
  select * into v_sale from public.sale where sale.sale_no=p_sale_no and not sale.is_deleted for update;
  if not found then raise exception 'Active sale not found'; end if;
  if p_amount is null or p_amount<=0 or round(p_amount,2)<>p_amount then
    raise exception 'Payment must be positive with no more than two decimals';
  end if;
  select coalesce(sum(detail.line_total),0) into v_total
    from public.sale_detail as detail where detail.sale_no=p_sale_no;
  select coalesce(sum(payment.amount),0) into v_paid
    from public.payment as payment where payment.sale_no=p_sale_no;
  if p_amount>v_total-v_paid then raise exception 'Payment exceeds outstanding balance'; end if;
  v_payment_no := 'PAY-' || lpad(nextval('public.payment_number_seq')::text,3,'0');
  insert into public.payment(payment_no,sale_no,payment_date,method,reference,amount,created_by,stamp)
  values(v_payment_no,p_sale_no,p_date,p_method,coalesce(p_reference,''),p_amount,p_actor,'RECORDED '||now()::text);
  insert into public.audit_log(user_id,action,entity,entity_id,details)
  values(p_actor,'INSERT','payment',v_payment_no,jsonb_build_object('sale',p_sale_no,'amount',p_amount));
  return query select v_payment_no,v_total-v_paid-p_amount;
end $$;
revoke all on function public.record_sale_payment(uuid,text,date,text,text,numeric) from public,anon,authenticated;
grant execute on function public.record_sale_payment(uuid,text,date,text,text,numeric) to service_role;
