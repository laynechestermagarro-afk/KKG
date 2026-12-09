-- The web app's audit log, on the live HOPE audit_log.
--
-- The app's Superadmin audit page (web/src/app/api/admin/audit/route.ts)
-- reads through report_audit_log(...) with the service role, and account
-- changes (web/src/lib/auth/require-app-user.ts writeAudit) insert rows with
-- the service role. Both used the archived user_id based audit_log and
-- search_audit_log(...), which were never applied live.
--
-- 1. The service role may read and add audit_log rows and run
--    report_audit_log(...). The table stays append-only (audit_log_protect_*
--    triggers), so no update or delete.
-- 2. report_audit_log(...)'s p_search now also matches who made the change
--    (action_by) and the record key, as the audit page's search box says
--    ("Search actor, record, details"). Everything else is unchanged from
--    20261208100600_audit_log_query.sql.

grant select, insert on public.audit_log to service_role;

create or replace function public.report_audit_log(
    p_table text default null,
    p_action text default null,
    p_record_key text default null,
    p_action_by text default null,
    p_from timestamptz default null,
    p_to timestamptz default null,
    p_search text default null,
    p_limit integer default 100,
    p_offset integer default 0
)
returns table (
    audit_id bigint,
    action_at timestamptz,
    table_name text,
    action text,
    record_key text,
    action_by text,
    changed_fields text[],
    old_values jsonb,
    new_values jsonb,
    total_count bigint
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
    select a.audit_id, a.action_at, a.table_name::text, a.action::text,
           a.record_key::text, a.action_by::text,
           case when a.old_values is null then null
                else array(
                    select k.key
                    from jsonb_each(coalesce(a.new_values, '{}'::jsonb)) k
                    where k.key <> 'stamp'
                      and k.value is distinct from a.old_values -> k.key
                    order by k.key)
           end,
           a.old_values, a.new_values,
           count(*) over ()
    from public.audit_log a
    where (p_table is null or a.table_name = lower(btrim(p_table)))
      and (p_action is null or a.action = upper(btrim(p_action)))
      and (p_record_key is null or a.record_key ilike public.contains_pattern(p_record_key))
      and (p_action_by is null or a.action_by ilike public.contains_pattern(p_action_by))
      and (p_from is null or a.action_at >= p_from)
      and (p_to is null or a.action_at < p_to)
      and (p_search is null
           or a.action_by ilike public.contains_pattern(p_search)
           or a.record_key ilike public.contains_pattern(p_search)
           or a.old_values::text ilike public.contains_pattern(p_search)
           or a.new_values::text ilike public.contains_pattern(p_search))
    order by a.action_at desc, a.audit_id desc
    limit greatest(1, least(coalesce(p_limit, 100), 1000))
    offset greatest(0, coalesce(p_offset, 0));
$$;

revoke all on function public.report_audit_log(text, text, text, text, timestamptz, timestamptz, text, integer, integer) from public, anon;
grant execute on function public.report_audit_log(text, text, text, text, timestamptz, timestamptz, text, integer, integer) to authenticated, service_role;
