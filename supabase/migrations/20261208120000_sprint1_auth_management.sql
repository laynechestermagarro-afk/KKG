-- Sprint 1 authentication, account lifecycle, and authorization.
-- The repository's root supabase/ directory is the canonical migration track.

alter table public.app_user alter column role set default 'user';
alter table public.app_user
  add column if not exists email text,
  add column if not exists full_name text,
  add column if not exists status text not null default 'Pending',
  add column if not exists must_set_password boolean not null default false,
  add column if not exists status_stamp text;

update public.app_user as app_user
set email = coalesce(app_user.email, auth_user.email),
    full_name = coalesce(
      nullif(trim(app_user.full_name), ''),
      nullif(trim(auth_user.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(auth_user.raw_user_meta_data ->> 'name'), ''),
      split_part(coalesce(auth_user.email, ''), '@', 1),
      'Hope user'
    ),
    status = case
      when app_user.role = 'superadmin' then 'Active'
      when app_user.status in ('Pending', 'Active', 'Inactive') then app_user.status
      else 'Pending'
    end
from auth.users as auth_user
where auth_user.id = app_user.id;

alter table public.app_user alter column email set not null;
alter table public.app_user alter column full_name set not null;

alter table public.app_user
  drop constraint if exists app_user_status_check;
alter table public.app_user
  add constraint app_user_status_check
  check (status in ('Pending', 'Active', 'Inactive'));

alter table public.audit_log
  add column if not exists action text,
  add column if not exists entity text,
  add column if not exists entity_id text,
  add column if not exists details jsonb not null default '{}'::jsonb;

create index if not exists app_user_status_role_idx
  on public.app_user (status, role, blocked);
create index if not exists app_user_email_lower_idx
  on public.app_user (lower(email));
create index if not exists audit_log_created_at_idx
  on public.audit_log (created_at desc);
create index if not exists audit_log_user_id_created_at_idx
  on public.audit_log (user_id, created_at desc);

create or replace function public.current_app_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select app_user.role
  from public.app_user as app_user
  where app_user.id = auth.uid()
    and app_user.blocked = false
    and app_user.status = 'Active'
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
      from public.user_permission as permission
      join public.rights_catalogue as right_item on right_item.id = permission.right_id
      where permission.app_user_id = auth.uid()
        and permission.deleted_at is null
        and right_item.code = p_right_code
    )
  end;
$$;

revoke all on function public.has_right(text) from public, anon;
grant execute on function public.has_right(text) to authenticated, service_role;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_name text;
  password_setup_required boolean;
begin
  requested_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, ''), '@', 1),
    'Hope user'
  );
  password_setup_required := new.raw_user_meta_data ->> 'must_set_password' = 'true';

  insert into public.app_user (
    id, role, blocked, email, full_name, status, must_set_password, updated_at
  ) values (
    new.id, 'user', false, lower(new.email), requested_name, 'Pending', password_setup_required, now()
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = excluded.full_name,
        updated_at = now();

  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_app_profile on auth.users;
create trigger on_auth_user_created_app_profile
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

create or replace function public.guard_last_active_superadmin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user_id uuid;
  was_active_superadmin boolean;
  remains_active_superadmin boolean;
  other_active_superadmins integer;
begin
  target_user_id := case when tg_op = 'DELETE' then old.id else new.id end;
  was_active_superadmin := old.role = 'superadmin' and old.status = 'Active' and old.blocked = false;
  remains_active_superadmin := case
    when tg_op = 'DELETE' then false
    else new.role = 'superadmin' and new.status = 'Active' and new.blocked = false
  end;

  if was_active_superadmin and not remains_active_superadmin then
    -- Serialize only changes that could remove the final active superadmin.
    perform pg_advisory_xact_lock(hashtext('public.app_user.active_superadmin'));
    select count(*) into other_active_superadmins
    from public.app_user as app_user
    where app_user.id <> target_user_id
      and app_user.role = 'superadmin'
      and app_user.status = 'Active'
      and app_user.blocked = false;

    if other_active_superadmins = 0 then
      raise exception 'The last active superadmin cannot be blocked, disabled, demoted, or removed'
        using errcode = '23514';
    end if;
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function public.guard_last_active_superadmin() from public, anon, authenticated;
drop trigger if exists guard_last_active_superadmin on public.app_user;
create trigger guard_last_active_superadmin
  before update or delete on public.app_user
  for each row execute function public.guard_last_active_superadmin();

alter table public.role enable row level security;
alter table public.module enable row level security;
alter table public.rights_catalogue enable row level security;
alter table public.app_user enable row level security;
alter table public.user_permission enable row level security;
alter table public.audit_log enable row level security;
alter table public.password_reset_token enable row level security;

drop policy if exists "roles_read_authenticated" on public.role;
create policy "roles_read_authenticated"
  on public.role for select to authenticated using (true);

drop policy if exists "modules_read_authenticated" on public.module;
create policy "modules_read_authenticated"
  on public.module for select to authenticated using (true);

drop policy if exists "rights_read_authenticated" on public.rights_catalogue;
create policy "rights_read_authenticated"
  on public.rights_catalogue for select to authenticated using (true);

drop policy if exists "app_user_read_self_or_manager" on public.app_user;
create policy "app_user_read_self_or_manager"
  on public.app_user for select to authenticated
  using (id = auth.uid() or public.current_app_user_role() in ('superadmin', 'admin'));

drop policy if exists "user_permissions_read_self_or_manager" on public.user_permission;
create policy "user_permissions_read_self_or_manager"
  on public.user_permission for select to authenticated
  using (
    (app_user_id = auth.uid() and deleted_at is null)
    or public.current_app_user_role() in ('superadmin', 'admin')
  );

drop policy if exists "audit_log_read_superadmin" on public.audit_log;
create policy "audit_log_read_superadmin"
  on public.audit_log for select to authenticated
  using (public.current_app_user_role() = 'superadmin');

-- Profile and permission mutations are performed by the server API after it
-- verifies the caller's role. Clients only receive read access through RLS.
revoke insert, update, delete on public.app_user from anon, authenticated;
revoke insert, update, delete on public.user_permission from anon, authenticated;
revoke insert, update, delete on public.audit_log from anon, authenticated;

grant select on public.role, public.module, public.rights_catalogue,
  public.app_user, public.user_permission, public.audit_log to authenticated;
grant all on public.app_user, public.user_permission, public.audit_log to service_role;

-- Permission replacement and its audit event commit or roll back together.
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
  requested_count integer;
  found_count integer;
begin
  if not exists (
    select 1 from public.app_user actor
    where actor.id = p_actor_id and actor.status = 'Active' and actor.blocked = false
      and actor.role in ('admin', 'superadmin')
  ) then raise exception 'An active administrator is required'; end if;

  if not exists (
    select 1 from public.app_user target
    where target.id = p_target_user_id
      and (target.role = 'user' or exists (
        select 1 from public.app_user actor
        where actor.id = p_actor_id and actor.role = 'superadmin'
      ))
  ) then raise exception 'This account cannot be managed by the caller'; end if;

  requested_count := coalesce(cardinality(p_right_codes), 0);
  select count(*) into found_count
  from public.rights_catalogue right_item
  where right_item.code = any(coalesce(p_right_codes, array[]::text[]));
  if found_count <> requested_count then raise exception 'Unknown or duplicate permission code'; end if;

  update public.user_permission
  set deleted_at = now()
  where app_user_id = p_target_user_id and deleted_at is null;

  insert into public.user_permission (app_user_id, right_id, granted_by)
  select p_target_user_id, right_item.id, p_actor_id
  from public.rights_catalogue right_item
  where right_item.code = any(coalesce(p_right_codes, array[]::text[]));

  insert into public.audit_log (user_id, action, entity, entity_id, details)
  values (p_actor_id, 'permissions.updated', 'app_user', p_target_user_id::text,
    jsonb_build_object('rights', coalesce(p_right_codes, array[]::text[])));
end;
$$;

revoke all on function public.replace_user_rights(uuid, uuid, text[]) from public, anon, authenticated;
grant execute on function public.replace_user_rights(uuid, uuid, text[]) to service_role;
revoke all on public.password_reset_token from public, anon, authenticated;
grant select on public.role, public.module, public.rights_catalogue to authenticated;
grant select on public.app_user, public.user_permission, public.audit_log to authenticated;

grant all on public.app_user, public.user_permission, public.audit_log to service_role;

