# [S4-SM-02] Sprint 4 Mid-Sprint Check & Impediment Log

- **Task ID:** `S4-SM-02`
- **Sprint / Week:** Sprint 4, Week 7 (Due: Sprint Day 5)
- **Facilitator:** Scrum Master
- **Modules Reviewed:** Sales, Payments & Balances, 7 Reports + Print/PDF, Audit Log Viewer, Live DB Reconciliation

---

## 1. Mid-Sprint Status Snapshot (Sprint Day 5)

| Role Track | Completed / Merged | In Progress | On Track? | Key Notes |
| :--- | :--- | :--- | :---: | :--- |
| **Scrum Master** | `S4-SM-01` | `S4-SM-02`, `S4-SM-03` | Yes | Day 8 feature freeze confirmed with all roles |
| **DB Admin** | `S4-DBA-01`, `S4-DBA-02`, `S4-DBA-03`, `S4-DBA-04` | `S4-DBA-05`, `S4-DBA-06` | Yes | Live-schema migrations rebuilt & verified against 507 live DB objects (`docs/live-database-review.md`, PR #69, #74, #91–#94) |
| **Developer** | `S4-DEV-01`, `S4-DEV-02`, `S4-DEV-03`, `S4-DEV-04`, `S4-DEV-06` | `S4-DEV-05`, `S4-DEV-07`, `S4-DEV-08` | Watch | Sales/Payments/Balances & `customer_balance` merged (PR #90); Top Customers & Audit Log finishing for Day 7–8 |
| **UI/UX Designer** | `S4-UIX-01`, `S4-UIX-02`, `S4-UIX-03`, `S4-UIX-04` | `S4-UIX-05` | Yes | Sales (PR #56), Payments/Balances (PR #57), Reports/Audit (PR #58), Hi-fi handoff (PR #59), and UI consistency pass (PR #60) delivered |
| **Tester (QA)** | `S4-TST-01` | `S4-TST-02`, `S4-TST-03`, `S4-TST-04` | Yes | Sprint 4 verification plan live (`web/docs/sprint4-test-plan.md`); automated Vitest suite at 40+ passing tests |

---

## 2. Mid-Sprint Check Discussion Notes

1. **Live Schema Consolidation Achieved (`RISK-S4-01`):** DB Admin imported `HopeDB_audit.sql` and all manual SQL scripts into `supabase/migrations/` (`20261028090000`–`20261209160000`), archived superseded draft migrations in `supabase/archive/`, and verified 507 objects in a scratch schema.
2. **RLS Rights Enforcement (`RISK-S4-04`):** `20261209160000_hope_tables_rls_by_rights.sql` (PR #94) replaced permissive `USING true` policies on HOPE business tables with approved-account + `has_right(...)` policies, clearing 20 Supabase Security Advisor warnings.
3. **Top Customers Report Polish (`S4-DEV-05`):** Added strict ISO calendar date validation (`web/src/lib/date-bounds.ts`), `Top N` (`1..100`) bounds, auto-selection of the first permitted report for `User` accounts, `Customer No.` column, and Print / Save as PDF summary KPIs (PR #89).
4. **TypeScript Audit Signature Alignment:** Flagged that `fix/audit-log-live-schema` (PR #91) changed `writeAudit` to accept `AuditActor` (`auth.user`) instead of `string` (`auth.user.id`); tracked as `IMP-S4-02` for clean fix before final build sign-off.

---

## 3. Sprint 4 Impediment Log

| ID | Raised Day | Description | Impact | Owner | Mitigation / Resolution | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **IMP-S4-01** | Day 3 | Open PRs `#79`, `#82`, `#83`, `#89` conflicted with `main` after Sprint 4 UI redesign, audit schema, and balance PRs merged | Medium — delayed PR closure | Developer / SM | Merged `origin/main` into all 4 branches, resolved conflicts cleanly, verified Vitest & ESLint, and pushed updates | **Resolved** |
| **IMP-S4-02** | Day 4 | `writeAudit` calls in `web/src/app/api/customers/route.ts` and `[customerCode]/route.ts` still pass `auth.user.id` string instead of `AuditActor` after PR #91 | High — `tsc --noEmit` error | Developer | Logged for immediate follow-up patch before final release build (`S4-SM-03` release gate) | **Open (Tracked)** |
| **IMP-S4-03** | Day 5 | `web/` business routes query snake_case names (`cust_no`, `sale`, `price_hist`) while live Supabase uses `HopeDB_audit.sql` names (`custno`, `sales`, `pricehist`) | High — live-DB integration boundary | DB Admin / Lead Dev | Documented transparently in `docs/live-database-review.md` and `S4-SM-05` project report; sign-in & user management verified live | **Documented / Escalated** |
| **IMP-S4-04** | Day 5 | UI redesign (`PR #76`) added `three`, `@react-three/fiber`, and `gsap` to `web/package.json`; local machines need `npm install` before `tsc` / `next build` | Low — local env sync | All Developers | Announced in team chat and added `npm install` step to `S4-SM-03` release checklist | **Resolved** |

---

## 4. Week 8 Countdown (Days 6–10)

- **Day 6–7:** Merge remaining Sprint 4 PRs (`#79`, `#82`, `#83`, `#89`) and close `IMP-S4-02`.
- **Day 8:** **Feature Freeze.** Finalize Release Checklist & Demo Script (`S4-SM-03`), complete Report & E2E tests (`S4-TST-03`, `S4-TST-04`).
- **Day 9:** Full regression (`S4-TST-05`), Final DB Review (`S4-DBA-06`), Final Usability Pass (`S4-UIX-05`), Collect Peer Evaluations (`S4-SM-04`), QA Sign-Off (`S4-TST-06`).
- **Day 10:** Final Capstone Presentation, Retrospective & Project Report (`S4-SM-05`).
