# Hope ERP usability review and fix list

## Review scope

Reviewed sign-in, registration, password recovery, dashboard, User Management, and the Rights editor at desktop and phone widths. The dashboard and authentication pages were checked at 1440×900 and 390×844; the Rights editor was checked at phone width with its longest permission module.

## Fixes applied

| Priority | Finding | Resolution |
| --- | --- | --- |
| High | Registration returned to sign-in without explaining whether the request succeeded. | Sign-in now confirms a real pending request, or explains when preview mode did not send one. |
| High | Preview sign-in and password-reset flows could appear to authenticate or change a real account. | Sign-in and registration disclose preview behavior; password reset reports that no password changed when Supabase is not configured. |
| Medium | Authentication labels and inputs were very small on phones; small input text can also trigger browser zoom. | Increased label and helper text sizes, set phone inputs to 16px, and enlarged password visibility controls. |
| Medium | The notification bell looked actionable but did nothing. | It now opens an accessible “all caught up” preview state and closes on Escape or workspace navigation. |

## Verified behavior

- The dashboard and auth layouts have no horizontal overflow at the tested phone width.
- Registration status is announced after returning to sign-in.
- Preview mode is clearly distinguished from real account actions.
- Password updates do not show a success path in preview mode.
- The notification control opens and closes its empty state.
- User status filters and Rights editor Save/Cancel behavior remain covered by the existing UI handoff checks.

## Sprint 2 review

### Review scope

Reviewed the customer directory and profile, product catalog, and price-history dialog at desktop and narrow phone widths. Exercised search with no matches, creating records, the User role preview, and the effective-date pricing display.

### Fixes applied

| Priority | Finding | Resolution |
| --- | --- | --- |
| High | Creating a customer or product while a search/filter was active could save successfully but leave the new record hidden. | After creating a record, the directory now clears the search and returns to Active so the new item is immediately visible. Editing preserves the user's current view. |
| Medium | User preview showed an Add price control that appeared actionable but was disabled. | The price-management action is now omitted for User preview, consistent with the other read-only controls. |
| Medium | Current-price calculation compared effective dates with the UTC date, which can disagree with the user's local calendar date around midnight. | Current-price and scheduled-price checks now use the local calendar date. |

### Verified behavior

- At 375px, the page has no horizontal overflow; the price timeline remains horizontally scrollable within its table container.
- Reproduced the filtered-create issue before the fix and verified new-record flows now reset the view to Active after saving.
- Verified User preview can inspect the price timeline without seeing a price-management action.
- Customer and product confirmation, validation, and empty-state behavior remain documented in their screen handoff.

## Sprint 3 review

### Review scope

Reviewed the Human Resources employee directory/profile, department and job directories, and job-history timeline at desktop and phone widths. Exercised the Superadmin and User previews, search/empty-result behavior, profile navigation, and keyboard navigation through employee and confirmation dialogs.

### Fixes applied

| Priority | Finding | Resolution |
| --- | --- | --- |
| High | Keyboard focus could leave an open HR dialog; Escape then failed to close it, and dismissing the dialog lost the user's place. | HR forms and confirmation dialogs now trap keyboard focus, handle Escape at document level, and restore focus to the opener or HR panel if the opener was removed. |
| Medium | Search could only be cleared by selecting and deleting its text, including when results were already visible. | Employee, department, and job search fields now expose an accessible inline clear action when populated. |
| Medium | Clearing an employee no-match state returned the record filter to Active, which could keep all inactive employees hidden. The empty state also offered no create action if the directory had no records. | Clear resets search and both employee filters to All. A genuinely empty manager directory offers Add first employee, and User preview distinguishes no current employees from a search with no matches. |
| Low | A separated employee profile could label an assignment as current. | The profile now labels it as the most recent assignment; the employee-profile eyebrow no longer repeats the page heading. |

### Verified behavior

- At 1280×900, employee, job, and department directories remain navigable; job-history permission gating still hides compensation from User preview without the right.
- At 390×844, directory tables scroll inside their own container without page-level horizontal overflow.
- Keyboard navigation remains inside each HR dialog after repeated Tab presses; Escape closes it and focus returns to its trigger. Confirmation dialogs use the same behavior.
- Clearing employee, department, and job searches restores the unfiltered directory; clearing the employee no-match state reveals records across all statuses.
- Employee profile headings distinguish a current assignment from a separated employee's most recent assignment.

## Sprint 4 final UI consistency and usability pass

### Review scope

Reviewed the Sprint 4 Sales list and New Sale form, Payments and Customer balances tabs, Record payment form, Reports center, and Superadmin Audit Log preview for type hierarchy, control sizing, labels, empty/validation states, responsive behavior, and role cues.

### Fixes applied

| Priority | Finding | Resolution |
| --- | --- | --- |
| Medium | Sales and payment labels, helper text, table values, and actions were smaller than the recently polished report screen and difficult to read at a glance. | Added a shared Sprint 4 screen type scale: 12px minimum for compact text, 14px inputs, 44px form controls, 40px standard actions, and clearer heading sizes. Remove, clear, and dismiss icon actions remain compact. |
| Medium | Audit date filters allowed a reversed date range, which looked like a no-results query. | Added a date-range validation message and a distinct invalid-range empty state. |
| Low | Filter labels and table headers needed stronger contrast with the data rows. | Kept explicit field labels and raised table header and body readability across the report and audit surfaces. |

### Remaining review notes

- Sales, payment, report, and audit records are still preview fixtures. Check the same states with live data and permission responses when integrated.
- No browser-based desktop/phone visual session was run in this pass; the documented target widths remain 1280px and 390px.
- Full regression and role-based permission verification remain part of the tester's Sprint 4 acceptance work.

## Remaining prioritized fix list

1. **High — connect real account lifecycle.** Persist registration, approval, blocked status, and permissions through trusted server operations and Supabase RLS. The current user list and rights editor still use demo fixtures and page state.
2. **High — exercise real recovery links.** Configure and test Supabase redirect URLs, expired links, and reused tokens in the deployed environment.
3. **Medium — complete placeholder module actions.** Several generic module “Add” controls are visual placeholders and do not open a create flow. Hide or disable them until each flow is implemented.
4. **Medium — connect notifications.** The current panel is an explicit preview empty state; unread counts and real notification items are not implemented.
5. **Medium — harden async failure feedback.** Verify that dropped network requests in each auth flow restore the submit control and show a recoverable, user-facing error.
6. **Medium — improve small-screen text legibility in earlier modules.** Some customer, product, and price-history helper labels and action captions still use 8–10px text; review them against a 12px minimum for secondary text without sacrificing table overflow behavior.

Production integration requirements are detailed in [ui-handoff.md](./ui-handoff.md), and Sprint 1 behavior is tracked in [sprint1-test-plan.md](./sprint1-test-plan.md).
