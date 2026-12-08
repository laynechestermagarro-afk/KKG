# Hope, Inc. ERP UI Handoff

## Scope

This handoff covers the current high-fidelity UI for:

- Sign in: `/login`
- Registration: `/register`
- Password recovery: `/forgot-password` and `/set-password`
- Main dashboard: `/`
- Customer directory and customer profile: select **Customers** in the application navigation
- Product catalog and price history: select **Products** in the application navigation
- User management: select **User Management** in the application navigation
- Rights editor: select **Manage rights** for an eligible account

The authentication screens share `src/components/auth-layout.tsx`. The dashboard, customer directory/profile, product catalog/price history, user list, and rights editor are rendered from `src/app/page.tsx`.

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

## Sprint 2 high-fidelity mockup map

The Sprint 2 high-fidelity mockups are interactive screens in `src/app/page.tsx`. Their layout and controls are intended for implementation review; record changes remain client-side preview state until persistence work is completed.

| Screen | Entry point | Mockup and handoff behavior |
| --- | --- | --- |
| Customer directory | **Customers** in the sidebar | Summary cards, searchable status-filtered directory, profile dialog, and Add/Edit dialog. The profile uses only the existing customer fields; management actions are unavailable in the User preview role. |
| Product catalog | **Products** in the sidebar or dashboard quick action | Summary cards, searchable status-filtered catalog, current price and effective date, automatic product code, and Add/Edit dialog. Products with no current price are called out directly in the row and summary. |
| Price history | **Price history** on a product row | Product-specific current-price summary and date-ordered timeline. Add/Edit collects amount and effective date; future prices are labeled Scheduled and do not replace the current price until effective. |

On narrow screens, catalog tables scroll within their own container rather than widening the page. Dialogs fit the viewport and scroll internally as needed. The product and price examples are fixtures; changes reset on refresh. The deletion-confirmation treatment belongs to the later Sprint 2 UIX state task.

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
- Deactivate moves a record to Inactive; Restore returns it to Active. These are demo-state changes and are lost on refresh.
- Customer confirmation, empty, and error states remain part of the later Sprint 2 UIX task.

### Products and price history

- The catalog summarizes total, active, and active products without a current price. Search matches product code, description, and unit; status filters switch between Active, Inactive, and All.
- Product profiles use the existing fields: product code, description, unit, status, and price records. Product codes are assigned automatically; editing preserves an inactive product's status.
- The **Price history** action opens a product-specific timeline. Each record has a USD amount and effective date; the latest date on or before today is the current price, and future-dated prices are marked Scheduled.
- Add/Edit price rejects non-positive amounts and duplicate effective dates for the same product. Delete removes a record in the local preview; confirmation is part of the later Sprint 2 UIX states.
- User preview can inspect active catalog entries and price history but cannot add or change records. Product and price changes live in React page state and reset on refresh.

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
- Use semantic headings, associated form labels, accessible names for icon-only controls, `aria-pressed` for status filters, and `role="dialog"` / `aria-modal="true"` for modal flows.
- Keyboard users must be able to reach every input, filter, action, dialog control, and module selector. Focus indicators must remain visible.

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
- Search/filter customers; open a profile; add and edit a customer; verify editing an inactive customer preserves its status and that Deactivate/Restore updates the directory.
- Search/filter products; add and edit a product; verify Deactivate/Restore and read-only User preview behavior.
- Open product price history; add, edit, and delete an effective-dated price; verify current price uses the latest effective date on or before today and future dates remain Scheduled.
- Search and each user status filter update the directory and counts.
- Approve, block, and unblock update the demo row state.
- In the rights editor, toggle one right, switch modules, and confirm the draft remains; save and reopen to confirm it persists for the page session.
- Cancel and backdrop-close after changing a right; reopen and confirm the unsaved draft was discarded.
- Test dialogs at phone width, keyboard navigation, and empty search results.
- Verify registration success feedback, preview-mode disclosures, and the notification empty state.
