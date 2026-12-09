-- Only active Superadmins may read audit_log.
--
-- 20261208100600_audit_log_query.sql let every signed-in account read
-- audit_log, because during development every account was a Superadmin.
-- 20261209120000_app_user_role_management.sql (on main) made new accounts
-- Users, so that policy would let a User (or an Admin) read the full change
-- history, including old and new values, by querying Supabase directly.
--
-- current_app_user_role() returns null for blocked, Pending and Inactive
-- accounts, so those are refused too. report_audit_log(...) is security
-- invoker, so it follows this policy: for anyone else it returns no rows.
--
-- The web app's audit page reads through the service role, which bypasses
-- RLS, and already checks for Superadmin in the API route. Writes are
-- unchanged: they come only from the security definer audit triggers and
-- replace_user_rights(...), and the table stays append-only.

drop policy if exists audit_log_select_signed_in on public.audit_log;
drop policy if exists audit_log_select_superadmin on public.audit_log;

create policy audit_log_select_superadmin on public.audit_log
    for select to authenticated
    using (public.current_app_user_role() = 'superadmin');
