# Sprint 4 UX handoff: Reports and Audit Log

**Task plan items:** S4-UIX-03 (wireframes, sprint day 4) and S4-UIX-04 (hi-fi mockups and handoff, sprint day 5).

**Source requirements:** `HOPE_Sprint_Task_Plan_revised.xlsx` assigns seven reports, filters, Print / Save as PDF, and audit-viewer design. `Hope_Inc_ERP_Student_Guide.pdf` §3.7 names the reports and their inputs, says report access is per-report, and describes reports as read-only. The task plan says the audit viewer is for Superadmin; the database task calls for audit-log query filters.

**Design artifact:** The interactive hi-fi preview is implemented in `src/components/report-center.tsx` and opened from the Reports navigation. It includes representative sample rows only; it is not connected to report queries or the audit table.

## 1. Report center wireframe

```text
┌──────────────────────────────────────────────────────────────────────┐
│ INSIGHTS / REPORTING                          [Open audit log]*       │
│ Reports                                                               │
│ Build a report from Hope, Inc. records and print or save a PDF copy.  │
├──────────────────────────────────────────────────────────────────────┤
│ Choose a report                 Report question                       │
│ [Top Customers             ▾]  Who buys the most?                     │
│                                                                      │
│ From date          To date            Top N           [Run] [Reset]   │
│ [2026-10-01]       [2026-10-31]       [10]                           │
├──────────────────────────────────────────────────────────────────────┤
│ HOPE, INC. · REPORT                               [Print] [Save PDF]  │
│ Top Customers                                                         │
│ 2026-10-01 to 2026-10-31 · Top 10                                   │
│                                                                      │
│ Rank   Customer                 Sales             Transactions        │
│ 1      Acme Corporation         $510.00           3                   │
│ 2      Globex Industries        $234.50           1                   │
│ 3      Soylent LLC              $140.00           1                   │
│                                                                      │
│ 3 rows                                         Generated date/time   │
└──────────────────────────────────────────────────────────────────────┘
* Superadmin only
```

The interactive prototype uses the existing Hope ERP visual system: blue primary actions, teal section labels, slate text, white cards, clear focus rings, and tables that scroll within their card on small screens.

### Report catalogue and output columns

| Report | Required inputs | Suggested output columns |
|---|---|---|
| Top Customers | From date, To date, Top N | Rank, Customer No., Customer, Sales Total, Transaction Count |
| Product Master List | None | Product Code, Description, Unit, Current Price |
| Top Products | From date, To date, Top N | Rank, Product Code, Product, Quantity Sold, Sales Amount |
| Active Employees | None | Employee No., Employee, Hire Date, Department, Job Title |
| All Employees | None | Employee No., Employee, Hire Date, Separation Date, Employment |
| Employee Job History | Employee | Effective Date, Job Title, Department, Salary |
| Top Sales | From date, To date, Top N | Rank, Transaction No., Sale Date, Customer, Total |

Output columns are UX recommendations based on the questions and data described in §3.7; the guide does not prescribe every column label. Use the underlying data definitions and DBA queries as the source of truth during implementation.

### Report interactions

- Selecting a report updates the question and only shows relevant inputs.
- Date range inputs use inclusive From and To dates. Block Run when a date is missing, To precedes From, or Top N is outside 1–100.
- Top N defaults to 10. Employee Job History uses a searchable employee selector in the production screen.
- Run report applies the filters and refreshes result rows. Changing filters marks the visible results stale until Run is pressed.
- Print and Save as PDF act on the current report result. Save as PDF opens the browser print dialog and instructs the user to choose “Save as PDF” as the destination.
- Print layout removes navigation, filters, and controls; retains Hope, Inc., report name, applied filters, generated timestamp, and result table. Use landscape orientation for wide tables.
- Reports are read-only. Do not show edit, delete, or create actions in report results.
- A User without the report right sees an access message and no report data. Admin and Superadmin may access all seven reports according to the project role model.

## 2. Audit viewer wireframe

```text
┌──────────────────────────────────────────────────────────────────────┐
│ SUPERADMIN ONLY                                                      │
│ Audit log                                                            │
│ Review account and record changes with actor, action, and timestamp. │
├──────────────────────────────────────────────────────────────────────┤
│ [Search record ID/details] [User ▾] [Action ▾] [Entity ▾]            │
│ [From date]             [To date]                         [Clear]    │
├──────────────────────────────────────────────────────────────────────┤
│ Time              User             Action  Entity       Record  Details│
│ Dec 8 · 10:42 AM  lisa@hope.local  UPDATE  permission   Alex    ▸ ...  │
│ Dec 8 · 10:18 AM  admin@hope.local INSERT  sales        T-004   ▸ ...  │
│ Dec 7 · 4:05 PM   alex@hope.local  UPDATE  customer     C-002   ▸ ...  │
│                                                                      │
│ 3 events                                            Newest first     │
└──────────────────────────────────────────────────────────────────────┘
```

### Audit viewer behavior

- Only Superadmin sees the Audit Log entry and can query the viewer; access must also be enforced by the server/database.
- Filters: date range, user, action, entity, and free-text search across user, record ID, and details. Clear resets all filters.
- Default order is newest first. Keep timestamp, actor, action, entity, and record ID visible while scanning.
- Details are collapsed to a short preview; selecting a row expands the full payload. Treat details as read-only.
- Do not offer edit, delete, or restore actions on audit records.
- Provide distinct loading, query error, empty-log, and no-filter-match states. The no-match state offers Clear filters.

## 3. Shared states and accessibility

- **Loading:** keep the report title and filters visible; use a table skeleton and announce “Loading report”.
- **Empty result:** explain that the query returned no records and suggest adjusting dates or Top N.
- **Validation:** show field-level text for invalid ranges/Top N; do not rely on color alone.
- **Query error:** preserve entered filters and show a retry action.
- **No permission:** state which report is unavailable and direct users to their administrator. Do not render protected rows then hide them visually.
- **Responsive behavior:** filters stack on phones; tables scroll inside their card, without page-level horizontal overflow.
- Use associated labels, keyboard-operable selects/buttons, visible focus, semantic table headers, and accessible expanded-state labels for audit details.

## 4. Developer handoff notes

- Prototype fixture data is intentionally labeled as preview data. Replace it with the DBA query results before production and remove the preview notice only after the live query is connected.
- The report rights correspond to the seven report permissions: `REPORT_TOP_CUSTOMERS`, `REPORT_PRODUCT_MASTER`, `REPORT_TOP_PRODUCTS`, `REPORT_ACTIVE_EMPLOYEES`, `REPORT_ALL_EMPLOYEES`, `REPORT_EMP_JOB_HISTORY`, and `REPORT_TOP_SALES`.
- Enforce each report right and the Superadmin-only audit-viewer rule on the server/database. UI visibility is not authorization.
- Match displayed currency and date formats to the approved organization settings; the current prototype uses USD samples from the Student Guide.
- Print and Save as PDF use the browser print dialog. Check the user's browser print destination and page scaling if a PDF is required.
- Audit schema available in the current migration: `audit_user`, `action`, `entity`, `entity_id`, `details`, `created_at`.

## 5. Review checklist

- [ ] All seven reports are selectable and show the correct inputs.
- [ ] From/To validation and Top N limits are clear.
- [ ] Employee Job History requires an employee selection.
- [ ] Users without a report right cannot view its results.
- [ ] Print and Save as PDF include the title, filters, timestamp, and rows, without app controls.
- [ ] Audit log is visible to Superadmin only and supports date, user, action, entity, and text filters.
- [ ] Audit details expand accessibly and remain read-only.
- [ ] Loading, error, empty, no-match, and permission states are represented.
- [ ] Phone layout keeps filters readable and confines horizontal scrolling to table cards.
