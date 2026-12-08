# Sprint 4 verification plan

## Automated checks

Run from `web/`:

```sh
npm run lint
npx tsc --noEmit
npm test
npm run build
```

## Database-backed acceptance flow

Apply the root migrations through `20261208140000_sprint4_sales_reports_audit.sql`, then sign in with a test user and verify:

1. Create a sale with an active customer, active salesperson, and a product with multiple prices. Confirm the transaction number is unique, each line uses the latest price effective on the sales date, and the header total equals the sum of line totals.
2. Add, edit, and delete a line. Confirm the total recalculates, the detail audit events appear, the last line cannot be removed, and the total cannot be reduced below payments received.
3. Record a partial payment and then the remaining payment. Confirm overpayment is rejected, balance reaches zero, payment numbers are unique, and payment events appear in the audit log.
4. Soft-delete a sale and restore it. Confirm its status and stamp change and both actions are logged.
5. Run all seven reports with date ranges, Top N, and employee filters. Confirm report rights are checked on the API, and print / Save as PDF show the selected report output.
6. Compare per-sale and per-customer balances against the recorded sales and payments.
7. Confirm audit log access is denied to Admin and User and available to Superadmin with filters.

Live database verification was not run from this checkout because it has no local Supabase environment credentials.
