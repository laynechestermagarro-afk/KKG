-- [S1-TST-04] Row-level security on the HOPE tables follows the user rights.
--
-- Until now every HOPE table had *_signed_in policies with USING / WITH CHECK
-- true for the authenticated role. Any signed-in session, including one with
-- no app_user row, a Pending account or a blocked account, could read and
-- change customers, sales, payments and the rest straight through the
-- Supabase API with the public key, bypassing the rights checks and approval.
--
-- New policies, per table:
--   SELECT  approved accounts only (current_app_user_role() is not null:
--           Active and not blocked). The *_active, total and balance views
--           are security_invoker, so they follow this too.
--   INSERT  the table's add right.
--   UPDATE  the table's edit or delete right (soft delete and restore are
--           updates of is_deleted); trg_enforce_row_rights below then
--           checks which of the two the update needs.
-- The rights match what the web API routes check. has_right() is true for
-- superadmin and admin, false for anyone not approved, and otherwise reads
-- user_permission. There are no DELETE policies; hard deletes stay blocked
-- by trg_block_hard_delete.
--
-- The web app is not affected: its API routes use the service role, which
-- bypasses RLS.

do $$
declare
    p record;
begin
    for p in
        select *
          from (values
            ('customer',    array['add_customer'],                 array['edit_customer', 'delete_customer']),
            ('product',     array['add_product'],                  array['edit_product', 'delete_product']),
            ('pricehist',   array['add_price'],                    array['edit_price', 'delete_price']),
            ('department',  array['add_department'],               array['edit_department', 'delete_department']),
            ('job',         array['add_job'],                      array['edit_job', 'delete_job']),
            ('employee',    array['add_employee'],                 array['edit_employee', 'delete_employee']),
            ('jobhistory',  array['add_job_history'],              array['edit_job_history', 'delete_job_history']),
            ('sales',       array['add_sale'],                     array['edit_sale', 'delete_sale']),
            -- A new sale is saved with its lines; a removed line is restored
            -- by the add action.
            ('salesdetail', array['add_sale', 'add_sale_detail'],  array['add_sale_detail', 'edit_sale_detail', 'delete_sale_detail']),
            -- Payments are recorded under edit_sale (api/payments).
            ('payment',     array['edit_sale'],                    array['edit_sale'])
          ) as t(tbl, add_rights, change_rights)
    loop
        execute format('drop policy if exists %I on public.%I', p.tbl || '_select_signed_in', p.tbl);
        execute format('drop policy if exists %I on public.%I', p.tbl || '_insert_signed_in', p.tbl);
        execute format('drop policy if exists %I on public.%I', p.tbl || '_update_signed_in', p.tbl);
        execute format('drop policy if exists %I on public.%I', p.tbl || '_select_approved', p.tbl);
        execute format('drop policy if exists %I on public.%I', p.tbl || '_insert_with_right', p.tbl);
        execute format('drop policy if exists %I on public.%I', p.tbl || '_update_with_right', p.tbl);

        execute format(
            'create policy %I on public.%I for select to authenticated
                 using ((select public.current_app_user_role()) is not null)',
            p.tbl || '_select_approved', p.tbl);

        execute format(
            'create policy %I on public.%I for insert to authenticated
                 with check (%s)',
            p.tbl || '_insert_with_right', p.tbl,
            (select string_agg(format('(select public.has_right(%L))', r), ' or ') from unnest(p.add_rights) r));

        execute format(
            'create policy %I on public.%I for update to authenticated
                 using (%3$s) with check (%3$s)',
            p.tbl || '_update_with_right', p.tbl,
            (select string_agg(format('(select public.has_right(%L))', r), ' or ') from unnest(p.change_rights) r));
    end loop;
end
$$;

-- An UPDATE policy cannot tell an edit from a soft delete: both are updates.
-- This trigger checks each direct update by a signed-in user:
--   is_deleted false -> true   needs the delete right;
--   is_deleted true  -> false  needs a restore right (edit or delete);
--   any other column changed   needs the edit right.
-- It only applies when the update runs as the authenticated role. The web
-- app (service role) and the security-definer sales functions run as other
-- roles, check rights themselves, and are not affected.
-- Arguments: edit rights, delete rights, restore rights (comma-separated).
create or replace function public.trg_enforce_row_rights()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    v_edit    text[] := string_to_array(tg_argv[0], ',');
    v_delete  text[] := string_to_array(tg_argv[1], ',');
    v_restore text[] := string_to_array(tg_argv[2], ',');
    v_needed  text[];
    v_what    text;
begin
    if current_user <> 'authenticated' then
        return new;
    end if;

    if not old.is_deleted and new.is_deleted then
        v_needed := v_delete;  v_what := 'delete';
    elsif old.is_deleted and not new.is_deleted then
        v_needed := v_restore; v_what := 'restore';
    end if;

    if v_needed is not null
       and not exists (select 1 from unnest(v_needed) r where public.has_right(r)) then
        raise exception 'You do not have the right to % this % record', v_what, tg_table_name
            using errcode = '42501';
    end if;

    if (to_jsonb(new) - 'stamp' - 'is_deleted') is distinct from (to_jsonb(old) - 'stamp' - 'is_deleted')
       and not exists (select 1 from unnest(v_edit) r where public.has_right(r)) then
        raise exception 'You do not have the right to edit this % record', tg_table_name
            using errcode = '42501';
    end if;

    return new;
end;
$$;
revoke all on function public.trg_enforce_row_rights() from public, anon;

do $$
declare
    t record;
begin
    for t in
        select *
          from (values
            ('customer',    'edit_customer',      'delete_customer',      'edit_customer,delete_customer'),
            ('product',     'edit_product',       'delete_product',       'edit_product,delete_product'),
            ('pricehist',   'edit_price',         'delete_price',         'edit_price,delete_price'),
            ('department',  'edit_department',    'delete_department',    'edit_department,delete_department'),
            ('job',         'edit_job',           'delete_job',           'edit_job,delete_job'),
            ('employee',    'edit_employee',      'delete_employee',      'edit_employee,delete_employee'),
            ('jobhistory',  'edit_job_history',   'delete_job_history',   'edit_job_history,delete_job_history'),
            ('sales',       'edit_sale',          'delete_sale',          'edit_sale,delete_sale'),
            ('salesdetail', 'edit_sale_detail',   'delete_sale_detail',   'add_sale_detail,edit_sale_detail,delete_sale_detail'),
            ('payment',     'edit_sale',          'edit_sale',            'edit_sale')
          ) as x(tbl, edit_rights, delete_rights, restore_rights)
    loop
        execute format('drop trigger if exists trg_enforce_row_rights on public.%I', t.tbl);
        execute format(
            'create trigger trg_enforce_row_rights before update on public.%I
                 for each row execute function public.trg_enforce_row_rights(%L, %L, %L)',
            t.tbl, t.edit_rights, t.delete_rights, t.restore_rights);
    end loop;
end
$$;
