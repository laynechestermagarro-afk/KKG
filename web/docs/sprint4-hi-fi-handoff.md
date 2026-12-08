# Sprint 4 Hi-fi Mockups and Handoff

**Plan item:** S4-UIX-04 — Hi-fi mockups and handoff notes (Sprint 4, sprint day 5).

**Scope carried forward:** S4-UIX-01 Sales entry and line items; S4-UIX-02 Payment and balance screens; S4-UIX-03 seven Reports and Audit Log design.

## Mockup locations

These are interactive hi-fi mockups in the running Hope ERP preview, using the shared Hope palette and responsive patterns:

| Screen | Open in the app | Implementation / design notes |
|---|---|---|
| Sales list | Sidebar → Sales | `src/app/page.tsx` → `renderSales()` |
| New Sale | Sales → **New sale** | Header fields, editable line items, live totals, sticky summary |
| Payments | Sidebar → Payments & balances → **Payments** tab | Payment register, search, summary figures |
| Customer balances | Payments & balances → **Customer balances** tab | Outstanding per-sale balance, due date, and status |
| Record payment | Payments → **Record payment** | Select open sale, enter payment details, review remaining balance |
| Reports | Sidebar → Reports | `src/components/report-center.tsx`; seven reports and print/PDF |
| Audit Log | Reports → **View audit log** (Superadmin preview) | Read-only audit events and filters |

The Reports and Audit Log wireframe, report catalogue, and states are detailed in [Sprint 4 Reports and Audit Log design](./sprint4-reports-audit-design.md). Shared typography, spacing, color, accessibility, and responsive rules remain in the [main UI handoff](./ui-handoff.md).

## Visual system and component direction

- Light-first ERP UI: slate text and borders, white cards, pale gray canvas, blue primary actions, and teal section labels.
- Use one clear title and short explanation per page. Group related fields into labeled cards, preserve whitespace between sections, and align actions consistently at the right edge of the section header or form footer.
- Use readable body text and labels, visible keyboard focus, and explicit text alongside status colors. Keep long lists in their card-level scroll container.
- Suggested shadcn/ui equivalents: `Card`, `Input`, `Select`, `Button`, `Table`, `Badge`, `Tabs`, `Alert`, and `Separator`. Use a semantic `<form>` for create flows and a summary `<aside>` for totals. The current repo uses custom Tailwind components and has no shadcn/ui or Lucide dependency; this handoff maps the patterns without adding new packages.

## Sales: New Sale

### Layout

```text
┌───────────────────────────────────────────────────────────────────┐
│ Transactions / Sales                                    [Back]     │
│ New sale                                                           │
│ Add customer and transaction details, then build priced items.    │
├───────────────────────────────────────────────────────────────────┤
│ Sale information                              [Customer] [Date]    │
│                                               [Sales employee]     │
├────────────────────────────────────────────────────┬──────────────┤
│ Line items                                  [+ Add] │ Sale summary │
│ Product             Quantity  Unit price  Total     │ Customer     │
│ [Select product]       [ 1 ]   $13.75     $13.75    │ Sale date    │
│ [Select product]       [ 2 ]   $48.50     $97.00    │ 2 line items │
│                                                     │ Total $110.75│
│ Taxes and discounts are not included.              │ [Save sale]  │
└────────────────────────────────────────────────────┴──────────────┘
```

### Behavior and roles

- New Sale is available to Superadmin and Admin. User can review the Sales list but cannot start or save a sale.
- Require an active customer, sales date, and at least one valid product line. The employee selector uses active employees.
- Product options show the price effective on the selected sales date. Products without an applicable price are unavailable. Changing the date recalculates displayed prices and totals.
- Quantity must be greater than zero. Add/remove line controls update the line count, line amounts, and sale total immediately.
- The transaction number, status, and stamp are system-generated. Do not make these editable in the form.
- The summary identifies the selected customer, date, line count, subtotal, and total. Clearly state that taxes and discounts are excluded.
- Save creates the transaction and detail lines together. Cancel/back discards the draft. Show validation above the form and retain entered values so users can correct errors.

### Responsive behavior

- Desktop: sale information and lines use the main column; summary sits in a narrower sticky side panel.
- Phone: summary follows the form content; each detail line becomes a stacked card with product, quantity, price, amount, and remove action. Avoid page-level horizontal scrolling.

## Payments and balances

### Payments register

- Use two tabs: **Payments** and **Customer balances**.
- Payments columns: receipt/reference, customer, sale, date, method, and amount. Search matches payment, sale, customer, method, and reference.
- Summary cards show payment count, total collected, and outstanding amount. Clearly label these as recorded preview totals until the database is connected.
- User has read-only access; Superadmin and Admin may record a payment against an open sale.

### Customer balances

- Show customer and sale, terms, sale date, due date, paid amount, remaining balance, and status.
- Due date is sale date plus Net N days; COD and Prepaid are due on the sale date. Status text distinguishes Paid, Overdue, Due today, and Open.
- Default to open balances and provide search/clear. Make the balance amount and overdue state easy to scan without relying on color alone.

### Record payment form

```text
┌───────────────────────────────────────────────────────────────────┐
│ Finance / Payments                                      [Back]     │
│ Record payment                                                     │
├────────────────────────────────────────────────────┬──────────────┤
│ Payment details                                    │ Balance      │
│ Sale [Open sale · customer · balance]              │ Customer     │
│ Payment date          Method                       │ Open balance │
│ Customer (from sale)  Reference (optional)         │ Payment      │
│ Amount                                                  Remaining │
│                                                     │ [Record]     │
└────────────────────────────────────────────────────┴──────────────┘
```

- Selecting a sale determines the customer and current open balance. Default amount to the remaining balance; allow a smaller partial amount.
- Require sale, date, method, and a positive amount. Reject amounts over the current balance. Update the remaining-balance preview as the amount changes.
- Cancel leaves the register unchanged. Successful recording updates the payment list and balance summary. State clearly that this preview records data only and does not move funds.
- Empty state: when no open balances exist, explain that there is nothing to pay and disable Record payment.
- User may view the register and balances but cannot see the Record payment action.

## Reports and Audit Log

- See [Sprint 4 Reports and Audit Log design](./sprint4-reports-audit-design.md) for the report selector, report-specific filters, seven result schemas, print/PDF layout, audit filters, roles, and empty/error states.
- Keep all report actions read-only. A user's report right must be checked before fetching results, not only before rendering a button.
- Audit Log is Superadmin-only, newest first, read-only, and searchable/filterable by timestamp, actor, action, entity, record ID, and details.

## Content and data rules

- Currency currently displays USD fixture values from the Student Guide. Confirm the final organization currency before release; keep currency formatting consistent across sales, payments, balances, and reports.
- Keep dates in a consistent locale and show explicit date labels. Use date-only parsing to avoid timezone shifts.
- Totals are derived from active line items and effective-dated price rows. Never present a total as independently editable.
- Preview rows are examples only. Replace them with live database results before production and remove or revise preview disclaimers only after persistence is implemented.

## Handoff checklist

- [ ] Desktop and phone mockups are available for Sales list, New Sale, Payments, Customer balances, Record payment, Reports, and Audit Log.
- [ ] New Sale shows required fields, current effective prices, editable lines, validation, empty lines, and the live total summary.
- [ ] Payment form demonstrates full and partial payment, over-balance error, no-open-balances state, and read-only User role.
- [ ] Balance view demonstrates open, due today, overdue, and paid statuses with visible text labels.
- [ ] Reports demonstrate all seven reports, filter variants, access denied, no results, stale-filter state, Print, and Save as PDF.
- [ ] Audit viewer demonstrates user/action/entity/date/text filtering, expandable details, empty/no-match state, and Superadmin-only entry.
- [ ] At 390px, filters and forms stack cleanly and wide tables scroll within cards. At desktop width, summary panels align with the content and actions remain easy to find.
- [ ] Keyboard focus is visible; controls have labels; dialogs/tabs use semantic roles; status meaning is not conveyed by color alone.
- [ ] Developers replace preview data and UI-only role gating with protected database queries and server-side authorization.
