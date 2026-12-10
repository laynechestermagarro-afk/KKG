-- Task: S1-DBA-05 (seed: one superadmin account per team member).
--
-- Sign-in pieces the web app expects on app_user, adapted from the archived
-- 20261208120000_sprint1_auth_management.sql to the live schema, plus the
-- superadmin seed.
--
-- 1. app_user gets email, full_name, status, must_set_password and
--    status_stamp (web/src/app/login/page.tsx reads blocked, status and
--    must_set_password; only status 'Active' may sign in).
-- 2. Every new sign-in account (auth.users row) gets an app_user row. Team
--    rule for development: new accounts are superadmin and Active (the
--    column defaults).
-- 3. Seed: every existing sign-in account becomes an Active superadmin. No
--    passwords are stored here and none change: each team member keeps the
--    password they already set. must_set_password stays false for them.
-- 4. current_app_user_role() and has_right(code) for permission checks.
-- 5. The last active superadmin cannot be blocked, deactivated, demoted or
--    removed.
-- 6. Signed-in users can read the role, module and rights lists, their own
--    app_user row and their own rights; admins and superadmins can read all.
--    Changes go through the server (service role) only.
-- 7. replace_user_rights(...) swaps a user's rights and writes one audit_log
--    row (HOPE audit_log columns) in the same transaction.

-- 1. Columns ---------------------------------------------------------------
alter table public.app_user
    add column if not exists email text,
    add column if not exists full_name text,
    add column if not exists status text not null default 'Active',
    add column if not exists must_set_password boolean not null default false,
    add column if not exists status_stamp text;

alter table public.app_user drop constraint if exists app_user_status_check;
alter table public.app_user
    add constraint app_user_status_check check (status in ('Pending', 'Active', 'Inactive'));

create index if not exists app_user_email_lower_idx on public.app_user (lower(email));

-- 2. New sign-in accounts get an app_user row ------------------------------
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.app_user (id, email, full_name, must_set_password)
    values (
        new.id,
        lower(new.email),
        coalesce(
            nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
            nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
            nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
            'Hope user'),
        coalesce(new.raw_user_meta_data ->> 'must_set_password' = 'true', false)
    )
    on conflict (id) do update
        set email = excluded.email,
            updated_at = now();
    return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_app_profile on auth.users;
create trigger on_auth_user_created_app_profile
    after insert on auth.users
    for each row execute function public.handle_new_auth_user();

-- 3. Seed: existing sign-in accounts become Active superadmins -------------
insert into public.app_user as a (id, role, blocked, email, full_name, status, must_set_password, status_stamp)
select u.id,
       'superadmin',
       false,
       lower(u.email),
       coalesce(
           nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
           nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
           nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
           'Hope user'),
       'Active',
       false,
       'SEEDED superadmin ' || to_char(now() at time zone 'Asia/Manila', 'YYYY-MM-DD HH12:MI AM')
  from auth.users u
on conflict (id) do update
    set role = 'superadmin',
        blocked = false,
        status = 'Active',
        email = coalesce(a.email, excluded.email),
        full_name = coalesce(a.full_name, excluded.full_name),
        updated_at = now();

-- full_name is always filled from here on (the trigger above sets it).
alter table public.app_user alter column full_name set not null;

-- 4. Role and rights checks ------------------------------------------------
create or replace function public.current_app_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
    select a.role
      from public.app_user a
     where a.id = auth.uid()
       and not a.blocked
       and a.status = 'Active'
     limit 1;
$$;

revoke all on function public.current_app_user_role() from public, anon;
grant execute on function public.current_app_user_role() to authenticated, service_role;

create or replace function public.has_right(p_right_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select case
        when public.current_app_user_role() in ('superadmin', 'admin') then true
        when public.current_app_user_role() is null then false
        else exists (
            select 1
              from public.user_permission p
              join public.rights_catalogue r on r.id = p.right_id
             where p.app_user_id = auth.uid()
               and p.deleted_at is null
               and r.code = p_right_code)
    end;
$$;

revoke all on function public.has_right(text) from public, anon;
grant execute on function public.has_right(text) to authenticated, service_role;

-- 5. Keep at least one active superadmin -----------------------------------
create or replace function public.guard_last_active_superadmin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_was boolean;
    v_still boolean;
    v_others integer;
begin
    v_was := old.role = 'superadmin' and old.status = 'Active' and not old.blocked;
    v_still := tg_op <> 'DELETE'
               and new.role = 'superadmin' and new.status = 'Active' and not new.blocked;

    if v_was and not v_still then
        perform pg_advisory_xact_lock(hashtext('public.app_user.active_superadmin'));
        select count(*) into v_others
          from public.app_user a
         where a.id <> old.id
           and a.role = 'superadmin' and a.status = 'Active' and not a.blocked;
        if v_others = 0 then
            raise exception 'The last active superadmin cannot be blocked, deactivated, demoted or removed'
                using errcode = '23514';
        end if;
    end if;

    if tg_op = 'DELETE' then
        return old;
    end if;
    return new;
end;
$$;

revoke all on function public.guard_last_active_superadmin() from public, anon, authenticated;

drop trigger if exists guard_last_active_superadmin on public.app_user;
create trigger guard_last_active_superadmin
    before update or delete on public.app_user
    for each row execute function public.guard_last_active_superadmin();

-- 6. Read access -----------------------------------------------------------
drop policy if exists roles_read_authenticated on public.role;
create policy roles_read_authenticated on public.role
    for select to authenticated using (true);

drop policy if exists modules_read_authenticated on public.module;
create policy modules_read_authenticated on public.module
    for select to authenticated using (true);

drop policy if exists rights_read_authenticated on public.rights_catalogue;
create policy rights_read_authenticated on public.rights_catalogue
    for select to authenticated using (true);

drop policy if exists app_user_read_self_or_manager on public.app_user;
create policy app_user_read_self_or_manager on public.app_user
    for select to authenticated
    using (id = auth.uid() or public.current_app_user_role() in ('superadmin', 'admin'));

drop policy if exists user_permissions_read_self_or_manager on public.user_permission;
create policy user_permissions_read_self_or_manager on public.user_permission
    for select to authenticated
    using ((app_user_id = auth.uid() and deleted_at is null)
           or public.current_app_user_role() in ('superadmin', 'admin'));

revoke insert, update, delete, truncate on public.role, public.module, public.rights_catalogue,
    public.app_user, public.user_permission from anon, authenticated;

-- 7. Replace a user's rights, with an audit_log row ------------------------
create or replace function public.replace_user_rights(
    p_actor_id uuid,
    p_target_user_id uuid,
    p_right_codes text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_actor public.app_user;
    v_codes text[] := coalesce(p_right_codes, array[]::text[]);
    v_found integer;
    v_old text[];
begin
    select * into v_actor from public.app_user
     where id = p_actor_id and status = 'Active' and not blocked
       and role in ('admin', 'superadmin');
    if not found then
        raise exception 'An active administrator is required';
    end if;

    if not exists (
        select 1 from public.app_user t
         where t.id = p_target_user_id
           and (t.role = 'user' or v_actor.role = 'superadmin')
    ) then
        raise exception 'This account cannot be managed by the caller';
    end if;

    select count(*) into v_found from public.rights_catalogue r where r.code = any(v_codes);
    if v_found <> cardinality(v_codes) then
        raise exception 'Unknown or duplicate permission code';
    end if;

    select coalesce(array_agg(r.code order by r.code), array[]::text[]) into v_old
      from public.user_permission p
      join public.rights_catalogue r on r.id = p.right_id
     where p.app_user_id = p_target_user_id and p.deleted_at is null;

    update public.user_permission
       set deleted_at = now()
     where app_user_id = p_target_user_id and deleted_at is null;

    insert into public.user_permission (app_user_id, right_id, granted_by)
    select p_target_user_id, r.id, p_actor_id
      from public.rights_catalogue r
     where r.code = any(v_codes);

    insert into public.audit_log (table_name, action, record_key, old_values, new_values, action_by)
    values ('user_permission', 'EDIT', p_target_user_id::text,
            jsonb_build_object('rights', v_old),
            jsonb_build_object('rights', (select coalesce(array_agg(c order by c), array[]::text[]) from unnest(v_codes) c)),
            left(coalesce(v_actor.email, p_actor_id::text), 50));
end;
$$;

revoke all on function public.replace_user_rights(uuid, uuid, text[]) from public, anon, authenticated;
grant execute on function public.replace_user_rights(uuid, uuid, text[]) to service_role;
