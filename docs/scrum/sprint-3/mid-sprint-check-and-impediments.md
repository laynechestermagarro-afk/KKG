# [S3-SM-03] Sprint 3 Mid-Sprint Check & Impediment Log

- **Task ID:** `S3-SM-03`
- **Sprint / Week:** Sprint 3, Week 5 (Due: Sprint Day 5)
- **Facilitator:** Scrum Master
- **Module Reviewed:** Human Resources (Departments, Jobs, Employees, Job History Timeline, Salary Visibility) & DB Backup Tooling

---

## 1. Mid-Sprint Status Snapshot (Sprint Day 5)

| Role Track | Completed / Merged | In Progress | On Track? | Key Notes |
| :--- | :--- | :--- | :---: | :--- |
| **Scrum Master** | `S3-SM-01`, `S3-SM-02` | `S3-SM-03` | Yes | Sprint 2 carryover triaged; HR parallel workflow conflict-free |
| **DB Admin** | `S3-DBA-01`, `S3-DBA-02`, `S3-DBA-03` | `S3-DBA-04`, `S3-DBA-05`, `S3-DBA-06` | Yes | `employee_current_job`, unique `(empno, effdate)` guard, and `app_user.empno` link completed |
| **Developer** | `S3-DEV-01`, `S3-DEV-02`, `S3-DEV-03`, `S3-DEV-04` | `S3-DEV-05`, `S3-DEV-06`, `S3-DEV-07`, `S3-DEV-08` | Yes | Department/Job/Employee APIs & UI up; separation-date validation & Job History timeline in progress |
| **UI/UX Designer** | `S3-UIX-01`, `S3-UIX-02`, `S3-UIX-03`, `S3-UIX-04` | `S3-UIX-05` | Yes | Department/Job screens (PR #46), Employee profile (PR #52), Job timeline (PR #53), Hi-fi handoff (PR #54) all merged |
| **Tester (QA)** | `S3-TST-01`, `S3-TST-02` | `S3-TST-03`, `S3-TST-04`, `S3-TST-05` | Yes | Department/Job/Employee cases ready; salary visibility matrix scheduled for Day 8 |

---

## 2. Mid-Sprint Check Discussion Notes

1. **Modular Architecture Payoff (`RETRO-S2-01` / `RETRO-S2-02`):** Keeping HR UI inside `hr-organization-screens.tsx` and API routes under `web/src/app/api/hr/` eliminated the merge-conflict churn seen in Sprint 2.
2. **Keyboard Focus Trap & Accessibility:** UI/UX and Dev added a reusable `ModalDialog` component with focus trapping, Shift+Tab wrap-around, Escape dismissal, and opener focus restoration — verified by automated jsdom tests (`hr-organization-screens.test.tsx`).
3. **Salary & Job History Security Boundary:** Confirmed `GET /api/hr/employees` and `/api/hr/employees/[employeeCode]/job-history` omit salary and timeline payloads unless the caller is Admin/Superadmin or holds `view_job_history`.
4. **Backup/Restore Without Docker:** DB Admin is preparing both `scripts/supabase-backup.ps1` (Windows PowerShell) and `scripts/backup-restore-supabase.sh` (POSIX) using PostgreSQL 17 `pg_dump` / `pg_restore` against the hosted DB.

---

## 3. Sprint 3 Impediment Log

| ID | Raised Day | Description | Impact | Owner | Mitigation / Resolution | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **IMP-S3-01** | Day 3 | Keyboard focus could escape open HR forms/confirm-delete modals, breaking Escape dismissal | Medium — accessibility gap | UI/UX / Dev | Implemented shared `ModalDialog` with focus trap & opener return + Vitest jsdom coverage (`hr-organization-screens.test.tsx`) | **Resolved** |
| **IMP-S3-02** | Day 4 | `jobhistory.deptcode` (`varchar(4)`) vs `department.deptcode` (`varchar(3)`) length quirk in live `HopeDB_audit.sql` | Low — documented schema detail | DB Admin | Documented in `docs/live-database-review.md`; enforced consistent validation in `web/src/lib/hr-validation.ts` | **Documented** |
| **IMP-S3-03** | Day 5 | Soft-deleting an employee does not automatically warn/unlink if an `app_user` login points to `empno` | Medium — operational edge case | DB Admin / Dev | Enforced `ON DELETE RESTRICT` on `app_user.employee_code` (`20261208150000`) and documented soft-delete vs. login unlink rule | **Mitigated** |
| **IMP-S3-04** | Day 5 | PostgreSQL 17 client tools (`pg_dump`/`pg_restore`) not pre-installed on all team machines for backup testing | Low — blocked live backup rehearsal | DB Admin | Added mocked test runner (`scripts/test-backup-restore.sh`) and clear setup instructions in `README.md` | **Mitigated** |

---

## 4. Week 6 Focus (Days 6–10)

- Merge Employee soft-delete/separation (`S3-DEV-05`), Job History CRUD (`S3-DEV-06`), Employee Profile Timeline (`S3-DEV-07`), and `view_job_history` enforcement (`S3-DEV-08`).
- Merge HR indexes + backup/restore scripts (`S3-DBA-06`, PR #68).
- Execute Job History & salary visibility QA (`S3-TST-03`, `S3-TST-04`), Sprints 1–2 regression (`S3-TST-05`), and Sprint 3 Usability Review (`S3-UIX-05`, PR #55).
