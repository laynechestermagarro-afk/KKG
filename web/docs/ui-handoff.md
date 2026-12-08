# Hope, Inc. ERP UI Handoff

## Scope

This handoff covers the current high-fidelity UI for:

- Sign in: `/login`
- Registration: `/register`
- Password recovery: `/forgot-password` and `/set-password`
- Main dashboard: `/`
- Customer directory and customer profile: select **Customers** in the application navigation
- Product catalog and price history: select **Products** in the application navigation
- Payment register and customer balances: select **Payments** in the application navigation
- Human Resources employee directory/profile, department/job directories, and job-history timeline: select **Human Resources**, then **Employees**, **Jobs**, or **Departments**
- User management: select **User Management** in the application navigation
- Rights editor: select **Manage rights** for an eligible account
- Sprint 4 Reports and Superadmin Audit Log preview: select **Reports** in the application navigation

The consolidated Sprint 4 hi-fi handoff for sales, payments, balances, reports, and audit viewer is in [sprint4-hi-fi-handoff.md](./sprint4-hi-fi-handoff.md).

The authentication screens share `src/components/auth-layout.tsx`. The dashboard, customer directory/profile, product catalog/price history, user list, and rights editor are rendered from `src/app/page.tsx`. Sprint 3 employee, department, and job screens are rendered by `src/components/hr-organization-screens.tsx`.

## Visual system

| Token | Value | Use |
| --- | --- | --- |
| Primary | `#2563eb` | Primary actions, active navigation, links |
| Primary hover | `#1d4ed8` | Hover and active action state |
| Teal accent | `#0f766e` | Eyebrows, secondary links, brand detail |
| Sidebar / auth panel | `#151a2d` / `#101b2d` | Application navigation and auth brand panel |
| Canvas | `#f5f6fa` | ERP workspace background |
| Auth canvas | `#eef3f8` | Authentication page background |
| Border | `#e7eaf0` | Cards, fields, separators |
| Typography | Geist Sans | Global product typography |

Use compact, clear labels and slate text hierarchy. Cards use a 10–14px radius, subtle borders, and restrained shadows. Primary controls need visible keyboard focus; avoid using color alone to communicate status.

## Sprint 3 — Hi-fi layout and component handoff

The interactive screens in `src/components/hr-organization-screens.tsx` are the high-fidelity implementation of the Sprint 3 wireframes and the source of truth for this handoff. The refresh keeps the existing ERP palette while improving readable type, control sizing, card hierarchy, and table states; no new UI dependency is required.

The Sprint 4 report center and Superadmin audit log preview are documented in [sprint4-reports-audit-design.md](./sprint4-reports-audit-design.md). The report screens include all seven report types, report-specific filters, permission messaging, and browser print/PDF actions. The audit log is a Superadmin-only preview with date, user, action, entity, and text filters. Its rows are illustrative preview data and must be connected to protected server/database queries before production use.

| Area | Hi-fi specification |
| --- | --- |
| Page frame | Center content within a 1500px maximum width; use 16px phone gutters, 24px tablet gutters, and 32px desktop gutters. Keep the module heading, primary action, and section tabs in a predictable top-to-bottom order. |
| Type hierarchy | Use a 26–28px page title, 16px directory/card headings, 13–14px primary content, and 11–12px supporting metadata. Keep compact status badges at 10–11px. |
| Surfaces | Use white cards with a 16px radius, a quiet slate border, and a restrained shadow. Blue marks primary actions and the selected tab; green and amber distinguish employment states, with text labels retained for clarity. |
| Controls | Primary page actions are 44px tall. Search fields are 44px tall with an inset search icon. Keep focus rings visible on tabs, filters, and actions. |
| Directories | Place summary cards above the directory card. Keep table headers distinct, action controls aligned to the right, and overflow within the table container rather than the page. |
| Employee profile | Lead with initials, full name, employee number, and employment badge. Place employment details and current assignment side by side when space allows, followed by the effective-dated history timeline. |
| Dialogs | Keep forms within a 520px maximum width and 92vh maximum height. Use clear field labels, inline validation, a distinct footer, and a separate destructive confirmation step. |

**Component mapping:** The current code uses custom React and Tailwind components. For a future shadcn/ui implementation, map the sections to `Card`, `Tabs`, `Input`, `Button`, `Table`, `Badge`, `Dialog`, and `AlertDialog`; implement job history as a semantic ordered list rather than a table. Do not add shadcn/ui solely for this prototype.

**State handoff:** Keep loading, no-results, empty-directory, inline-validation, success, and confirm-deactivation states distinct. Empty states use a matching line icon and a role-appropriate next step. A filter/search no-match state offers a clear action; an actually empty directory offers the create action only to managers.

**Role handoff:** Superadmin and Admin can manage employee, job, and department records. User sees active records in read-only mode. Salary and history entries are visible only when `View Job History` is granted; hiding these details in the client preview is not a substitute for server-side authorization.

**Responsive handoff:** At phone widths, summary cards stack, profile details become one column, and the timeline remains a single readable column. Directory tables scroll inside their own card. Verify the page at 1280px and 390px widths; no viewport-level horizontal overflow should be introduced.

## Screen behavior

### Sign in

- Email and password are required; password visibility is a button, not a second input.
- The submit control shows a busy label while authentication is in progress.
- Errors appear inline above the fields, including invalid credentials and account approval/block states.
- The recovery link leads to `/forgot-password`; registration leads to `/register`.

### Registration

- Collect name, work email, password, and confirmation.
- Passwords must match and be at least eight characters.
- Explain that real registrations require administrator approval. In preview mode, state clearly that no account is created.
- On success, the current prototype routes back to sign-in with a pending-registration query.
- Sign-in confirms the pending request when Supabase is configured; preview mode explains that neither registration nor sign-in is real.

### Password recovery

- Recovery must not reveal whether an email belongs to an account.
- When Supabase is configured, send the reset email and show a generic confirmation.
- In demo mode, clearly state that recovery email delivery is not configured.
- The reset route accepts a new password and confirmation; errors remain visible in the form. In preview mode, never imply that a password was changed.

### Main dashboard

- The top section identifies the workspace snapshot and exposes **View orders** and **View reports** navigation.
- Four KPI cards summarize customers, products, open orders, and revenue.
- The notification control opens an explicit empty state in the prototype; it is not connected to a notification service.
- Recent orders remain horizontally scrollable at narrow widths.
- Quick actions navigate to their corresponding workspace modules.

### Customers

- The directory summarizes total, active, and inactive customer records. Users see only the active-record count and cannot see management controls.
- Search matches customer number, name, address, and payment terms; status filters switch between Active, Inactive, and All.
- Customer profiles show the existing record fields: customer number, name, address, payment terms, status, and last activity.
- Add/Edit uses an automatically assigned customer number, required name, optional business address, and payment terms. Editing preserves the current active/inactive status.
- After adding a customer, the directory clears the prior search and returns to Active so the new record is visible; editing preserves the current view.
- Deactivate prompts for confirmation and moves a record to Inactive; Restore returns it to Active. These are demo-state changes and are lost on refresh.
- Empty results distinguish an empty directory from a search/filter with no matches and offer an appropriate recovery action. Whitespace-only required names show an inline validation error. These are client-side validation states; persistence/network errors need to be wired when real writes are added.

### Products and price history

- The catalog summarizes total, active, and active products without a current price. Search matches product code, description, and unit; status filters switch between Active, Inactive, and All.
- Product profiles use the existing fields: product code, description, unit, status, and price records. Product codes are assigned automatically; editing preserves an inactive product's status.
- The **Price history** action opens a product-specific timeline. Each record has a USD amount and effective date; the latest date on or before the user's local calendar date is the current price, and future-dated prices are marked Scheduled.
- Add/Edit price rejects non-positive amounts and duplicate effective dates for the same product. Delete requires confirmation and explains that removing the current price can make a previous price current.
- Empty catalog/history states offer role-appropriate next steps. Whitespace-only required product fields show an inline validation error. Price validation also explains invalid amounts and duplicate effective dates; persistence/network errors need to be wired when real writes are added.
- User preview can inspect active catalog entries and price history but cannot add or change records. Product and price changes live in React page state and reset on refresh.
- After adding a product, the catalog clears the prior search and returns to Active so the new record is visible; editing preserves the current view.

### Sales entry and line items (Sprint 4 hi-fi mockup)

**Design rationale:** Keep sales entry focused on transaction details, itemized quantities, and a continuously updated total. Use the product's latest price effective on the selected sales date; do not imply that taxes or discounts are included.

**Layout and component structure:** Managers can start a sale from the Sales directory. The form collects an active customer, sales date, and optional employee, then presents editable product lines with quantity, effective unit price, line total, and remove action. A summary panel repeats the selected customer/date and line count, subtotal, and total. On phone widths, each line becomes a stacked card; at wider breakpoints, the editable rows use a horizontally scrollable table.

**Key interactions and role differences:** Add/remove lines, change quantities, and select products to update line and sale totals immediately. Products with no price effective on the selected date cannot be selected. Customer, at least one priced product, and positive quantities are required before saving; the user can cancel and return to Sales. The sales date determines price lookup, including after date changes. User preview is read-only and cannot create a sale.

**Prototype boundary:** Sales and line items are client-side preview state only; saving appends to the in-memory transaction list and refresh clears it. Sales entry does not calculate tax or discounts, reserve inventory, or record payments. Production integration must revalidate customer/product status and effective prices on the server and persist the transaction and its lines atomically.

### Payment register and customer balances (Sprint 4 hi-fi mockup)

**Design rationale:** Keep payment history separate from customer receivables so staff can review what was recorded and what is still due without confusing either with a payment processor or bank reconciliation.

**Layout and component structure:** The **Payments** workspace has Payments and Customer balances tabs. The payment register summarizes recorded payments, collected amount, and outstanding amount, then lists payment reference, customer, sale, date, method, and amount. Customer balances shows open sales with payment terms, sale/due dates, paid amount, remaining balance, and a clear overdue/open state. Both lists have search and keep table overflow inside their card.

**Key interactions and role differences:** Superadmin and Admin previews can record a payment against one open sale. The form derives the customer from the selected sale, defaults the amount to its remaining balance, and prevents zero or over-balance entries; partial payments leave a recalculated balance. Due dates are derived from `Net N` terms; COD and Prepaid are due on the sale date. User preview can view payment and balance information but cannot record payments. Payment search can be cleared, and empty/no-match states offer recovery text.

**Prototype boundary:** Payment entries and balances are demo page state and reset on refresh. Recording a payment does not move funds, call a payment provider, or persist to a database. Sample payment fixtures make partial, paid, and overdue states visible. Production integration must authorize payment creation server-side, validate the open balance and customer/sale relationship transactionally, store an auditable payment allocation, and reconcile actual processor/bank results before treating funds as settled.

**Suggested shadcn/ui mapping:** Tabs, Card, Input, Select, Table, Badge, Button, and Alert. The current project uses its existing React and Tailwind patterns and does not add shadcn/ui dependencies for the prototype.

### Human Resources — Departments and Jobs (Sprint 3 hi-fi mockups)

**Design rationale:** Keep organization structure easy to scan and maintain with distinct department and job directories, visible active/inactive status, and employee counts. Job screens intentionally omit salary details; those belong to permission-controlled employee history.

**Layout and component structure:** The Human Resources workspace has keyboard-accessible Employees, Jobs, and Departments tabs. Department rows show code, name, description, employee count, status, and last activity. Job rows show code, title, department, assigned employee count, status, and last activity. Both directories use summary cards, clearable search, status filters, responsive horizontally scrollable tables, empty states, and add/edit dialogs.

**Key interactions and role differences:** Superadmin and Admin previews can search and filter, add or edit records, deactivate with confirmation, and restore inactive records. Search fields offer an inline clear action; new records clear the existing search and return to Active. User preview is read-only and shows active records only. Codes are assigned automatically; changes are preview-only and reset when leaving Human Resources or refreshing. Forms and confirmations keep keyboard focus within the dialog, close with Escape or backdrop click, and return focus to the trigger when dismissed.

**Suggested shadcn/ui components:** Tabs, Card, Input, Select, Table, Badge, Button, Dialog, and AlertDialog. The current project does not include shadcn/ui, so the wireframe uses the existing React and Tailwind component patterns rather than adding dependencies.

### Human Resources — Employees and Profile (Sprint 3 hi-fi mockups)

**Design rationale:** Keep the employee directory focused on operational details, and make the two different HR states explicit: record status indicates soft deletion, while a separation date indicates that employment ended. Do not collect unrelated personal data or expose salary details in the profile. Sample hire dates and activity stamps are illustrative preview data.

**Layout and component structure:** The Employees tab includes employee-count cards, clearable search, separate record-status and employment-status filters, and a responsive directory. Rows show employee number/name, current department and job title, hire date, and employment state. Managers also see record status and last activity. Selecting **View profile** opens a focused profile with employment dates, current assignment (or most recent assignment for separated employees), and manager-only record metadata.

**Key interactions and role differences:** Superadmin and Admin previews can add/edit employee names and employment dates, deactivate records with confirmation, and restore inactive records. Hire dates are required; a separation date before the hire date is rejected. Deactivation changes only record status and never changes employment dates. Clearing an empty result resets search and both employee filters to All, so inactive records do not remain hidden. A truly empty directory offers **Add first employee** to managers; User preview distinguishes no current employees from a search with no matches. User preview is read-only and shows active records without a separation date; it hides record status, stamps, and management actions. The Human Resources navigation item is available to User so the read-only employee, job, and department screens can be reached. A separate permission-controlled timeline in the profile shows job and salary history only to users with the View Job History right.

**Suggested shadcn/ui components:** Tabs, Card, Input, Select, Table, Badge, Button, Dialog, and AlertDialog. The current project does not include shadcn/ui, so the wireframe uses the existing React and Tailwind component patterns rather than adding dependencies.

### Human Resources — Job History Timeline (Sprint 3 hi-fi mockup)

**Design rationale:** Present each effective-dated job-history row as a chronological event, with the current assignment easy to identify. Job title, department, and salary belong to the same history record; repeated titles can still represent a compensation change. Timeline dates and salary values are illustrative preview data, not real compensation records.

**Layout and component structure:** The employee profile includes a vertical timeline ordered newest first. Each event shows its effective date, job title, department, change type, and salary (formatted as PHP). The latest active event effective on or before today is marked **Current**. Managers also see the history row's status and last-activity stamp. Empty history and permission-restricted states retain the same profile context.

**Key interactions and role differences:** The timeline is read-only in this UI wireframe; adding and editing history records remain separate developer work. Superadmin and Admin previews can view the full timeline. User preview follows Alex Rivera's demo rights: the initial rights do not include **View Job History**, so the timeline and compensation stay hidden behind a restricted-access state. Granting the right to Alex in User Management updates the User preview to show active history rows without management metadata. UI visibility is not server-side authorization.

**Suggested shadcn/ui components:** Card, Badge, Separator, and a custom accessible ordered-list timeline. The current project does not include shadcn/ui, so the timeline uses existing React and Tailwind patterns.

### User management

- Summary cards and status counts reflect only accounts visible to the selected role.
- Search matches name, email, or role. Status filters cover All, Active, Pending, and Blocked.
- Pending accounts expose **Approve**; other accounts expose **Block** or **Unblock**.
- Superadmins can manage rights for all listed accounts. Admins can manage rights for User accounts only.
- The Add user form collects full name, email, and an allowed role.
- Empty results should retain the page structure and offer a way to revise the filter/search.

### Rights editor

- The five modules contain 36 action/report rights in total: Customer (3), Product (6), Human Resources (13), Sales (7), Reports (7).
- Module navigation shows selected/total rights. The active module exposes individual controlled checkboxes.
- **Select all**, **Clear**, and the module checkbox operate only on the active module.
- Rights changes are a draft until **Save rights** is selected. **Cancel**, close, or clicking the backdrop discards the draft.
- On small screens, module navigation scrolls horizontally; the permission content remains vertically scrollable.

## Responsive and accessibility requirements

- The auth brand panel is shown at large breakpoints; smaller screens use the compact brand header and a single-column form.
- ERP navigation collapses behind the mobile menu below the desktop breakpoint.
- Keep account tables horizontally scrollable instead of squeezing action controls.
- Keep dialog footers visible while long permission lists scroll.
- Keep authentication inputs at least 16px on phone widths to prevent browser auto-zoom and improve legibility.
- Use semantic headings, associated form labels, accessible names for icon-only controls, `aria-pressed` for status filters, and `role="dialog"` or `role="alertdialog"` with `aria-modal="true"` for modal flows.
- Keyboard users must be able to reach every input, filter, action, dialog control, and module selector. Modal focus stays inside the open dialog, Escape closes it even after keyboard navigation, and focus returns to the opener or the HR content panel if the opener was removed. Focus indicators must remain visible.

## Prototype boundary and integration handoff

The screens are UI prototypes, not an authorization boundary:

- Dashboard metrics, order rows, users, rights, products, and price history are demo fixtures.
- User approval/blocking, rights updates, and product/customer/price changes live in React page state and are lost on refresh.
- The role selector is a visual/demo control; it is not proof of identity or authorization.
- Login and registration call Supabase Auth only when the public Supabase URL and publishable key are configured. The user-management and rights controls are not yet wired to database writes.

Before production use:

1. Load the signed-in user and role from a trusted server session; remove the client-side role selector as an authorization mechanism.
2. Read and write user/profile/permission records through server-validated Supabase operations.
3. Enforce row-level security and permission checks on every protected server operation; hiding a button is not access control.
4. Persist approval/block state and permission changes transactionally, including last-active-Superadmin safeguards.
5. Append audit records for account status and rights changes, and surface persistence failures without success-shaped fallback UI.
6. Add duplicate-email handling, loading/empty/error states from real data, pagination for larger directories, and an audit/history view.
7. Configure the Supabase password-recovery redirect and verify expired/reused recovery links.

## Handoff acceptance checks

- `npm run lint` and `npm run build` pass from `web/`.
- Verify the four auth routes render at desktop and mobile widths; show/hide password controls work.
- Verify dashboard actions open the correct module and the main navigation returns to Dashboard.
- In Human Resources, switch among Employees, Jobs, and Departments; search and filter job/department directories; create/edit records; cancel and confirm deactivation; restore inactive rows; and verify User preview is read-only.
- Confirm each HR search field has a clear action when populated. Open each form and the confirmation dialog, tab past its last control, verify focus wraps inside, use Escape and backdrop dismissal, and confirm focus returns to the opener.
- In the employee directory, search by number/name/job/department; filter record status independently from current/separated employment; view a profile; add/edit a record; and verify separation-date validation.
- Verify employee no-match clearing resets both filters to All; verify an empty directory offers Add first employee and a separated profile labels its assignment as most recent.
- Confirm employee deactivation and restoration change only record status, not hire or separation dates. Verify User sees only current active records and no status, stamp, or management controls.
- Verify the profile timeline orders effective-dated job changes newest first and marks the latest effective active record as Current.
- Verify Superadmin/Admin can view history and salary; User without View Job History sees only the restricted state, then grant Alex the right and confirm the User preview shows active history without status/stamps.
- Verify timeline manager metadata is hidden for User, and the empty-history state retains the profile layout.
- At phone width, verify the HR tables scroll inside their own container without causing page-level horizontal overflow; confirm job catalog rows do not expose salary data.
- At 1280px and 390px widths, confirm the Sprint 3 HR title, summary cards, controls, profile, and timeline preserve their intended hierarchy and readable spacing.
- Search/filter customers; open a profile; add and edit a customer; verify editing an inactive customer preserves its status and that Deactivate/Restore updates the directory.
- Search customers with no matches and confirm the empty state offers a clear-filter action. Submit a whitespace-only name and verify the inline error.
- Search/filter products; add and edit a product; verify Deactivate/Restore and read-only User preview behavior.
- Search products with no matches and confirm the empty state offers a clear-filter action. Submit whitespace-only product data and verify the inline error.
- Open product price history; add, edit, and delete an effective-dated price; verify current price uses the latest effective date on or before today and future dates remain Scheduled.
- Confirm deleting a customer/product asks before deactivation, deleting a price asks before removal, and Cancel leaves each record unchanged.
- In Sales, start a new sale, verify active customers and employees are selectable, and confirm product choices use the latest price effective on the chosen sales date. Products without an effective price are disabled.
- Verify changing products and quantities updates line totals, subtotal, and total; adding/removing lines updates the line count; zero/negative quantities and missing required details block saving.
- Save a valid sale and confirm it appears in the Sales directory; cancel a draft and confirm it is not added. Verify User preview cannot start or save a sale.
- At phone width, verify line-item cards remain within the page with no document-level horizontal scrolling; at wider widths, verify the table scrolls within its own container.
- In Payments, verify seeded payment history, collected totals, search/clear behavior, and Customer balances totals and terms-based due dates.
- Record full and partial payments against open sales; verify the customer is derived from the sale, the amount defaults to the current balance, overpayments and non-positive amounts are rejected, and balances recalculate after saving.
- Verify User preview can inspect payments and balances but cannot record a payment; confirm payment actions are labeled preview-only and do not imply that funds moved.
- At phone width, verify payment and balance tables scroll inside their cards without page-level horizontal overflow; confirm the payment form stacks into a readable single column.
- Search and each user status filter update the directory and counts.
- Approve, block, and unblock update the demo row state.
- In the rights editor, toggle one right, switch modules, and confirm the draft remains; save and reopen to confirm it persists for the page session.
- Cancel and backdrop-close after changing a right; reopen and confirm the unsaved draft was discarded.
- Test dialogs at phone width, keyboard navigation, and empty search results.
- Verify registration success feedback, preview-mode disclosures, and the notification empty state.
