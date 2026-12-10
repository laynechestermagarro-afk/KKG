# [S2-SM-05] Sprint 2 Review & Retrospective Report

- **Task ID:** `S2-SM-05`
- **Sprint / Week:** Sprint 2, Week 4 (Due: Sprint Day 10)
- **Facilitator:** Scrum Master
- **Sprint Goal:** Deliver Customer Management, Product Catalog, Effective-Dated Price History, validation constraints, child-record delete checks, and per-action rights enforcement.

---

## 1. Sprint 2 Review Summary

### Delivered & Demonstrated Increments
| Area | Key Deliverables & Merged Evidence | Status |
| :--- | :--- | :---: |
| **Customer & Product DB** | Active views & lookup indexes (`S2-DBA-01`, PR #88), `product_price_as_of` / `product_prices_as_of` (`S2-DBA-02`), `pay_terms`/`unit`/control-char constraints (`S2-DBA-03`, PR #87), hard & soft child-delete checks (`S2-DBA-04`, PR #86), extended demo seed (`S2-DBA-05`, PR #85), composite & trigram index tuning (`S2-DBA-06`, PR #84) | Done |
| **Customer Module** | Permission-checked list with trigram search & `pay_terms` filter (`S2-DEV-01`), create/edit with validation & `audit_log` writes (`S2-DEV-02`, PR #81), soft-delete/restore with active-sales `409` guard (`S2-DEV-03`, PR #80), per-action rights & `405` hard-delete block (`S2-DEV-08`) | Done |
| **Product & Price History** | Product search/filter/CRUD, soft-delete/restore, effective-dated Price History timeline (`Current` / `Scheduled` / `Historical`), local-calendar current price calculation, `add_price`/`edit_price`/`delete_price` guards (PR #37, #67) | Done |
| **UI/UX Polish & Review** | Customer & Product screens (PR #36, #37), hi-fi handoff (PR #38), loading/empty/error/confirm-delete components (`S2-UIX-04`, PR #44, #83), Sprint 2 usability review fixes (`web/docs/usability-review.md`, PR #45) | Done |
| **QA & Regression** | Sprint 2 catalog test plan (`web/docs/sprint2-test-plan.md`), Vitest suites (`catalog-validation.test.ts`, `sales-pricing.test.ts`, Customer API & UI state tests), Sprint 1 auth/permissions regression | Done |

### Sprint 2 Metrics
- **Planned Tasks:** 30
- **Completed:** 29 / 30 (97%)
- **Carryover into Sprint 3 (Tracked in `S3-SM-02`):**
  1. Final conflict resolution and merge of remaining overlapping Customer UI PRs (`#79`, `#82`, `#83`) into `main`.
  2. Ongoing live-schema reconciliation between `HopeDB_audit.sql` table/column names and `web/` catalog routes.

---

## 2. Sprint 2 Retrospective (Start / Stop / Continue)

### Continue
- **DBA-First Delivery:** Merging views, constraints, and indexes in Week 1 kept Developer and Tester tracks moving without mock drift.
- **API Route Unit Tests in Vitest:** Automated permission-matrix tests (`401`/`403`/`409`/`405`) gave rapid confidence during conflict merges.
- **Usability Reviews Before Sprint Close:** Catching the UTC vs. local-date price bug and create-while-filtered UX bug before demo improved polish significantly.

### Stop
- **Stop growing monolithic `workspace-client.tsx`:** Putting Customer, Product, Sales, and Payments all inside one 1,600-line file caused repeated merge conflicts across parallel PRs.
- **Stop merging audit-helper changes without verifying callers across all API routes:** Always run `npx tsc --noEmit` across the whole `web/` project after changing shared helpers like `writeAudit`.

### Start in Sprint 3
| Action ID | Action Item | Owner | Target |
| :--- | :--- | :--- | :--- |
| **RETRO-S2-01** | Build all Sprint 3 HR screens inside a dedicated component (`web/src/components/hr-organization-screens.tsx`) instead of adding more JSX to `workspace-client.tsx` | UI/UX & Developers | Sprint 3 Day 2 |
| **RETRO-S2-02** | Keep HR API routes split cleanly under `web/src/app/api/hr/{departments,jobs,employees}/` so multiple developers work in parallel with zero conflicts | Developers | Sprint 3 Day 2 |
| **RETRO-S2-03** | Re-prioritize and clear Sprint 2 PR carryover by Sprint 3 Day 3 (`S3-SM-02`) | Scrum Master | Sprint 3 Day 3 |
| **RETRO-S2-04** | Add keyboard focus trapping and Escape/backdrop dismissal to reusable `ModalDialog` (`hr-organization-screens.test.tsx`) | UI/UX & Developers | Sprint 3 Day 5 |
