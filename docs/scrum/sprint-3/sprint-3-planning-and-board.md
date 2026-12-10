# [S3-SM-01] Sprint 3 Planning Notes & Board

- **Task ID:** `S3-SM-01`
- **Sprint / Week:** Sprint 3, Week 5 (Due: Sprint Day 1)
- **Facilitator:** Scrum Master
- **Module Covered:** **Human Resources** (Departments, Jobs, Employees, Effective-Dated Job History & Salary Visibility Gating) + Database Backup/Restore Tooling

---

## 1. Sprint 3 Goal

> Deliver the complete Human Resources module — Departments, Jobs, Employees (with separation date vs. soft-delete distinction), effective-dated Job History timelines (no duplicate effective dates per employee), strict salary & history visibility gating behind the `view_job_history` right, `app_user.empno` linking, and repeatable Supabase backup/restore scripts.

---

## 2. Planning Notes & Architectural Guardrails

1. **Dedicated UI Component (`RETRO-S2-01`):** All HR tabs (`Employees`, `Jobs`, `Departments`), profile view, timeline, and `ModalDialog` live in `web/src/components/hr-organization-screens.tsx` — avoiding conflicts in `workspace-client.tsx`.
2. **Modular HR API Routes (`RETRO-S2-02`):** Split endpoints cleanly under `web/src/app/api/hr/{departments,jobs,employees}/` with shared validation in `web/src/lib/hr-validation.ts`.
3. **13 HR Per-Action Rights Enforced:**
   - Jobs: `add_job`, `edit_job`, `delete_job`
   - Departments: `add_department`, `edit_department`, `delete_department`
   - Employees: `add_employee`, `edit_employee`, `delete_employee`
   - Job History & Salary: `view_job_history`, `add_job_history`, `edit_job_history`, `delete_job_history`
   - Users without `view_job_history` must NEVER receive salary or timeline rows from the server API (not merely hidden in CSS).
4. **Two Distinct Employee States:**
   - `is_deleted` = soft-deleted record status (archive/restore).
   - `separation_date` = employment ended (must be `>= hire_date`; deactivating a record must never mutate `hire_date` or `separation_date`).

---

## 3. Sprint 3 Task Board (30 Planned Tasks)

| Task ID | Role | Planned PR Summary | Due Day | Dependencies |
| :--- | :--- | :--- | :---: | :--- |
| `S3-SM-01` | Scrum Master | Sprint 3 planning notes and board | 1 | `S2-SM-05` |
| `S3-SM-02` | Scrum Master | Re-prioritize any Sprint 2 carryover | 3 | `S2-SM-05` |
| `S3-SM-03` | Scrum Master | Mid-sprint check and impediment log | 5 | — |
| `S3-SM-04` | Scrum Master | Update velocity and Sprint 4 risk register | 8 | — |
| `S3-SM-05` | Scrum Master | Sprint 3 review and retrospective report | 10 | All S3 PRs |
| `S3-DBA-01` | DB Admin | Views/queries: employee current job and department | 2 | Sprint 1 schema |
| `S3-DBA-02` | DB Admin | Job history validation (no duplicate effective dates) | 4 | `S3-DBA-01` |
| `S3-DBA-03` | DB Admin | Link `app_user.empno` to `employee` | 5 | `S3-DBA-01` |
| `S3-DBA-04` | DB Admin | Verify child-record delete checks for employee, department, job | 6 | `S3-DBA-01`–`03` |
| `S3-DBA-05` | DB Admin | HR demo data | 7 | `S3-DBA-02` |
| `S3-DBA-06` | DB Admin | Indexes and backup/restore script | 9 | `S3-DBA-04` |
| `S3-DEV-01` | Developer | Department list and CRUD | 2 | `S3-DBA-01` |
| `S3-DEV-02` | Developer | Job list and CRUD | 3 | `S3-DEV-01` |
| `S3-DEV-03` | Developer | Employee list with search and filter | 4 | `S3-DBA-01` |
| `S3-DEV-04` | Developer | Employee create and edit form | 5 | `S3-DEV-03` |
| `S3-DEV-05` | Developer | Employee soft delete/restore and separation date | 6 | `S3-DBA-04` |
| `S3-DEV-06` | Developer | Job history: add, edit and delete promotion or transfer (effective date, salary) | 7 | `S3-DBA-02` |
| `S3-DEV-07` | Developer | Employee profile with job timeline | 8 | `S3-DEV-06` |
| `S3-DEV-08` | Developer | Restrict job history and salary visibility with `view_job_history` right | 9 | `S3-DEV-07` |
| `S3-UIX-01` | UI/UX | Wireframes: department and job screens | 2 | — |
| `S3-UIX-02` | UI/UX | Wireframes: employee and profile screens | 3 | `S3-UIX-01` |
| `S3-UIX-03` | UI/UX | Job timeline component design | 4 | `S3-UIX-02` |
| `S3-UIX-04` | UI/UX | Hi-fi mockups and handoff notes | 5 | `S3-UIX-01`–`03` |
| `S3-UIX-05` | UI/UX | Usability review of built screens | 9 | `S3-DEV-01`–`08` |
| `S3-TST-01` | Tester | Test cases: department and job | 3 | `S3-DEV-01`–`02` |
| `S3-TST-02` | Tester | Test cases: employee | 5 | `S3-DEV-03`–`05` |
| `S3-TST-03` | Tester | Job history tests (effective date, salary) | 7 | `S3-DEV-06` |
| `S3-TST-04` | Tester | Salary visibility and HR per-right permission tests | 8 | `S3-DEV-08` |
| `S3-TST-05` | Tester | Regression test of Sprints 1–2 | 9 | — |
| `S3-TST-06` | Tester | Bug reports and fix verification | 9 | `S3-TST-01`–`05` |
