-- Task: S4-DBA-04 and S1-DBA-06. Same SQL as supabase/manual/20261208_audit_log_query.sql, which was
-- applied to the live database by hand on 2026-12-08 before it became a migration.
--
-- Applied by hand to the live Supabase project (rhhkyndphgdwlwjlpmbl) on
-- 2026-12-08.
--
-- Audit log query with filters.
--
-- 1. audit_user() now records who made a change through the app: the
--    signed-in user's email from the Supabase request, instead of the
--    database login ("authenticator"). Order: app.username setting, then the
--    request's email, then the database login (dashboard / scripts).
--    Trimmed to fit audit_log.action_by (50) and stamp (60) columns.
-- 2. Signed-in users may read audit_log (all accounts are superadmin in
--    development). Writes still come only from the audit triggers; the
--    table stays append-only (audit_log_protect_* triggers).
-- 3. Indexes for the common filters.
-- 4. report_audit_log(...) returns the newest entries first, with optional
--    filters and paging. Text filters match anywhere, case-insensitive.
--    p_from is inclusive and p_to exclusive (timestamps with time zone).
--    changed_fields lists the columns an EDIT/DELETE/RESTORE changed.
--    total_count is the number of matching rows before paging.


create or replace function public.audit_user()
returns text
language sql
stable
as $$
    select left(coalesce(
        nullif(current_setting('app.username', true), ''),
        nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email', ''),
        session_user::text
    ), 50);
$$;

create or replace function public.audit_stamp(p_action text)
returns text
language sql
stable
as $$
    select p_action || ' ' || left(audit_user(), 32) || ' ' ||
           to_char(now() at time zone 'Asia/Manila', 'YYYY-MM-DD HH12:MI AM');
$$;

create index if not exists audit_log_action_at_idx on public.audit_log (action_at desc);
create index if not exists audit_log_table_action_at_idx on public.audit_log (table_name, action_at desc);
create index if not exists audit_log_record_key_idx on public.audit_log (record_key);
create index if not exists audit_log_action_by_idx on public.audit_log (action_by);

create policy audit_log_select_signed_in on public.audit_log
    for select to authenticated using (true);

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
           or a.old_values::text ilike public.contains_pattern(p_search)
           or a.new_values::text ilike public.contains_pattern(p_search))
    order by a.action_at desc, a.audit_id desc
    limit greatest(1, least(coalesce(p_limit, 100), 1000))
    offset greatest(0, coalesce(p_offset, 0));
$$;

revoke all on function public.report_audit_log(text, text, text, text, timestamptz, timestamptz, text, integer, integer) from public, anon;
grant execute on function public.report_audit_log(text, text, text, text, timestamptz, timestamptz, text, integer, integer) to authenticated;
