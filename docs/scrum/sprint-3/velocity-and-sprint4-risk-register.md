# [S3-SM-04] Sprint 3 Velocity Update & Sprint 4 Risk Register

- **Task ID:** `S3-SM-04`
- **Sprint / Week:** Sprint 3, Week 6 (Due: Sprint Day 8)
- **Owner:** Scrum Master

---

## 1. Velocity Trend Across Sprints 1–3

| Sprint | Planned Tasks | Completed Tasks | Completion Rate | Carryover | Key Driver |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Sprint 1** (Weeks 1–2) | 30 | 28 | 93% | 2 | Initial hosted Supabase & Auth redirect setup |
| **Sprint 2** (Weeks 3–4) | 30 | 29 | 97% | 1 | DBA-first sequencing + Vitest API tests |
| **Sprint 3** (Weeks 5–6, Day 8) | 30 | 26 *(projected 30/30 by Day 10)* | 87% *(proj. 100%)* | 0 | Modular HR component & routes eliminated merge friction |

```mermaid
xychart-beta
    title "HOPE, Inc. ERP Velocity Trend (Completed Tasks per Sprint)"
    x-axis ["Sprint 1", "Sprint 2", "Sprint 3 (Proj)"]
    y-axis "Tasks Completed" 0 --> 32
    bar [28, 29, 30]
    line [30, 30, 30]
```

**Rolling 3-Sprint Velocity:** **29.0 tasks / sprint** — gives high confidence for Sprint 4's `30`-task scope (Sales, Payments/Balances, 7 Reports, Audit Log, and Final Release Sign-off).

---

## 2. Sprint 4 Risk Register

| Risk ID | Risk Description | Likelihood | Impact | Severity | Mitigation Plan | Owner |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **RISK-S4-01** | **Live DB vs. Archived Repo Migration Drift:** Hosted Supabase uses `HopeDB_audit.sql` identifiers (`custno`, `pricehist`, `sales`, `salesdetail`, `empno`) whereas early web routes/migrations used snake_case (`cust_no`, `price_hist`, `sale`, `employee_code`) | High | High | **Critical** | Canonicalize live schema in `supabase/migrations/` (PR #74, #91–#94), verify 100% rebuild in a scratch schema (`docs/live-database-review.md`), and explicitly document remaining `web/` query alignment before production cutover | DB Admin / Lead Dev |
| **RISK-S4-02** | **Overpayment or Line-Edit Race Conditions:** Concurrent payment recording or line-item edits could reduce a sale total below payments already received | Medium | High | **High** | Enforce `SELECT ... FOR UPDATE` row locking inside transactional RPCs (`record_sale_payment`, `mutate_sale_detail`) and calculate totals from `sale_detail.line_total` instead of stale cached columns | DB Admin / Developer |
| **RISK-S4-03** | **Many-to-Many Join Multiplication in Balance & Top Reports:** Joining `sale_detail` directly to `payment` multiplies sums on multi-line, multi-payment sales | Medium | High | **High** | Aggregate line totals and payment totals in separate CTEs (`public.sale_totals`, `public.sale_balance`, `public.customer_balance`) and cover with pgTAP multi-sale/multi-payment tests | DB Admin |
| **RISK-S4-04** | **Permissive Live RLS Policies (`USING true`):** Live HOPE business tables initially allow any authenticated user to read/write if called directly via PostgREST | High | High | **Critical** | Ship `20261209160000_hope_tables_rls_by_rights.sql` enforcing approved-account + `has_right(...)` policies and Superadmin-only `audit_log` read access (`20261209100100`) | DB Admin |
| **RISK-S4-05** | **Report Unauthorized Data Leakage & Invalid Date Ranges:** Users without a specific report right might call `/api/reports/[report]` directly, or pass invalid calendar dates (`2026-02-30`) / inverted ranges | Medium | Medium | **Medium** | Enforce per-report right map (`view_top_customers`, etc.) server-side, validate ISO calendar dates + `Top N` (`1..100`) on API & UI, and auto-select first permitted report in `ReportCenter` | Developer / QA |
| **RISK-S4-06** | **Print / Save as PDF Clipping or Missing Metadata:** Browser print output could include sidebar/filter controls or clip wide tables | Medium | Low | **Low** | Maintain `@media print` rules in `web/src/app/globals.css` (`landscape`, `.report-print-area`, `print:hidden` controls, visible HOPE, Inc. header & timestamp) and test in Chrome/Edge | UI/UX / QA |
| **RISK-S4-07** | **End-of-Capstone Merge Freeze & Integration Crunch (Week 8):** All 7 reports, Sales, Payments, Audit Log, and UI redesign merging in the final 48 hours | High | Medium | **High** | Set feature freeze on Sprint 4 Day 8; reserve Day 9 exclusively for full regression (`S4-TST-05`), bug verification, and demo rehearsal (`S4-SM-03`) | Scrum Master |
