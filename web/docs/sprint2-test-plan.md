# Sprint 2 catalog test plan

Use a non-production Supabase project with the Sprint 1 and Sprint 2 migrations applied.

## Access checks

- With a User who has no Customer rights, the Customer module is absent and `GET /api/customers` returns 403.
- Repeat for Products and price history.
- Grant only `add_customer`; verify list access and create succeed, while edit, delete, and restore return 403.
- Verify `edit_customer` permits edit and restore, but not create or soft delete.
- Verify `delete_customer` permits soft delete, but not edit or restore.
- Repeat the action matrix for Products and Add/Edit/Delete price rights.
- Verify Admin and Superadmin can use the modules.

## Catalog behavior

- Search by code, name/description, address/terms, and unit; verify search and status filters combine correctly.
- Create records with valid fields, then retry duplicate codes and invalid lengths, terms, and units.
- Edit existing records and refresh to confirm changes persist.
- Soft delete, verify hidden in Active, visible in Inactive/All, then restore and refresh.
- Add, edit, and soft-delete price entries. Try duplicate effective dates, impossible dates, non-positive amounts, and more than two decimals.
- Verify a scheduled future price does not become current early, and deleting the current price promotes the latest remaining effective price.
