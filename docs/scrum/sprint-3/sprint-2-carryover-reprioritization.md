# [S3-SM-02] Sprint 2 Carryover Audit & Re-Prioritization

- **Task ID:** `S3-SM-02`
- **Sprint / Week:** Sprint 3, Week 5 (Due: Sprint Day 3)
- **Owner:** Scrum Master
- **Goal:** Triage all open Sprint 2 carryover items using MoSCoW prioritization so Sprint 3 HR velocity is protected while closing high-value Customer/Catalog gaps.

---

## 1. Sprint 2 Carryover Inventory & MoSCoW Re-Prioritization

| Item ID | Source Task / PR | Description | Priority (MoSCoW) | Assigned Owner | Target Resolution |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **CO-S2-01** | `S2-DEV-01` / `S2-DEV-08` / `S2-UIX-01-04` (PRs #79, #82, #83) | Resolve `workspace-client.tsx` and `/api/customers/route.ts` merge conflicts after Sprint 2 DBA & Audit PRs landed on `main` | **Must Have** | Developer / SM | Sprint 3 Day 3 (merge sequentially without disturbing HR screens) |
| **CO-S2-02** | `S1-DBA-02` / `S2-DBA-*` | Reconcile live hosted Supabase schema (`HopeDB_audit.sql` table/column names) into the canonical `supabase/migrations/` track | **Must Have** | DB Admin | Sprint 3–4 (dedicated live-schema migration PRs #74, #92) |
| **CO-S2-03** | `S2-DEV-02` / `S2-DEV-03` | Align Customer API `writeAudit` calls (`auth.user.id` → `AuditActor`) when live-schema `audit_log` helper lands | **Should Have** | Developer | Sprint 3 Day 5 / Sprint 4 hardening pass |
| **CO-S2-04** | `S2-UIX-05` | Raise 8–10px secondary label sizes in Customer/Product tables to a 12px minimum during the final usability pass | **Could Have** | UI/UX Designer | Sprint 4 Day 9 (`S4-UIX-05` final usability pass) |

---

## 2. Impact Assessment on Sprint 3 HR Scope

- **Zero Sprint 3 HR stories were dropped.** Because Sprint 3 HR screens live in `web/src/components/hr-organization-screens.tsx` and `web/src/app/api/hr/*`, resolving Customer `workspace-client.tsx` conflicts (`CO-S2-01`) has zero code overlap with HR feature branches.
- **Buffer Allocation:** 10% developer capacity in Week 5 (Days 2–3) is allocated to closing `CO-S2-01` and verifying Sprint 1–2 regression (`S3-TST-05`) before HR Week 6 testing ramps up.
- **Deferred Safely:** Live-schema migration cutover (`CO-S2-02`) is isolated on its own DB Admin track (`feature/live-schema-migrations`) with full scratch-schema parity verification before touching `main`.
