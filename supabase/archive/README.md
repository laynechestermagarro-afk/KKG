# Archived migrations and tests

These files were moved out of `supabase/migrations/` and `supabase/tests/` on
2026-12-09 during the final database review (S4-DBA-06).

They describe a different schema from the live Supabase database
(`cust_no`, `price_hist`, `sale`, `emp_no`, `job_history`, a `user_id` based
`audit_log`) and were never applied to it. Running them after the HOPE
migrations would fail or create a second, conflicting set of tables.

The live schema is the HOPE schema from `HopeDB_audit.sql`
(`supabase/migrations/20261028090000_hope_base_schema.sql`) plus the migrations
after it. The sign-in pieces from `20261208120000_sprint1_auth_management.sql`
were adapted to that schema in
`supabase/migrations/20261209090000_app_user_signin_superadmins.sql`.

Keep these for reference only. Do not move them back into
`supabase/migrations/`.
