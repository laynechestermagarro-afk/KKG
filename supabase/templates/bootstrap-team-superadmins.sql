-- One-time, password-free team account bootstrap.
-- 1. Invite each team member through Supabase Auth with the /set-password redirect.
-- 2. Replace the example addresses below with those invited account emails.
-- 3. Run this file in the hosted project's SQL Editor. It fails if any invite
--    has not created its Auth/app_user profile yet.
BEGIN;

CREATE TEMP TABLE team_superadmin_email (email text PRIMARY KEY) ON COMMIT DROP;
INSERT INTO team_superadmin_email(email) VALUES
  ('replace-member-1@example.edu'),
  ('replace-member-2@example.edu');

DO $$
DECLARE
  expected integer;
  changed integer;
BEGIN
  SELECT count(*) INTO expected FROM team_superadmin_email;
  IF EXISTS (
    SELECT 1 FROM team_superadmin_email
    WHERE email LIKE 'replace-member-%'
  ) THEN
    RAISE EXCEPTION 'Replace the example emails with the invited team member emails first';
  END IF;

  UPDATE public.app_user AS profile
  SET role='superadmin', status='Active', blocked=false,
      must_set_password=true, status_stamp='BOOTSTRAPPED'
  FROM team_superadmin_email AS team
  JOIN auth.users AS auth_user ON lower(auth_user.email)=lower(team.email)
  WHERE profile.id=auth_user.id;
  GET DIAGNOSTICS changed = ROW_COUNT;

  IF changed <> expected THEN
    RAISE EXCEPTION 'Expected profiles for % team members, found %', expected, changed;
  END IF;
END $$;

COMMIT;
