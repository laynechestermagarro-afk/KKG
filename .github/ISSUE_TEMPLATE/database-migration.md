---
name: Database Migration / Schema Task
about: Track a PostgreSQL / Supabase migration, view, constraint, or index task
title: "[S#-DBA-##] Short migration description"
labels: ["database"]
assignees: ""
---

## Migration Scope

- **Task ID:** `S#-DBA-##`
- **Target Migration File:** `supabase/migrations/YYYYMMDDHHMMSS_description.sql`
- **Objects Affected:** Tables / Views / Indexes / Functions / Triggers / RLS Policies

## Checklist

- [ ] Migration is additive and does not break prior applied migrations
- [ ] Row Level Security (RLS) enabled and least-privilege grants applied (`REVOKE ... FROM PUBLIC, anon`)
- [ ] Foreign keys use `ON DELETE RESTRICT` where child history must be protected
- [ ] Previewed with `.\scripts\run-supabase-migrations.ps1 -ProjectRef <ref>` before applying
- [ ] Verification SQL / pgTAP test included
