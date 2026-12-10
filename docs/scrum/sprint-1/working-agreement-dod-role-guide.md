# [S1-SM-03] Team Working Agreement, Definition of Done & Role Guide

- **Task ID:** `S1-SM-03`
- **Sprint / Week:** Sprint 1, Week 1 (Due: Sprint Day 2)
- **Owner:** Scrum Master
- **Team:** HOPE, Inc. ERP Capstone Team (`laynechestermagarro-afk/KKG`)

---

## 1. Team Working Agreement

### Communication & Cadence
- **Daily Async Stand-up:** Every weekday by 10:00 AM in team chat using the 3-line format: *Done yesterday / Doing today / Blockers*.
- **Mid-Sprint Sync (Sprint Day 5):** 20-minute review of board status, PR queue, schema alignment, and impediments.
- **Sprint Review & Retrospective (Sprint Day 10):** Live walkthrough of merged features followed by Start / Stop / Continue retrospective.
- **Response SLA:** PR review requests are acknowledged within **12 hours** and reviewed within **24 hours**.

### Engineering & Git Rules
1. **Never commit directly to `main`.** Always branch off latest `main` (`git checkout main && git pull origin main`).
2. **One Task = One Branch = One PR.** Do not bundle unrelated tasks or refactor another teammate's module without agreement.
3. **Zero Secrets in Git.** Never commit `.env*`, database passwords, `SUPABASE_SERVICE_ROLE_KEY`, or personal access tokens.
4. **Coordinate Shared Files Early.** When touching `web/src/app/workspace-client.tsx` or `supabase/migrations/`, announce in team chat and merge/rebase `origin/main` promptly.
5. **Preview Before Pushing Migrations.** Never run `supabase db push` or `-Apply` against the hosted project until the migration PR is reviewed and the preview output is verified.

---

## 2. Definition of Ready (DoR)

A story or task is ready to be pulled into **In Progress** when:
- [ ] Task ID (`S#-ROLE-##`) is assigned to a named team member.
- [ ] User story and testable acceptance criteria are written and understood.
- [ ] Required database tables/views/RPCs or UI wireframes are identified (or dependencies are explicitly linked).
- [ ] Applicable permission codes (from the 36-right catalogue in Guide §3.8) are named.

---

## 3. Definition of Done (DoD)

A task is **Done** only when its Pull Request is **Merged** to `main` and satisfies all applicable criteria:

### Code & Security (Developers)
- [ ] Acceptance criteria verified locally against the real API/UI flow.
- [ ] Server-side authentication (`requireAppUser`) and per-action permission checks (`hasAnyRight`) enforced on every route; UI controls hide/disable unauthorized actions consistently.
- [ ] Soft delete (`is_deleted`), activity stamp (`stamp`), and `audit_log` writes implemented for mutable entities.
- [ ] Automated checks pass from `web/`: `npm test`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` (for UI/route changes).

### Database & Migrations (DB Admin)
- [ ] Additive migration placed in `supabase/migrations/` with monotonic timestamp; no destructive edits to previously applied migrations.
- [ ] Row Level Security (RLS) enabled; least-privilege `REVOKE`/`GRANT` rules applied; `ON DELETE RESTRICT` enforced on parent references.
- [ ] SQL / pgTAP verification assertions added and previewed via `scripts/run-supabase-migrations.ps1` (or `.sh`).

### UI/UX & Testing (UI/UX Designer & Tester)
- [ ] Wireframes / hi-fi handoff cover empty, loading, inline-error, confirm-delete, and mobile (`390px`) / desktop (`1280px`) responsive states.
- [ ] Test cases executed across `Superadmin`, `Admin`, and `User` (with selective single rights) and bug reports linked until verified fixed.

---

## 4. Role Guide & Responsibilities (RACI)

| Role | Primary Ownership | Key Deliverables Each Sprint |
| :--- | :--- | :--- |
| **Scrum Master** | Sprint facilitation, Git governance, impediment removal, metrics & release readiness | Repo/PR templates, Sprint planning & boards, mid-sprint checks, velocity/burndown, risk register, retros, release checklist & final report |
| **Developer** | Next.js App Router pages, API route handlers, client/server validation, unit/integration tests | Auth/User Management/Rights (`S1`), Customer & Product CRUD (`S2`), HR CRUD & timeline (`S3`), Sales/Payments/Reports/Audit (`S4`) |
| **DB Admin** | PostgreSQL/Supabase schema, migrations, views, indexes, triggers, RLS, seed data, backups | Base HOPE schema & rights seed (`S1`), active views/constraints/search tuning (`S2`), HR views & backup scripts (`S3`), totals/balances/reports/final DB review (`S4`) |
| **UI/UX Designer** | Design system, wireframes, hi-fi mockups, accessibility, usability reviews | Design tokens & auth/admin mockups (`S1`), catalog states/modals (`S2`), HR screens & job timeline (`S3`), Sales/Payment/Report/Audit layouts & final usability pass (`S4`) |
| **Tester (QA)** | Test plans, role/permission matrix execution, smoke & regression testing, bug verification | Auth & 36-right permission matrix (`S1`), CRUD & soft-delete/child-check tests (`S2`), salary visibility & HR regression (`S3`), E2E sell→pay→report & final sign-off (`S4`) |

---

## 5. Beginner-Friendly Conflict Resolution Checklist

If GitHub reports a merge conflict on your open PR:
1. Run `git fetch origin`
2. Switch to your branch: `git checkout <your-branch>`
3. Merge latest `main`: `git merge origin/main`
4. Open each conflicted file, keep **both** `main`'s merged work and your task's changes cleanly (remove all `<<<<<<<`, `=======`, `>>>>>>>` markers)
5. Re-run `npm test` and `npm run lint` from `web/`
6. Commit and push: `git add <resolved-files> && git commit --no-edit && git push`
