# [S3-SM-05] Sprint 3 Review & Retrospective Report

- **Task ID:** `S3-SM-05`
- **Sprint / Week:** Sprint 3, Week 6 (Due: Sprint Day 10)
- **Facilitator:** Scrum Master
- **Sprint Goal:** Deliver Human Resources (Departments, Jobs, Employees, Effective-Dated Job History Timeline, `view_job_history` salary gating), `app_user.empno` linking, and DB backup/restore scripts.

---

## 1. Sprint 3 Review Summary

### Delivered & Demonstrated Increments
| Area | Key Deliverables & Merged Evidence | Status |
| :--- | :--- | :---: |
| **HR Database & Backups** | `employee_current_job` & `employee_jobs_as_of` (`S3-DBA-01`), unique `(empno, effdate)` guard (`S3-DBA-02`), `app_user.empno` link (`S3-DBA-03`), `ON DELETE RESTRICT` child checks (`S3-DBA-04`), HR demo seed (`S3-DBA-05`), FK indexes + PowerShell & bash backup/restore scripts (`scripts/supabase-backup.ps1`, `scripts/backup-restore-supabase.sh`, PR #68) | Done |
| **HR Application & APIs** | Modular APIs under `web/src/app/api/hr/{departments,jobs,employees}/` + `hr-validation.ts` (`hr-validation.test.ts`), Department/Job/Employee CRUD, separation-date validation (`>= hire_date`), soft-delete/restore, Job History promotion/transfer CRUD, server-enforced `view_job_history` salary gating (PR #75) | Done |
| **HR UI/UX & Accessibility** | Department & Job screens (PR #46), Employee directory & profile (PR #52), chronological Job Timeline with Current badge (PR #53), Sprint 3 hi-fi handoff (PR #54), accessible `ModalDialog` focus trap & Escape/backdrop handling (`hr-organization-screens.test.tsx`), Sprint 3 usability review fixes (PR #55) | Done |
| **QA & Regression** | HR unit/component tests, salary visibility permission tests (`view_job_history`), Sprints 1–2 regression pass | Done |

### Sprint 3 Metrics
- **Planned Tasks:** 30
- **Completed:** 30 / 30 (100%!)
- **Carryover into Sprint 4:** 0 HR tasks (live-schema migration consolidation remains scheduled as Sprint 4 DBA hardening `RISK-S4-01`).

---

## 2. Sprint 3 Retrospective (Start / Stop / Continue)

### Continue
- **Isolated Feature Modules:** Keeping HR inside `hr-organization-screens.tsx` and `/api/hr/*` enabled 100% Sprint 3 completion with almost zero merge friction.
- **Accessibility Testing in Vitest (`jsdom`):** Testing keyboard Tab focus wrap, Escape close, and focus restoration caught real usability bugs early.
- **Proactive Risk Tracking (`S3-SM-04`):** Surfacing `RISK-S4-01` (live vs. archived schema) and `RISK-S4-04` (RLS hardening) ahead of Sprint 4 gives DB Admin a clear Week 7 plan.

### Stop
- **Stop waiting until Day 9 to run full `npx tsc --noEmit`:** Catching shared signature changes (e.g., `writeAudit` actor type) immediately per PR prevents broken builds on `main`.
- **Stop deferring real backup rehearsals:** Team should confirm PostgreSQL 17 client tools (`pg_dump`) are ready before Sprint 4 final sign-off.

### Start in Sprint 4
| Action ID | Action Item | Owner | Target |
| :--- | :--- | :--- | :--- |
| **RETRO-S3-01** | Keep Sprint 4 Report Center (`report-center.tsx`) isolated from `workspace-client.tsx` and verify `@media print` / Save as PDF across all 7 reports | Developers / UI-UX | Sprint 4 Day 6 |
| **RETRO-S3-02** | Execute full live-schema migration reconciliation and scratch-schema parity check (`docs/live-database-review.md`) before final DB sign-off | DB Admin | Sprint 4 Day 7 |
| **RETRO-S3-03** | Enforce feature freeze on Sprint 4 Day 8 so Day 9–10 focus strictly on E2E QA (`register → approve → rights → sell → pay → report`), bug fixes, and live demo rehearsal | Scrum Master / All | Sprint 4 Day 8 |
