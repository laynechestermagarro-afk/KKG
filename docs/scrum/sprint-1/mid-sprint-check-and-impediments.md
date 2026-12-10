# [S1-SM-04] Sprint 1 Mid-Sprint Check Notes & Impediment Log

- **Task ID:** `S1-SM-04`
- **Sprint / Week:** Sprint 1, Week 1 (Due: Sprint Day 5)
- **Facilitator:** Scrum Master
- **Scope Reviewed:** Authentication, Account Lifecycle, User Management, Per-Action Rights (36 rights), Hosted Supabase Setup

---

## 1. Mid-Sprint Status Snapshot (Sprint Day 5)

| Role Track | Completed / Merged | In Progress | On Track? | Key Notes |
| :--- | :--- | :--- | :---: | :--- |
| **Scrum Master** | `S1-SM-01`, `S1-SM-02`, `S1-SM-03` | `S1-SM-04` | Yes | Templates, working agreement, and 6-module roadmap established |
| **DB Admin** | `S1-DBA-01`, `S1-DBA-03`, `S1-DBA-04`, `S1-DBA-05` | `S1-DBA-02`, `S1-DBA-06` | Watch | Hosted Supabase no-Docker runner live; `HopeDB_audit.sql` base alignment under review |
| **Developer** | `S1-DEV-01`, `S1-DEV-02` | `S1-DEV-03`, `S1-DEV-04`, `S1-DEV-05` | Watch | Auth routes and registration form up; User Management & Rights dialog scheduled for Days 6–9 |
| **UI/UX Designer** | `S1-UIX-01`, `S1-UIX-02`, `S1-UIX-03` | `S1-UIX-04` | Yes | Design tokens, auth wireframes, and User Management / Rights wireframes delivered (PRs #20, #27, #28, #29) |
| **Tester (QA)** | `S1-TST-01` | `S1-TST-02` | Yes | Sprint 1 test plan drafted (`web/docs/sprint1-test-plan.md`); awaiting completed login/reset flows for execution |

**Overall Sprint 1 Health:** **Amber → Green** (on track for Day 10 review provided `audit_user()`, User Management, and Rights Dialog land by Day 8–9 so QA has Day 9 for permission-matrix verification).

---

## 2. Mid-Sprint Check Discussion Notes

1. **Hosted Supabase Without Docker:** Confirmed team machines do not run Docker Desktop; standardized on `npx supabase link` + `scripts/run-supabase-migrations.ps1` / `.sh` (preview-only default).
2. **Registration Role & Pending Default:** Clarified discrepancy between early `.github/copilot-instructions.md` dev note ("default role superadmin") and revised Student Guide requirement: **all self-registrations must start as `role = 'user'`, `status = 'Pending'`**; team Superadmins are promoted only via `supabase/templates/bootstrap-team-superadmins.sql` with first-login `/set-password?first=1`.
3. **36-Right Catalogue Parity:** Verified `20261028023000_seed_modules_rights.sql` seeds the exact 5 modules (`Customer`, `Product`, `Human Resources`, `Sales`, `Reports`) and 36 permission codes from Guide §3.8.
4. **Handoff Timing:** UI/UX hi-fi handoff (`S1-UIX-04`) prioritized for Day 6 so Developers can finalize the User Management table and Rights Dialog (`S1-DEV-05`–`S1-DEV-07`) without rework.

---

## 3. Sprint 1 Impediment Log

| ID | Raised Day | Description | Impact | Owner | Mitigation / Resolution | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **IMP-S1-01** | Day 2 | Student laptops cannot run Docker for local Supabase instances | High — blocked local DB testing | DB Admin / SM | Adopted hosted Supabase project (`rhhkyndphgdwlwjlpmbl`) + preview-first PowerShell/bash migration runners (`README.md`, `docs/team-database-setup.md`) | **Resolved** |
| **IMP-S1-02** | Day 3 | `HopeDB_audit.sql` base schema file was initially outside the repo checkout | High — risked schema naming drift between manual DB and repo migrations | DB Admin | Documented in `docs/team-database-setup.md`; scheduled canonical live-schema import to eliminate divergence | **Monitoring** |
| **IMP-S1-03** | Day 4 | Password reset and first-login invite emails require configured Supabase Auth redirect URLs | Medium — blocked end-to-end testing of `S1-DEV-03` / `S1-DEV-04` | Developer / Lead | Configured `/set-password?first=1` and recovery redirect URLs in Supabase Auth settings; added clear error/preview messaging | **In Progress** |
| **IMP-S1-04** | Day 5 | Multiple PRs touching `web/src/app/page.tsx` and auth screens simultaneously | Medium — merge conflicts slowing reviews | Scrum Master | Enforced smaller PR scopes, daily `git pull origin main`, and shared `AuthLayout` component | **Mitigated** |

---

## 4. Actions Before Sprint 1 Review (Days 6–10)

- **Day 6–7:** Merge Login/Logout (`S1-DEV-03`), Reset Password (`S1-DEV-04`), and Hi-Fi Mockups (`S1-UIX-04`).
- **Day 8:** Complete User Management (`S1-DEV-05`), Superadmin approval/last-superadmin guard (`S1-DEV-06`), and `audit_user()` SQL test (`S1-DBA-06`).
- **Day 9:** Complete Rights Dialog (`S1-DEV-07`), Main Page permission gating (`S1-DEV-08`), Usability Review (`S1-UIX-05`), and Permission Matrix + Smoke Tests (`S1-TST-04`, `S1-TST-05`).
- **Day 10:** Hold Sprint 1 Review demo and Retrospective (`S1-SM-05`).
