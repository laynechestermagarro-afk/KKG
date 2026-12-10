# [S2-SM-04] Sprint 2 Velocity & Burndown Report

- **Task ID:** `S2-SM-04`
- **Sprint / Week:** Sprint 2, Week 4 (Due: Sprint Day 8)
- **Owner:** Scrum Master
- **Unit of Measure:** Planned PR Tasks (`1` PR = `1` task unit; `30` tasks per sprint across 5 roles)

---

## 1. Cross-Sprint Velocity Summary (Through Sprint 2 Day 8)

| Sprint | Planned Tasks | Completed Tasks | Completion Rate | Carryover Tasks | Notes |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Sprint 1** (Weeks 1–2) | 30 | 28 | 93% | 2 | Live-schema alignment & Auth redirect verification carried forward |
| **Sprint 2** (Weeks 3–4, as of Day 8) | 30 | 25 | 83% *(projected 29–30 by Day 10)* | 0–1 | Remaining Day 9–10 items: Usability review, Sprint 1 regression, final PR conflict resolution, and Sprint 2 Review/Retro |

**Rolling Average Velocity (Sprints 1–2 projected):** **28.5 tasks / sprint (~95% predictability)**

---

## 2. Sprint 2 Daily Burndown (Days 1–10)

| Sprint Day | Ideal Remaining Tasks | Actual Remaining Tasks | Variance | Daily Highlights |
| :---: | :---: | :---: | :---: | :--- |
| **Day 1** | 27 | 28 | +1 | Sprint 2 planning complete (`S2-SM-01`); DB & UI/UX tracks kicked off |
| **Day 2** | 24 | 25 | +1 | Customer views/indexes (`S2-DBA-01`) & Customer wireframes (`S2-UIX-01`) done |
| **Day 3** | 21 | 22 | +1 | Retro follow-up (`S2-SM-02`), Product wireframes (`S2-UIX-02`), Customer list/create PRs open |
| **Day 4** | 18 | 19 | +1 | Price-as-of query (`S2-DBA-02`) & Customer soft-delete checks implemented |
| **Day 5** | 15 | 16 | +1 | Mid-sprint check (`S2-SM-03`), `pay_terms`/`unit` constraints (`S2-DBA-03`), Hi-fi handoff (`S2-UIX-03`) |
| **Day 6** | 12 | 12 | 0 | Child-record delete checks (`S2-DBA-04`) & Product CRUD PRs landed |
| **Day 7** | 9 | 8 | -1 | Demo data (`S2-DBA-05`), Empty/error/confirm-delete states (`S2-UIX-04`), soft-delete QA (`S2-TST-03`) |
| **Day 8** | 6 | 5 | -1 | Price history (`S2-DEV-07`), per-right permission tests (`S2-TST-04`), velocity update (`S2-SM-04`) |
| **Day 9** *(target)* | 3 | 2 | -1 | Index tuning (`S2-DBA-06`), Usability review (`S2-UIX-05`), Sprint 1 regression (`S2-TST-05`) |
| **Day 10** *(target)* | 0 | 0–1 | 0 | Sprint 2 Review & Retrospective (`S2-SM-05`) |

---

## 3. Burndown Trend Chart

```mermaid
xychart-beta
    title "Sprint 2 Task Burndown (Ideal vs Actual)"
    x-axis ["D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9*", "D10*"]
    y-axis "Remaining Tasks" 0 --> 30
    line [27, 24, 21, 18, 15, 12, 9, 6, 3, 0]
    line [28, 25, 22, 19, 16, 12, 8, 5, 2, 0]
```

*(Note: `D9*` and `D10*` are projected based on PRs already in review on Day 8.)*

---

## 4. Velocity & Bottleneck Observations

- **Positive Signal:** Moving DBA migrations (`S2-DBA-01`–`S2-DBA-05`) into Days 2–7 eliminated the Week 2 bottleneck experienced in Sprint 1 and brought the burndown back on track by Day 6.
- **Bottleneck to Watch:** Shared-file conflicts in `web/src/app/workspace-client.tsx` still consume ~15% of reviewer time; Sprint 3 HR screens should live in a dedicated component (`web/src/components/hr-organization-screens.tsx`) to eliminate contention.
- **Sprint 3 Capacity Forecast:** Maintain `30` planned tasks for Sprint 3 (HR module) with `1` slot explicitly reserved for Sprint 2 carryover triage (`S3-SM-02`).
