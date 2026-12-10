# [S2-SM-02] Sprint 1 Retrospective Action Follow-Up

- **Task ID:** `S2-SM-02`
- **Sprint / Week:** Sprint 2, Week 3 (Due: Sprint Day 3)
- **Owner:** Scrum Master
- **Reference:** `docs/scrum/sprint-1/sprint-1-review-retrospective.md`

---

## 1. Action Item Tracking Table

| Action ID | Sprint 1 Retro Action | Owner | Target | Verification Evidence | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **RETRO-S1-01** | Add automated check reminders (`npm test`, `npx tsc --noEmit`, `npm run lint`) to PR template and require before merge | Scrum Master / Developers | Sprint 2 Day 1 | Added to `.github/PULL_REQUEST_TEMPLATE.md`; Vitest suite expanded with `catalog-validation.test.ts` and API route tests | **Closed** |
| **RETRO-S1-02** | Mirror every Supabase Dashboard SQL change into `supabase/migrations/` and track live-vs-repo alignment | DB Admin | Sprint 2 Day 3 | Catalog schema, views, indexes, and RLS scripts tracked under `supabase/migrations/` and `supabase/manual/`; live-schema reconciliation planned | **In Progress** |
| **RETRO-S1-03** | Extract new UI states and dialogs into modular components to minimize conflicts in `workspace-client.tsx` | Developers / UI-UX | Sprint 2 Day 3 | Customer loading/empty/error/delete states isolated in `web/src/components/customer-ui-states.tsx`; shared `ModalDialog` pattern established for Sprint 3 | **Closed** |
| **RETRO-S1-04** | Enforce and test per-action rights (`add_*`, `edit_*`, `delete_*`, `*_price`) on both UI controls and server API routes | Developers / Tester | Sprint 2 Day 8 | Customer/Product API routes enforce `hasAnyRight`; Sprint 2 test plan (`web/docs/sprint2-test-plan.md`) and permission matrix tests cover single-right users | **On Track** |

---

## 2. Carryover Check from Sprint 1

1. **Auth Recovery & Invite Redirects (`IMP-S1-03`):** Verified `/auth/callback`, `/forgot-password`, and `/set-password?first=1` flows work cleanly with Supabase Auth recovery tokens; no longer blocking Sprint 2 catalog work.
2. **Base Schema Alignment (`IMP-S1-02`):** Live Supabase database (`rhhkyndphgdwlwjlpmbl`) uses `HopeDB_audit.sql` table/column names (`custno`, `pricehist`, `sales`) while `web/` prototype migrations initially used snake_case (`cust_no`, `price_hist`, `sale`). Escalated as a cross-sprint architectural track so DBA reconciles live migrations cleanly without breaking active Sprint 2 UI work.

---

## 3. Process Adjustment for Remainder of Sprint 2

- **Daily PR Triage:** Scrum Master reviews open PRs at 5:00 PM daily so DBA migrations (`S2-DBA-01`–`S2-DBA-06`) merge ahead of dependent Dev/QA PRs.
- **Definition of Done Reminder:** Every Customer and Product mutation PR must verify `audit_log` recording and soft-delete child-record checks before approval.
