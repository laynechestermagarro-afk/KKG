# [S2-SM-01] Sprint 2 Planning Notes & Board

- **Task ID:** `S2-SM-01`
- **Sprint / Week:** Sprint 2, Week 3 (Due: Sprint Day 1)
- **Facilitator:** Scrum Master
- **Modules Covered:** **Customer Management** & **Product Catalog + Effective-Dated Price History**

---

## 1. Sprint 2 Goal

> Deliver end-to-end Customer and Product management with effective-dated Price History, full-text trigram search, validation constraints (`pay_terms`, `unit`, positive price), child-record delete protection, soft-delete/restore workflows, and per-action rights enforcement (`add_*`, `edit_*`, `delete_*`, `add_price`, `edit_price`, `delete_price`).

---

## 2. Planning Notes & Dependencies

1. **Database-First Sequencing (Days 1–5):**
   - `S2-DBA-01` (active views & indexes) and `S2-DBA-02` (`product_price_as_of` query) land early so Developer CRUD and Product current-price display build directly on real views and RPCs.
   - `S2-DBA-03` (`pay_terms` & `unit` validation) aligns directly with `web/src/lib/catalog-validation.ts`.
   - `S2-DBA-04` (child-record delete checks) protects both hard deletes (`ON DELETE RESTRICT`) and soft deletes when active child transactions or price rows exist.
2. **Parallel UI/UX + Dev Execution:**
   - Customer wireframes (`S2-UIX-01`, Day 2) and Product/Price History wireframes (`S2-UIX-02`, Day 3) unblock UI implementation; empty/error/confirm-delete states (`S2-UIX-04`) are extracted into reusable components to prevent `workspace-client.tsx` conflicts (per `RETRO-S1-03`).
3. **Rights Matrix Scope (9 Catalog Rights):**
   - Customer: `add_customer`, `edit_customer`, `delete_customer`
   - Product & Price: `add_product`, `edit_product`, `delete_product`, `add_price`, `edit_price`, `delete_price`
   - Both UI buttons and server API endpoints (`/api/customers`, `/api/products`, `/api/products/[code]/prices`) must enforce every right independently.
4. **Sprint 1 Retro Actions Included:** Follow-up verified on Day 3 (`S2-SM-02`).

---

## 3. Sprint 2 Task Board (30 Planned Tasks)

| Task ID | Role | Planned PR Summary | Due Day | Dependencies |
| :--- | :--- | :--- | :---: | :--- |
| `S2-SM-01` | Scrum Master | Sprint 2 planning notes and board | 1 | `S1-SM-05` |
| `S2-SM-02` | Scrum Master | Follow up Sprint 1 retro actions | 3 | `S1-SM-05` |
| `S2-SM-03` | Scrum Master | Mid-sprint check and impediment log | 5 | — |
| `S2-SM-04` | Scrum Master | Update velocity and burndown | 8 | — |
| `S2-SM-05` | Scrum Master | Sprint 2 review and retrospective report | 10 | All S2 PRs |
| `S2-DBA-01` | DB Admin | Customer and product active views, indexes | 2 | Sprint 1 schema |
| `S2-DBA-02` | DB Admin | Query: current price as of a given date | 4 | `S2-DBA-01` |
| `S2-DBA-03` | DB Admin | Validation constraints (`payTerms`, `unit`, customer fields) | 5 | `S2-DBA-01` |
| `S2-DBA-04` | DB Admin | Verify child-record delete checks for customer and product | 6 | `S2-DBA-01` |
| `S2-DBA-05` | DB Admin | Demo data for customer, product, price history | 7 | `S2-DBA-03` |
| `S2-DBA-06` | DB Admin | Search performance check and index tuning | 9 | `S2-DBA-05` |
| `S2-DEV-01` | Developer | Customer list with search and filter (permission-checked) | 2 | `S2-DBA-01` |
| `S2-DEV-02` | Developer | Customer create and edit form (validation + audit logging) | 3 | `S2-DEV-01` |
| `S2-DEV-03` | Developer | Customer soft delete and restore (child-record check + rights) | 4 | `S2-DBA-04` |
| `S2-DEV-04` | Developer | Product list with search and filter | 5 | `S2-DBA-01` |
| `S2-DEV-05` | Developer | Product create and edit form | 6 | `S2-DEV-04` |
| `S2-DEV-06` | Developer | Product soft delete and restore | 7 | `S2-DBA-04` |
| `S2-DEV-07` | Developer | Price history: add, edit and delete price with effective date | 8 | `S2-DBA-02` |
| `S2-DEV-08` | Developer | Current-price display; per-action rights checks (`Add`/`Edit`/`Delete`) across both modules | 9 | `S2-DEV-01`–`07` |
| `S2-UIX-01` | UI/UX | Wireframes: customer screens | 2 | — |
| `S2-UIX-02` | UI/UX | Wireframes: product and price history screens | 3 | — |
| `S2-UIX-03` | UI/UX | Hi-fi mockups and handoff notes | 5 | `S2-UIX-01`, `02` |
| `S2-UIX-04` | UI/UX | Empty, error and confirm-delete states | 7 | `S2-UIX-03` |
| `S2-UIX-05` | UI/UX | Usability review of built screens | 9 | `S2-DEV-01`–`08` |
| `S2-TST-01` | Tester | Test cases: customer module | 3 | `S2-DEV-01`–`02` |
| `S2-TST-02` | Tester | Test cases: product and price history | 5 | `S2-DEV-04`–`07` |
| `S2-TST-03` | Tester | Soft delete/restore tests, incl. delete blocked by active children | 7 | `S2-DEV-03`, `06` |
| `S2-TST-04` | Tester | Per-right permission tests for customer and product (Add/Edit/Delete, price rights) | 8 | `S2-DEV-08` |
| `S2-TST-05` | Tester | Regression test of Sprint 1 | 9 | — |
| `S2-TST-06` | Tester | Bug reports and fix verification | 9 | `S2-TST-01`–`05` |
