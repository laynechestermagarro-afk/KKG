# KKG student setup (hosted Supabase, no Docker)

This repository contains the KKG project and its Supabase database migrations.
You do not need Docker to connect to the hosted team database or review the
migrations.

## Requirements

- Git
- Node.js LTS, which includes `npm` and `npx`
- Access to the team's Supabase project

Check Node.js and npm in a new VS Code terminal:

```powershell
node -v
npm -v
npx.cmd --version
```

On macOS or Linux, use `npx --version` instead of `npx.cmd --version`.

## Get the project

Clone the GitHub repository, then open its folder in VS Code:

```powershell
git clone https://github.com/laynechestermagarro-afk/KKG.git
cd KKG
```

If you already have the repository, open its folder and pull the latest branch
or changes provided by your team.

## Connect to Supabase

Ask a team administrator for the Supabase project reference. Do not ask for or
share the database password, service-role key, or personal access token in the
repository or chat.

In the repository's VS Code terminal:

```powershell
npx.cmd supabase login
npx.cmd supabase link --project-ref YOUR_PROJECT_REF
npx.cmd supabase migration list
```

On macOS or Linux, remove `.cmd` from the commands.

The login command opens the Supabase CLI sign-in flow. The project reference
identifies the hosted project; it is not a password. The link command may
prompt for the database password. Enter it only into the CLI prompt, never into
a committed file.

The migration list shows which versions are local and which are recorded as
applied remotely. Do not run `migration repair` just to make the remote list
look complete: repair changes migration history and does not execute SQL.

## Review and apply migrations

To preview pending migrations without applying them:

```powershell
.\scripts\run-supabase-migrations.ps1 -ProjectRef YOUR_PROJECT_REF
```

Review the preview and coordinate with the team before applying changes to the
shared database. To apply all pending migrations, explicitly add `-Apply`:

```powershell
.\scripts\run-supabase-migrations.ps1 -ProjectRef YOUR_PROJECT_REF -Apply
```

The runner uses the hosted project and Supabase CLI; it does not start Docker
or a local database. Applying migrations changes the shared database, so do
not use `-Apply` unless your team asked you to do so.

The platform-independent runner can be used on macOS, Linux, or Windows with
POSIX shell available:

```sh
./scripts/run-supabase-migrations.sh --project-ref YOUR_PROJECT_REF
./scripts/run-supabase-migrations.sh --project-ref YOUR_PROJECT_REF --apply
```

Preview is the default. `--apply` runs `supabase db push` against the linked
hosted project and applies every pending migration in `supabase/migrations`.

## Seed the team Superadmins

Migrations seed the three roles, five modules, and exactly 36 permissions from
Student Guide §3.8. Account emails are environment-specific, so the migrations
do not create fake identities or store passwords. Invite each teammate through
Supabase Auth with the app's `/set-password?first=1` redirect. After the
profiles exist, copy `supabase/templates/bootstrap-team-superadmins.sql`,
replace its example emails with the invited team member emails, and run it in
the hosted project's SQL Editor. The script promotes only those existing
profiles, requires a password setup, and rolls back if any invite is missing.
No password or service-role key belongs in the repository.

New self-registrations remain pending Users. Only the bootstrapped Superadmins
can approve accounts or assign Admin roles through the app.

## Database checks

You can inspect public tables in the Supabase Dashboard under **Table Editor**,
or run this query in **SQL Editor**:

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE'
ORDER BY table_name;
```

For database conventions, access safeguards, and team workflow, see
[docs/team-database-setup.md](docs/team-database-setup.md). Database checks,
including the `audit_user()` pgTAP test, are under `supabase/tests`.

For database backups, install PostgreSQL 17 client tools and use
`scripts/backup-restore-supabase.sh`; it connects directly to PostgreSQL and
does not use Docker. Set `HOPE_DB_HOST` and optional `HOPE_DB_PORT`,
`HOPE_DB_NAME`, and `HOPE_DB_USER` environment variables. The script prompts
for the password if `PGPASSFILE` is not configured. Backups are written under
`backups/`, which is git-ignored. Restore into an empty compatible database;
the optional `--clean` mode requires typing the target database name.
