-- Sales, sale line and payment functions for the web app, on the live HOPE
-- tables (sales, salesdetail, payment, pricehist).
--
-- Used by web/src/app/api/sales, api/sales/[saleNo], api/sales/[saleNo]/details
-- and api/payments. They replace the archived versions in
-- supabase/archive/migrations/20261208140000 and 20261208160000, which used
-- the sale / sale_detail / price_hist tables that were never live.
--
-- How they fit the HOPE schema:
--   * A sale line is identified by (transno, prodcode); salesdetail has no id.
--   * Unit prices are not stored. A line's price is the pricehist price in
--     effect on the sales date (salesdetail_amount / sales_total views), so
--     every product on a sale must have a price on that date.
--   * Nothing is hard deleted. Removing a line sets is_deleted; adding the
--     same product again restores that line.
--   * Sale numbers continue the TR000001 series and payment numbers the
--     OR000001 series.
--   * The existing triggers write the stamp column and the audit_log rows.
--     These functions set app.username to the acting user's email first, so
--     stamps and audit rows name the person, not the service role.
--   * Deleting a sale that still has active lines or payments is refused by
--     the existing trg_check_children rule (S4-DBA-05), SQLSTATE 23503.
--
-- payment gets two optional columns for the app's payment form: method
-- (Cash, Bank transfer, Card, Check) and reference. Existing payments keep
-- them empty.
--
-- All functions are SECURITY DEFINER and only the service role may run them;
-- the API routes check the user's rights before calling them.

alter table public.payment
    add column if not exists method varchar(15),
    add column if not exists reference varchar(100);

alter table public.payment
    drop constraint if exists payment_method_ck,
    add constraint payment_method_ck
        check (method is null or method in ('Cash', 'Bank transfer', 'Card', 'Check'));

---------------------------------------------------------------------------
-- Acting user: must be an Active, unblocked app_user. Sets app.username for
-- the rest of the transaction (audit_user() reads it).
---------------------------------------------------------------------------
create or replace function public.sales_set_actor(p_actor uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_by text;
begin
    select left(coalesce(a.email, a.id::text), 50) into v_by
    from public.app_user as a
    where a.id = p_actor
      and a.status = 'Active'
      and not a.blocked;
    if v_by is null then
        raise exception 'An active account is required'
            using errcode = '42501';
    end if;
    perform set_config('app.username', v_by, true);
    return v_by;
end;
$$;

revoke all on function public.sales_set_actor(uuid) from public, anon, authenticated;

---------------------------------------------------------------------------
-- New sale with its lines. p_lines: [{"prod_code": "AD0001", "quantity": 2}, ...]
-- Lines for the same product are added together.
---------------------------------------------------------------------------
create or replace function public.create_sale_with_details(
    p_actor uuid,
    p_cust_no text,
    p_employee_code text,
    p_sale_date date,
    p_lines jsonb
)
returns table (sale_no text, total numeric)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
    v_transno text;
    v_line record;
    v_total numeric;
begin
    perform public.sales_set_actor(p_actor);

    if p_sale_date is null then
        raise exception 'Sales date is required' using errcode = '22023';
    end if;
    if not exists (select 1 from public.customer as c
                   where c.custno = p_cust_no and not c.is_deleted) then
        raise exception 'Active customer required' using errcode = '23503';
    end if;
    if not exists (select 1 from public.employee as e
                   where e.empno = p_employee_code and not e.is_deleted
                     and (e.sepdate is null or e.sepdate > p_sale_date)) then
        raise exception 'Active salesperson required' using errcode = '23503';
    end if;
    if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) = 0 then
        raise exception 'At least one line item is required' using errcode = '22023';
    end if;

    perform pg_advisory_xact_lock(hashtext('public.sales.transno'));
    select 'TR' || lpad((coalesce(max(substring(s.transno from 3)::int), 0) + 1)::text, 6, '0')
      into v_transno
      from public.sales as s
     where s.transno ~ '^TR[0-9]{6}$';

    insert into public.sales (transno, salesdate, custno, empno)
    values (v_transno, p_sale_date, p_cust_no, p_employee_code);

    for v_line in
        select l ->> 'prod_code' as prodcode, sum((l ->> 'quantity')::numeric) as quantity
        from jsonb_array_elements(p_lines) as l
        group by 1
    loop
        if v_line.prodcode is null or v_line.quantity is null or v_line.quantity <= 0 then
            raise exception 'Invalid active product or quantity' using errcode = '22023';
        end if;
        if not exists (select 1 from public.product as p
                       where p.prodcode = v_line.prodcode and not p.is_deleted) then
            raise exception 'Active product required: %', v_line.prodcode using errcode = '23503';
        end if;
        if public.product_price_as_of(v_line.prodcode, p_sale_date) is null then
            raise exception 'No effective price for product % on %', v_line.prodcode, p_sale_date
                using errcode = '23514';
        end if;
        insert into public.salesdetail (transno, prodcode, quantity)
        values (v_transno, v_line.prodcode, v_line.quantity);
    end loop;

    select t.total_amount into v_total
    from public.sales_total as t
    where t.transno = v_transno;

    return query select v_transno, v_total;
end;
$$;

revoke all on function public.create_sale_with_details(uuid, text, text, date, jsonb) from public, anon, authenticated;
grant execute on function public.create_sale_with_details(uuid, text, text, date, jsonb) to service_role;

---------------------------------------------------------------------------
-- Add, edit or remove one line of an active sale.
--   add:    p_prod_code, p_quantity
--   edit:   p_old_prod_code (the line to change; defaults to p_prod_code),
--           p_prod_code (may be a different product), p_quantity
--   delete: p_prod_code
-- The sale total may not drop below the payments already received, and a
-- sale keeps at least one line. Returns the line's product and the new total.
---------------------------------------------------------------------------
create or replace function public.mutate_sale_detail(
    p_actor uuid,
    p_action text,
    p_sale_no text,
    p_prod_code text,
    p_quantity numeric default null,
    p_old_prod_code text default null
)
returns table (prod_code text, total numeric)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
    v_sale public.sales%rowtype;
    v_action text := lower(btrim(coalesce(p_action, '')));
    v_old text := coalesce(p_old_prod_code, p_prod_code);
    v_total numeric;
    v_paid numeric;
begin
    perform public.sales_set_actor(p_actor);

    select * into v_sale
    from public.sales as s
    where s.transno = p_sale_no and not s.is_deleted
    for update;
    if not found then
        raise exception 'Active sale not found' using errcode = 'P0002';
    end if;

    if v_action = 'delete' then
        update public.salesdetail as d
           set is_deleted = true
         where d.transno = p_sale_no and d.prodcode = p_prod_code and not d.is_deleted;
        if not found then
            raise exception 'Sale detail not found' using errcode = 'P0002';
        end if;
        if not exists (select 1 from public.salesdetail as d
                       where d.transno = p_sale_no and not d.is_deleted) then
            raise exception 'A sale must retain at least one line item' using errcode = '23514';
        end if;

    elsif v_action in ('add', 'edit') then
        if p_quantity is null or p_quantity <= 0 then
            raise exception 'Quantity must be positive' using errcode = '22023';
        end if;
        if not exists (select 1 from public.product as p
                       where p.prodcode = p_prod_code and not p.is_deleted) then
            raise exception 'Active product required: %', p_prod_code using errcode = '23503';
        end if;
        if public.product_price_as_of(p_prod_code, v_sale.salesdate) is null then
            raise exception 'No effective price for product % on %', p_prod_code, v_sale.salesdate
                using errcode = '23514';
        end if;

        if v_action = 'edit' then
            if not exists (select 1 from public.salesdetail as d
                           where d.transno = p_sale_no and d.prodcode = v_old and not d.is_deleted) then
                raise exception 'Sale detail not found' using errcode = 'P0002';
            end if;
            if v_old = p_prod_code then
                update public.salesdetail as d
                   set quantity = p_quantity
                 where d.transno = p_sale_no and d.prodcode = v_old;
            else
                update public.salesdetail as d
                   set is_deleted = true
                 where d.transno = p_sale_no and d.prodcode = v_old;
            end if;
        end if;

        if v_action = 'add' or v_old <> p_prod_code then
            if exists (select 1 from public.salesdetail as d
                       where d.transno = p_sale_no and d.prodcode = p_prod_code and not d.is_deleted) then
                raise exception 'Product % is already on this sale', p_prod_code using errcode = '23505';
            end if;
            -- bring back a removed line for this product, or add a new one
            update public.salesdetail as d
               set is_deleted = false, quantity = p_quantity
             where d.transno = p_sale_no and d.prodcode = p_prod_code and d.is_deleted;
            if not found then
                insert into public.salesdetail (transno, prodcode, quantity)
                values (p_sale_no, p_prod_code, p_quantity);
            end if;
        end if;

    else
        raise exception 'Invalid detail action: %', p_action using errcode = '22023';
    end if;

    select t.total_amount into v_total
    from public.sales_total as t
    where t.transno = p_sale_no;
    select coalesce(sum(pm.amount), 0) into v_paid
    from public.payment as pm
    where pm.transno = p_sale_no and not pm.is_deleted;
    if v_total < v_paid then
        raise exception 'Sale total cannot be lower than payments received' using errcode = '23514';
    end if;

    return query select p_prod_code, v_total;
end;
$$;

revoke all on function public.mutate_sale_detail(uuid, text, text, text, numeric, text) from public, anon, authenticated;
grant execute on function public.mutate_sale_detail(uuid, text, text, text, numeric, text) to service_role;

---------------------------------------------------------------------------
-- Record a payment against an active sale. It may not exceed the balance.
-- Returns the OR number and the balance left.
---------------------------------------------------------------------------
create or replace function public.record_sale_payment(
    p_actor uuid,
    p_sale_no text,
    p_date date,
    p_method text,
    p_reference text,
    p_amount numeric
)
returns table (payment_no text, balance numeric)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
    v_balance numeric;
    v_orno text;
begin
    perform public.sales_set_actor(p_actor);

    perform 1 from public.sales as s
    where s.transno = p_sale_no and not s.is_deleted
    for update;
    if not found then
        raise exception 'Active sale not found' using errcode = 'P0002';
    end if;
    if p_date is null then
        raise exception 'Payment date is required' using errcode = '22023';
    end if;
    if p_amount is null or p_amount <= 0 or round(p_amount, 2) <> p_amount then
        raise exception 'Payment must be positive with no more than two decimals' using errcode = '22023';
    end if;

    select pb.balance into v_balance
    from public.payment_balance as pb
    where pb.transno = p_sale_no;
    if p_amount > v_balance then
        raise exception 'Payment exceeds outstanding balance' using errcode = '23514';
    end if;

    perform pg_advisory_xact_lock(hashtext('public.payment.orno'));
    select 'OR' || lpad((coalesce(max(substring(pm.orno from 3)::int), 0) + 1)::text, 6, '0')
      into v_orno
      from public.payment as pm
     where pm.orno ~ '^OR[0-9]{6}$';

    insert into public.payment (orno, paydate, amount, transno, method, reference)
    values (v_orno, p_date, p_amount, p_sale_no,
            nullif(btrim(coalesce(p_method, '')), ''),
            nullif(btrim(coalesce(p_reference, '')), ''));

    return query select v_orno, v_balance - p_amount;
end;
$$;

revoke all on function public.record_sale_payment(uuid, text, date, text, text, numeric) from public, anon, authenticated;
grant execute on function public.record_sale_payment(uuid, text, date, text, text, numeric) to service_role;

---------------------------------------------------------------------------
-- Delete (p_deleted = true) or restore a sale. p_actor_name is kept for the
-- app's existing call; the stamp trigger uses the actor's email.
---------------------------------------------------------------------------
create or replace function public.set_sale_deleted(
    p_actor uuid,
    p_sale_no text,
    p_deleted boolean,
    p_actor_name text default null
)
returns table (sale_no text, is_deleted boolean, stamp text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
    v_transno text;
    v_is_deleted boolean;
    v_stamp text;
begin
    perform public.sales_set_actor(p_actor);

    if p_deleted is null then
        raise exception 'p_deleted is required' using errcode = '22023';
    end if;

    update public.sales as s
       set is_deleted = p_deleted
     where s.transno = p_sale_no
    returning s.transno, s.is_deleted, s.stamp
         into v_transno, v_is_deleted, v_stamp;
    if not found then
        raise exception 'Sale not found' using errcode = 'P0002';
    end if;

    return query select v_transno, v_is_deleted, v_stamp::text;
end;
$$;

revoke all on function public.set_sale_deleted(uuid, text, boolean, text) from public, anon, authenticated;
grant execute on function public.set_sale_deleted(uuid, text, boolean, text) to service_role;
