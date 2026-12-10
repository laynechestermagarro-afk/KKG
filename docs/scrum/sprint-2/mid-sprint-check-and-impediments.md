# [S2-SM-03] Sprint 2 Mid-Sprint Check & Impediment Log

- **Task ID:** `S2-SM-03`
- **Sprint / Week:** Sprint 2, Week 3 (Due: Sprint Day 5)
- **Facilitator:** Scrum Master
- **Modules Reviewed:** Customer Management, Product Catalog & Effective-Dated Price History

---

## 1. Mid-Sprint Status Snapshot (Sprint Day 5)

| Role Track | Completed / Merged | In Progress | On Track? | Key Notes |
| :--- | :--- | :--- | :---: | :--- |
| **Scrum Master** | `S2-SM-01`, `S2-SM-02` | `S2-SM-03` | Yes | Sprint 1 retro actions verified; daily PR triage active |
| **DB Admin** | `S2-DBA-01`, `S2-DBA-02`, `S2-DBA-03` | `S2-DBA-04`, `S2-DBA-05`, `S2-DBA-06` | Yes | Active views, `product_price_as_of`, trigram search, and `pay_terms`/`unit` constraints ready |
| **Developer** | `S2-DEV-01`, `S2-DEV-02`, `S2-DEV-03` | `S2-DEV-04`, `S2-DEV-05`, `S2-DEV-06`, `S2-DEV-07`, `S2-DEV-08` | Watch | Customer list/form/soft-delete complete; Product CRUD, Price History, and full per-right enforcement in progress for Week 4 |
| **UI/UX Designer** | `S2-UIX-01`, `S2-UIX-02`, `S2-UIX-03` | `S2-UIX-04`, `S2-UIX-05` | Yes | Customer & Product/Price History screens and hi-fi handoff delivered (PRs #36, #37, #38) |
| **Tester (QA)** | `S2-TST-01` | `S2-TST-02`, `S2-TST-03` | Yes | Customer test cases underway (`web/docs/sprint2-test-plan.md`); Product & Price History test matrix next |

---

## 2. Mid-Sprint Check Discussion Notes

1. **Timezone Bug Caught Early in Price History:** Comparing effective dates against UTC date could show the wrong current price near midnight local time; switched current/scheduled price evaluation to local calendar date (logged in `web/docs/usability-review.md`).
2. **Soft-Delete Child-Record Protection:** Confirmed `ON DELETE RESTRICT` alone only blocks physical `DELETE`; added `BEFORE UPDATE` trigger (`customer_guard_soft_delete`) and server-side active-sales check (`409 Conflict`) so customers with active sales cannot be soft-deleted either.
3. **Create-While-Filtered UX Fix:** Creating a new customer or product while a search or `Inactive` filter is active previously hid the newly saved item; updated create handlers to reset search/terms filters and switch to `Active`.
4. **Shared File Coordination:** Multiple Customer PRs touch `web/src/app/workspace-client.tsx`; sequenced merges cleanly so DBA PRs land first, followed by UI states and Dev PRs.

---

## 3. Sprint 2 Impediment Log

| ID | Raised Day | Description | Impact | Owner | Mitigation / Resolution | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **IMP-S2-01** | Day 2 | `customer` and `product` RLS policies on hosted Supabase initially needed explicit server/authenticated grants | High — blocked API queries against `customer_active` / catalog tables | DB Admin | Added service-role access migration (`20261208130000`) and `20261209130100` active view grants (PR #65, #88) | **Resolved** |
| **IMP-S2-02** | Day 4 | Customer create/edit/delete routes were missing `audit_log` writes and active-sales child checks | High — DoD compliance gap | Developer / DB Admin | Implemented `writeAudit` + active-sales `409 Conflict` check (`S2-DEV-02`, `S2-DEV-03`) and DB soft-delete trigger (`S2-DBA-04`) | **Resolved** |
| **IMP-S2-03** | Day 5 | Parallel PRs editing `web/src/app/workspace-client.tsx` created rebase/merge conflicts | Medium — extra review cycles | Scrum Master / Developers | Extracted reusable `customer-ui-states.tsx` and scheduled sequential merges with `origin/main` sync | **Mitigated** |
| **IMP-S2-04** | Day 5 | `role === "User"` checks in Customer UI diverged from granular `canRight("edit_customer")` rights | Medium — Users granted `edit_customer` saw inaccurate counts | Developer | Replaced role checks with per-action right helpers in `S2-DEV-01` and `S2-DEV-08` | **In Progress** |

---

## 4. Week 4 Focus (Days 6–10)

- Complete Product CRUD, Price History effective-date rules (`S2-DEV-04`–`S2-DEV-07`), and full 9-right enforcement (`S2-DEV-08`).
- Complete search performance tuning (`S2-DBA-06`) and extended Customer demo data (`S2-DBA-05`).
- Execute soft-delete/child-check tests (`S2-TST-03`), per-right permission tests (`S2-TST-04`), and Sprint 1 regression (`S2-TST-05`).
