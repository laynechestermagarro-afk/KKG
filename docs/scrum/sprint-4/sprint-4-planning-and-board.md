# [S4-SM-01] Sprint 4 Planning Notes & Board

- **Task ID:** `S4-SM-01`
- **Sprint / Week:** Sprint 4, Week 7 (Due: Sprint Day 1)
- **Facilitator:** Scrum Master
- **Modules Covered:** **Sales Transactions & Line Items**, **Payments & Per-Transaction / Per-Customer Balances**, **Reports Module (All 7 Per-Right Reports + Print / Save as PDF)**, **Superadmin Audit Log Viewer**, and **Final Capstone Release Sign-Off**

---

## 1. Sprint 4 Goal

> Complete the final two ERP modules — Sales/Payments/Balances and Reports (7 per-right reports with Print / Save as PDF) + Superadmin Audit Log — reconcile the live database migration track, pass full end-to-end regression (`register → approve → assign rights → login → sell → pay → run reports`), and prepare the final release checklist, demo script, peer evaluations, and project report.

---

## 2. Planning Notes & Feature Freeze Rules

1. **14 Sprint 4 Per-Action Rights Enforced:**
   - Sales (`7`): `add_sale`, `edit_sale`, `delete_sale`, `view_sale_detail`, `add_sale_detail`, `edit_sale_detail`, `delete_sale_detail`
   - Reports (`7`): `view_product_master_list`, `view_active_employees`, `view_all_employees`, `view_employee_job_history`, `view_top_customers`, `view_top_products`, `view_top_sales`
   - Audit Log Viewer: **Superadmin only** (enforced both in `ReportCenter` UI and `/api/admin/audit` + RLS).
2. **Authoritative Financial Integrity:**
   - Sale line unit prices auto-fill from `price_hist` / `pricehist` effective on `sale_date`.
   - Payments use row-locked transactions (`record_sale_payment`) rejecting non-positive amounts, >2 decimals, and overpayments.
   - Line edits/deletes never allow deleting the final line item or reducing the sale total below payments already received.
3. **Feature Freeze Schedule:**
   - **Day 7:** All 7 reports, Sales/Payments/Balances, and DB views merged.
   - **Day 8:** Feature freeze; release checklist & demo script (`S4-SM-03`), report & E2E tests (`S4-TST-03`, `S4-TST-04`).
   - **Day 9:** Full regression (`S4-TST-05`), final DB review (`S4-DBA-06`), final UI usability pass (`S4-UIX-05`), peer evaluations (`S4-SM-04`), final QA sign-off (`S4-TST-06`).
   - **Day 10:** Final Capstone Review, Retrospective & Project Report (`S4-SM-05`).

---

## 3. Sprint 4 Task Board (30 Planned Tasks)

| Task ID | Role | Planned PR Summary | Due Day | Dependencies |
| :--- | :--- | :--- | :---: | :--- |
| `S4-SM-01` | Scrum Master | Sprint 4 planning notes and board | 1 | `S3-SM-05` |
| `S4-SM-02` | Scrum Master | Mid-sprint check and impediment log | 5 | — |
| `S4-SM-03` | Scrum Master | Release checklist and demo script | 8 | Feature freeze |
| `S4-SM-04` | Scrum Master | Collect final peer evaluations | 9 | — |
| `S4-SM-05` | Scrum Master | Final review, retrospective and project report | 10 | All S1–S4 PRs |
| `S4-DBA-01` | DB Admin | Query: sales totals and line amounts | 2 | Sprint 2–3 schema |
| `S4-DBA-02` | DB Admin | Payment balance view | 4 | `S4-DBA-01` |
| `S4-DBA-03` | DB Admin | Report queries: master list, employees, job history, Top Customers/Products/Sales | 5 | `S4-DBA-01` |
| `S4-DBA-04` | DB Admin | Audit log query with filters | 6 | Sprint 1 `audit_log` |
| `S4-DBA-05` | DB Admin | Verify delete rules for sales with details or payments | 7 | `S4-DBA-01`, `02` |
| `S4-DBA-06` | DB Admin | Final DB review: rebuild from migrations, backup, docs | 9 | `S4-DBA-01`–`05` |
| `S4-DEV-01` | Developer | Sales list with search and New Sale header (auto-numbered transaction) | 3 | `S4-DBA-01` |
| `S4-DEV-02` | Developer | Sale details: add/edit/delete line items; auto-fill price-as-of-date | 5 | `S4-DEV-01` |
| `S4-DEV-03` | Developer | Record payment against a transaction | 6 | `S4-DBA-02` |
| `S4-DEV-04` | Developer | Reports part 1: Product Master, Active/All Employees, Job History (Print/PDF) | 6 | `S4-DBA-03` |
| `S4-DEV-05` | Developer | Reports part 2: Top Customers, Top Products, Top Sales (date range, Top N, Print/PDF) | 7 | `S4-DBA-03` |
| `S4-DEV-06` | Developer | Balance view per transaction and customer | 7 | `S4-DBA-02` |
| `S4-DEV-07` | Developer | Sales soft delete and restore with status/stamp; Sale & Sale Detail rights enforced | 8 | `S4-DBA-05` |
| `S4-DEV-08` | Developer | Audit log viewer for superadmin | 9 | `S4-DBA-04` |
| `S4-UIX-01` | UI/UX | Wireframes: sales entry and line items | 2 | — |
| `S4-UIX-02` | UI/UX | Wireframes: payment and balance screens | 3 | `S4-UIX-01` |
| `S4-UIX-03` | UI/UX | Report screens (7 reports, filters, Print / Save as PDF) and audit-viewer design | 4 | — |
| `S4-UIX-04` | UI/UX | Hi-fi mockups and handoff notes | 5 | `S4-UIX-01`–`03` |
| `S4-UIX-05` | UI/UX | Final UI consistency and usability pass | 9 | `S4-DEV-01`–`08` |
| `S4-TST-01` | Tester | Test cases: sales transaction and price-as-of-date | 5 | `S4-DEV-01`–`02` |
| `S4-TST-02` | Tester | Payment and balance tests | 7 | `S4-DEV-03`, `06` |
| `S4-TST-03` | Tester | Report tests: all seven reports (date range, Top N, per-report rights, Print/PDF) | 8 | `S4-DEV-04`–`05` |
| `S4-TST-04` | Tester | End-to-end test: register, approve, assign rights, login, sell, pay, run reports | 8 | `S4-DEV-01`–`08` |
| `S4-TST-05` | Tester | Full regression across all modules | 9 | Feature freeze |
| `S4-TST-06` | Tester | Final test sign-off report | 9 | `S4-TST-01`–`05` |
