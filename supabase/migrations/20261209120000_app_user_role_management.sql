-- Role and access management from the browser (Shop KKG prototype).
--
-- Depends on 20261209090000_app_user_signin_superadmins.sql (app_user.email,
-- status, the guard_last_active_superadmin trigger) and the HOPE audit_log
-- table from 20261028090000_hope_base_schema.sql.
--
-- app_user is read-only for signed-in users (writes are revoked), so the
-- User Management screen calls this function instead. Rules:
--   * The caller must be an Active, unblocked admin or superadmin.
--   * Nobody changes their own account here (no self-demotion or lock-out).
--   * Only a superadmin changes roles, and only a superadmin manages admin
--     or superadmin accounts. An admin may approve, block or deactivate
--     accounts with the 'user' role.
--   * The existing trigger still stops the last active superadmin from
--     being demoted, blocked or deactivated.
--   * Every change writes one audit_log row.
--
-- New sign-ups now start with the 'user' role instead of 'superadmin', so
-- admin and superadmin access is only given by a superadmin. Accounts that
-- already exist keep their current role.

alter table public.app_user alter column role set default 'user';

create or replace function public.admin_update_app_user(
    p_target_user_id uuid,
    p_role text default null,
    p_status text default null,
    p_blocked boolean default null
)
returns public.app_user
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_actor public.app_user;
    v_before public.app_user;
    v_after public.app_user;
begin
    select * into v_actor
      from public.app_user a
     where a.id = auth.uid()
       and a.status = 'Active'
       and not a.blocked
       and a.role in ('admin', 'superadmin');
    if not found then
        raise exception 'An active admin or superadmin is required'
            using errcode = '42501';
    end if;

    if p_target_user_id is null or p_target_user_id = v_actor.id then
        raise exception 'You cannot change your own account here'
            using errcode = '42501';
    end if;

    select * into v_before
      from public.app_user a
     where a.id = p_target_user_id
       for update;
    if not found then
        raise exception 'Account not found' using errcode = 'P0002';
    end if;

    if v_actor.role <> 'superadmin' then
        if v_before.role <> 'user' then
            raise exception 'Only a superadmin can manage admin and superadmin accounts'
                using errcode = '42501';
        end if;
        if p_role is not null and p_role <> v_before.role then
            raise exception 'Only a superadmin can change roles'
                using errcode = '42501';
        end if;
    end if;

    if p_role is not null and not exists (select 1 from public."role" r where r.code = p_role) then
        raise exception 'Unknown role: %', p_role using errcode = '22023';
    end if;

    if p_status is not null and p_status not in ('Pending', 'Active', 'Inactive') then
        raise exception 'Unknown status: %', p_status using errcode = '22023';
    end if;

    update public.app_user a
       set role = coalesce(p_role, a.role),
           status = coalesce(p_status, a.status),
           blocked = coalesce(p_blocked, a.blocked),
           updated_at = now()
     where a.id = p_target_user_id
    returning * into v_after;

    if (v_after.role, v_after.status, v_after.blocked)
       is distinct from (v_before.role, v_before.status, v_before.blocked) then
        insert into public.audit_log (table_name, action, record_key, old_values, new_values, action_by)
        values ('app_user', 'EDIT', p_target_user_id::text,
                jsonb_build_object('role', v_before.role, 'status', v_before.status, 'blocked', v_before.blocked),
                jsonb_build_object('role', v_after.role, 'status', v_after.status, 'blocked', v_after.blocked),
                left(coalesce(v_actor.email, v_actor.id::text), 50));
    end if;

    return v_after;
end;
$$;

revoke all on function public.admin_update_app_user(uuid, text, text, boolean) from public, anon;
grant execute on function public.admin_update_app_user(uuid, text, text, boolean) to authenticated, service_role;
