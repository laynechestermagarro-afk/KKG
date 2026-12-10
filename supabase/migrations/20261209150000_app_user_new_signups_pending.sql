-- [S1-DEV-02 / S1-DEV-06] New sign-ups start as Pending until approved.
--
-- The sprint plan says "new users start as pending" (S1-DEV-02) and a
-- superadmin approves them (S1-DEV-06). Since 20261209090000, app_user.status
-- defaulted to 'Active', so anyone who registered could sign in at once.
--
-- handle_new_auth_user() takes status from the column default, so changing
-- the default is enough:
--   * new sign-ups get role 'user' (20261209120000) and status 'Pending';
--   * current_app_user_role() returns null for Pending accounts, so they get
--     no access until approved;
--   * the web app already shows Pending accounts a "waiting for approval"
--     message and approves them through User Management
--     (admin_update_app_user / api/admin/users).
-- Existing accounts keep their current status.

alter table public.app_user alter column status set default 'Pending';
