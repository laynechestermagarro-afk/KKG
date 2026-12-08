-- Sprint 4 sales, payments, and report data.
create table if not exists public.department (
  department_code text primary key,
  name text not null,
  description text not null default '',
  is_deleted boolean not null default false,
  stamp text,
  created_at timestamptz not null default now()
);
create table if not exists public.job (
  job_code text primary key,
  title text not null,
  department_code text not null references public.department(department_code),
  description text not null default '',
  is_deleted boolean not null default false,
  stamp text,
  created_at timestamptz not null default now()
);
create table if not exists public.employee (
  employee_code text primary key,
  full_name text not null,
  hire_date date not null,
  separation_date date,
  is_deleted boolean not null default false,
  stamp text,
  created_at timestamptz not null default now()
);
create table if not exists public.employee_job_history (
  id bigint generated always as identity primary key,
  employee_code text not null references public.employee(employee_code),
  job_code text not null references public.job(job_code),
  department_code text not null references public.department(department_code),
  effective_date date not null,
  salary numeric(12,2) not null check (salary >= 0),
  is_deleted boolean not null default false,
  stamp text,
  created_at timestamptz not null default now(),
  unique(employee_code, effective_date)
);

insert into public.department(department_code,name) values
 ('D-001','Engineering'),('D-002','Sales'),('D-003','Finance'),('D-004','Human Resources')
on conflict do nothing;
insert into public.job(job_code,title,department_code) values
 ('J-001','Junior Developer','D-001'),('J-002','Software Engineer','D-001'),
 ('J-003','Sales Executive','D-002'),('J-004','Accountant','D-003'),('J-005','HR Manager','D-004')
on conflict do nothing;
insert into public.employee(employee_code,full_name,hire_date,separation_date) values
 ('E-001','Juan Reyes','2021-04-19',null),('E-002','Maria Santos','2022-08-01',null),
 ('E-003','Lea Cruz','2023-02-13',null),('E-004','García','2020-06-15','2025-12-31')
on conflict do nothing;
insert into public.employee_job_history(employee_code,job_code,department_code,effective_date,salary) values
 ('E-001','J-001','D-001','2021-04-19',52000),('E-001','J-002','D-001','2023-02-01',72000),
 ('E-001','J-002','D-001','2025-01-01',84000),('E-002','J-003','D-002','2022-08-01',58000),
 ('E-003','J-004','D-003','2023-02-13',61000),('E-004','J-005','D-004','2020-06-15',70000)
on conflict do nothing;

create sequence if not exists public.sale_number_seq;
create sequence if not exists public.payment_number_seq;
create table if not exists public.sale (
  sale_no text primary key,
  cust_no text not null references public.customer(cust_no) on update restrict on delete restrict,
  employee_code text not null references public.employee(employee_code) on update restrict on delete restrict,
  sale_date date not null,
  total numeric(12,2) not null default 0 check(total >= 0),
  is_deleted boolean not null default false,
  stamp text,
  created_by uuid not null references public.app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.sale_detail (
  id bigint generated always as identity primary key,
  sale_no text not null references public.sale(sale_no) on update restrict on delete restrict,
  prod_code text not null references public.product(prod_code) on update restrict on delete restrict,
  quantity numeric(12,3) not null check(quantity > 0),
  unit_price numeric(12,2) not null check(unit_price > 0),
  line_total numeric(12,2) generated always as (round(quantity * unit_price, 2)) stored,
  created_at timestamptz not null default now()
);
create table if not exists public.payment (
  payment_no text primary key,
  sale_no text not null references public.sale(sale_no) on update restrict on delete restrict,
  payment_date date not null,
  method text not null check(method in ('Cash','Bank transfer','Card','Check')),
  reference text not null default '',
  amount numeric(12,2) not null check(amount > 0),
  stamp text,
  created_by uuid not null references public.app_user(id),
  created_at timestamptz not null default now()
);
create index if not exists sale_date_idx on public.sale(sale_date desc) where is_deleted = false;
create index if not exists sale_customer_idx on public.sale(cust_no) where is_deleted = false;
create index if not exists sale_detail_sale_idx on public.sale_detail(sale_no);
create index if not exists payment_sale_idx on public.payment(sale_no, payment_date);
create index if not exists employee_job_history_date_idx on public.employee_job_history(employee_code,effective_date desc);
create trigger sale_set_updated_at before update on public.sale for each row execute function public.set_updated_at();

alter table public.department enable row level security;
alter table public.job enable row level security;
alter table public.employee enable row level security;
alter table public.employee_job_history enable row level security;
alter table public.sale enable row level security;
alter table public.sale_detail enable row level security;
alter table public.payment enable row level security;
grant all on public.department,public.job,public.employee,public.employee_job_history,public.sale,public.sale_detail,public.payment to service_role;
grant usage,select on all sequences in schema public to service_role;

create or replace function public.create_sale_with_details(p_actor uuid,p_cust_no text,p_employee_code text,p_sale_date date,p_lines jsonb)
returns table(sale_no text,total numeric)
language plpgsql security definer set search_path=''
as $$
declare v_sale_no text; v_line jsonb; v_product public.product%rowtype; v_price numeric(12,2); v_qty numeric(12,3); v_total numeric(12,2):=0;
begin
  if not exists(select 1 from public.customer c where c.cust_no=p_cust_no and not c.is_deleted) then raise exception 'Active customer required'; end if;
  if not exists(select 1 from public.employee e where e.employee_code=p_employee_code and not e.is_deleted and e.separation_date is null) then raise exception 'Active salesperson required'; end if;
  if jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)=0 then raise exception 'At least one line item is required'; end if;
  v_sale_no := 'T-' || lpad(nextval('public.sale_number_seq')::text,3,'0');
  insert into public.sale(sale_no,cust_no,employee_code,sale_date,created_by,stamp) values(v_sale_no,p_cust_no,p_employee_code,p_sale_date,p_actor,'CREATED '||now()::text);
  for v_line in select * from jsonb_array_elements(p_lines) loop
    v_qty := (v_line->>'quantity')::numeric;
    select * into v_product from public.product where prod_code=v_line->>'prod_code' and not is_deleted;
    if not found or v_qty<=0 then raise exception 'Invalid active product or quantity'; end if;
    select ph.unit_price into v_price from public.price_hist ph where ph.prod_code=v_product.prod_code and ph.eff_date<=p_sale_date and not ph.is_deleted order by ph.eff_date desc limit 1;
    if v_price is null then raise exception 'No effective price for product %',v_product.prod_code; end if;
    insert into public.sale_detail(sale_no,prod_code,quantity,unit_price) values(v_sale_no,v_product.prod_code,v_qty,v_price);
    v_total := v_total + round(v_qty*v_price,2);
  end loop;
  update public.sale s set total=v_total where s.sale_no=v_sale_no;
  insert into public.audit_log(user_id,action,entity,entity_id,details) values(p_actor,'INSERT','sale',v_sale_no,jsonb_build_object('customer',p_cust_no,'salesperson',p_employee_code,'total',v_total));
  return query select v_sale_no,v_total;
end $$;
revoke all on function public.create_sale_with_details(uuid,text,text,date,jsonb) from public,anon,authenticated;
grant execute on function public.create_sale_with_details(uuid,text,text,date,jsonb) to service_role;

-- Line changes lock the parent transaction and preserve the invariant that the
-- sale total is never reduced below payments already received.
create or replace function public.mutate_sale_detail(p_actor uuid,p_action text,p_sale_no text,p_detail_id bigint,p_prod_code text,p_quantity numeric)
returns table(detail_id bigint,total numeric)
language plpgsql security definer set search_path=''
as $$
declare v_sale public.sale%rowtype; v_price numeric(12,2); v_id bigint; v_total numeric(12,2); v_paid numeric(12,2);
begin
  select * into v_sale from public.sale where sale.sale_no=p_sale_no and not sale.is_deleted for update;
  if not found then raise exception 'Active sale not found'; end if;
  if p_action='delete' then
    delete from public.sale_detail where id=p_detail_id and sale_no=p_sale_no returning id into v_id;
    if v_id is null then raise exception 'Sale detail not found'; end if;
    if not exists(select 1 from public.sale_detail where sale_no=p_sale_no) then raise exception 'A sale must retain at least one line item'; end if;
  elsif p_action in ('add','edit') then
    if p_quantity is null or p_quantity<=0 then raise exception 'Quantity must be positive'; end if;
    if not exists(select 1 from public.product where prod_code=p_prod_code and not is_deleted) then raise exception 'Active product required'; end if;
    select ph.unit_price into v_price from public.price_hist ph where ph.prod_code=p_prod_code and ph.eff_date<=v_sale.sale_date and not ph.is_deleted order by ph.eff_date desc limit 1;
    if v_price is null then raise exception 'No effective price'; end if;
    if p_action='add' then
      insert into public.sale_detail(sale_no,prod_code,quantity,unit_price) values(p_sale_no,p_prod_code,p_quantity,v_price) returning id into v_id;
    else
      update public.sale_detail set prod_code=p_prod_code,quantity=p_quantity,unit_price=v_price where id=p_detail_id and sale_no=p_sale_no returning id into v_id;
      if v_id is null then raise exception 'Sale detail not found'; end if;
    end if;
  else raise exception 'Invalid detail action'; end if;
  select coalesce(sum(line_total),0) into v_total from public.sale_detail where sale_no=p_sale_no;
  select coalesce(sum(amount),0) into v_paid from public.payment where sale_no=p_sale_no;
  if v_total<v_paid then raise exception 'Sale total cannot be lower than payments received'; end if;
  update public.sale set total=v_total,stamp='UPDATED '||now()::text where sale_no=p_sale_no;
  insert into public.audit_log(user_id,action,entity,entity_id,details) values(p_actor,case when p_action='add' then 'INSERT' when p_action='edit' then 'UPDATE' else 'DELETE' end,'sale_detail',coalesce(v_id,p_detail_id)::text,jsonb_build_object('sale_no',p_sale_no,'action',p_action,'total',v_total));
  return query select coalesce(v_id,p_detail_id),v_total;
end $$;
revoke all on function public.mutate_sale_detail(uuid,text,text,bigint,text,numeric) from public,anon,authenticated;
grant execute on function public.mutate_sale_detail(uuid,text,text,bigint,text,numeric) to service_role;

create or replace function public.set_sale_deleted(p_actor uuid,p_sale_no text,p_deleted boolean,p_actor_name text)
returns table(sale_no text,is_deleted boolean,stamp text)
language plpgsql security definer set search_path=''
as $$
declare v_stamp text; v_sale_no text; v_is_deleted boolean; v_updated_stamp text;
begin
  v_stamp := case when p_deleted then 'DELETED ' else 'RESTORED ' end || p_actor_name || ' ' || now()::text;
  update public.sale set is_deleted=p_deleted,stamp=v_stamp where sale.sale_no=p_sale_no returning sale.sale_no,sale.is_deleted,sale.stamp into v_sale_no,v_is_deleted,v_updated_stamp;
  if not found then raise exception 'Sale not found'; end if;
  insert into public.audit_log(user_id,action,entity,entity_id,details) values(p_actor,case when p_deleted then 'DELETE' else 'RESTORE' end,'sale',p_sale_no,jsonb_build_object('is_deleted',p_deleted));
  return query select v_sale_no,v_is_deleted,v_updated_stamp;
end $$;
revoke all on function public.set_sale_deleted(uuid,text,boolean,text) from public,anon,authenticated;
grant execute on function public.set_sale_deleted(uuid,text,boolean,text) to service_role;

create or replace function public.report_top_customers(p_from date,p_to date,p_limit integer)
returns table(code text,name text,total numeric,transactions bigint)
language sql stable security definer set search_path=''
as $$
  select s.cust_no,c.cust_name,sum(s.total),count(*)
  from public.sale s join public.customer c on c.cust_no=s.cust_no
  where not s.is_deleted and s.sale_date between p_from and p_to
  group by s.cust_no,c.cust_name order by sum(s.total) desc,c.cust_name limit greatest(1,least(p_limit,100));
$$;
create or replace function public.report_top_products(p_from date,p_to date,p_limit integer)
returns table(code text,name text,quantity numeric,total numeric)
language sql stable security definer set search_path=''
as $$
  select d.prod_code,p.description,sum(d.quantity),sum(d.line_total)
  from public.sale_detail d join public.sale s on s.sale_no=d.sale_no join public.product p on p.prod_code=d.prod_code
  where not s.is_deleted and s.sale_date between p_from and p_to
  group by d.prod_code,p.description order by sum(d.line_total) desc,p.description limit greatest(1,least(p_limit,100));
$$;
create or replace function public.report_top_sales(p_from date,p_to date,p_limit integer)
returns table(sale_no text,sale_date date,cust_no text,customer_name text,total numeric)
language sql stable security definer set search_path=''
as $$
  select s.sale_no,s.sale_date,s.cust_no,c.cust_name,s.total
  from public.sale s join public.customer c on c.cust_no=s.cust_no
  where not s.is_deleted and s.sale_date between p_from and p_to
  order by s.total desc,s.sale_date desc,s.sale_no limit greatest(1,least(p_limit,100));
$$;
revoke all on function public.report_top_customers(date,date,integer),public.report_top_products(date,date,integer),public.report_top_sales(date,date,integer) from public,anon,authenticated;
grant execute on function public.report_top_customers(date,date,integer),public.report_top_products(date,date,integer),public.report_top_sales(date,date,integer) to service_role;

create or replace function public.record_sale_payment(p_actor uuid,p_sale_no text,p_date date,p_method text,p_reference text,p_amount numeric)
returns table(payment_no text,balance numeric)
language plpgsql security definer set search_path=''
as $$
declare v_sale public.sale%rowtype; v_paid numeric(12,2); v_payment_no text;
begin
  select * into v_sale from public.sale where sale.sale_no=p_sale_no and not sale.is_deleted for update;
  if not found then raise exception 'Active sale not found'; end if;
  if p_amount<=0 or round(p_amount,2)<>p_amount then raise exception 'Payment must be positive with no more than two decimals'; end if;
  select coalesce(sum(amount),0) into v_paid from public.payment where payment.sale_no=p_sale_no;
  if p_amount>v_sale.total-v_paid then raise exception 'Payment exceeds outstanding balance'; end if;
  v_payment_no := 'PAY-' || lpad(nextval('public.payment_number_seq')::text,3,'0');
  insert into public.payment(payment_no,sale_no,payment_date,method,reference,amount,created_by,stamp)
  values(v_payment_no,p_sale_no,p_date,p_method,coalesce(p_reference,''),p_amount,p_actor,'RECORDED '||now()::text);
  insert into public.audit_log(user_id,action,entity,entity_id,details) values(p_actor,'INSERT','payment',v_payment_no,jsonb_build_object('sale',p_sale_no,'amount',p_amount));
  return query select v_payment_no,v_sale.total-v_paid-p_amount;
end $$;
revoke all on function public.record_sale_payment(uuid,text,date,text,text,numeric) from public,anon,authenticated;
grant execute on function public.record_sale_payment(uuid,text,date,text,text,numeric) to service_role;
