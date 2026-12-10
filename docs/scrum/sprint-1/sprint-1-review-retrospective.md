# [S1-SM-05] Sprint 1 Review & Retrospective Report

- **Task ID:** `S1-SM-05`
- **Sprint / Week:** Sprint 1, Week 2 (Due: Sprint Day 10)
- **Facilitator:** Scrum Master
- **Sprint Goal:** Deliver secure authentication, pending-user registration, password setup/reset, User Management, 36-right per-action authorization, and hosted Supabase migration workflows.

---

## 1. Sprint 1 Review Summary

### Delivered & Demonstrated Increments
| Area | Key Deliverables & Merged Evidence | Status |
| :--- | :--- | :---: |
| **Repo & Process** | PR/Issue templates, branch protection guide, 8-week 6-module roadmap, Working Agreement & DoD (`S1-SM-01`–`S1-SM-04`) | Done |
| **Database & Auth Schema** | Hosted Supabase migration runner (`scripts/run-supabase-migrations.ps1`/`.sh`), `app_user`, `role`, `module`, `rights_catalogue` (36 rights), `user_permission` (soft-delete), `password_reset_token`, `audit_user()`, last-Superadmin DB trigger, team Superadmin bootstrap template | Done |
| **Web Auth & Lifecycle** | Next.js App Router scaffold, `/login`, `/register` (pending default), `/forgot-password`, `/set-password?first=1`, session-backed auth guard (`requireAppUser`) — PRs #17, #20, #27, #62, #78 | Done |
| **User Management & Rights** | User list, Add/Edit/Block/Unblock, Admin-only-manages-Users isolation, Superadmin approval & admin designation, per-action Rights Dialog with module checkbox + All/None and atomic `replace_user_rights` audit logging — PRs #28, #29, #30 | Done |
| **Main Workspace & Permissions** | Role- and right-filtered sidebar + module tiles (`getAccessibleModules`, `canAccess`), server-side route enforcement (`web/src/lib/permissions.ts` + `permissions.test.ts`) | Done |
| **UI/UX & QA** | Shared design system (`#2563eb`, `#0f766e`, `#151a2d`), responsive desktop/phone auth & admin layouts, usability review fixes (`web/docs/usability-review.md`), Sprint 1 test plan (`web/docs/sprint1-test-plan.md`) | Done |

### Sprint 1 Metrics
- **Planned Tasks:** 30 (`8` Dev, `6` DBA, `6` QA, `5` UI/UX, `5` SM)
- **Completed Within Sprint 1:** 28 / 30 (93%)
- **Carryover / Follow-up Items:**
  1. Reconcile `HopeDB_audit.sql` live-database column names with repo migrations (tracked under DB Admin for continuous alignment).
  2. Verify production Auth email redirect links for password recovery and first-login invites on deployed Vercel/Supabase environment.

---

## 2. Sprint 1 Retrospective (Start / Stop / Continue)

### What Went Well (Continue)
- **No-Docker Hosted Supabase Setup:** Preview-first migration scripts (`-Apply` opt-in) eliminated local setup friction across Windows/macOS machines.
- **Early UI/UX Design System:** Agreeing on colors, typography, and accessible modal patterns on Day 2 kept login, register, dashboard, and User Management cohesive.
- **Automated Permission Unit Tests:** Adding Vitest checks (`permissions.test.ts`) caught role/right edge cases before manual QA.

### What Slowed Us Down (Stop)
- **Stop committing large multi-concern UI edits into a single file without coordination:** Concurrent changes to `page.tsx` / `workspace-client.tsx` caused avoidable merge conflicts.
- **Stop leaving manual SQL Editor changes out of `supabase/migrations/`:** Any SQL applied directly in the Supabase Dashboard must be mirrored in a migration file the same day.
- **Stop relying on informal dev defaults (e.g., auto-superadmin sign-ups):** Always verify against the revised Student Guide security rules.

### Action Items to Start in Sprint 2 (Tracked in `S2-SM-02`)
| Action ID | Action Item | Owner | Target |
| :--- | :--- | :--- | :--- |
| **RETRO-S1-01** | Add automated PR check reminder (`npm test`, `npx tsc --noEmit`, `npm run lint`) in PR template and enforce before merge | Scrum Master / Developers | Sprint 2 Day 1 |
| **RETRO-S1-02** | Keep every SQL change in `supabase/migrations/` (never Dashboard-only) and document live-vs-repo schema status | DB Admin | Sprint 2 Day 3 |
| **RETRO-S1-03** | Split new Sprint 2 UI states and dialogs into focused helper components/files to reduce conflicts in `workspace-client.tsx` | Developers / UI-UX | Sprint 2 Day 3 |
| **RETRO-S1-04** | Run per-action right tests (`add_*`, `edit_*`, `delete_*`) on both UI controls and API routes as part of every Dev PR | Developers / Tester | Sprint 2 Day 8 |
