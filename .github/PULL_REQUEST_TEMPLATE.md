## Summary

- **Task ID:** `S#-ROLE-##`
- **Sprint:** Sprint #
- **Related Issue:** Closes #

### What changed
- 
- 

## Module & Permission Scope

- [ ] Authentication / User Management / Rights
- [ ] Customer
- [ ] Product & Price History
- [ ] Human Resources
- [ ] Sales / Payments & Balances
- [ ] Reports / Audit Log
- [ ] Database / Migrations
- [ ] Documentation / Scrum Process

## Security & Quality Checklist

- [ ] Branched from latest `main` using `feat/<Task-ID>-...`, `fix/...`, `docs/...`, or `chore/...`
- [ ] No secrets, database passwords, `.env` files, or `SUPABASE_SERVICE_ROLE_KEY` values committed
- [ ] Server-side session and per-action rights checks enforced (UI visibility is not relied on alone)
- [ ] Soft-delete (`is_deleted`) and audit logging (`audit_log` / `stamp`) preserved where applicable
- [ ] Existing Sprint 1–4 routes, migrations, and tests remain intact

## Testing & Verification

Run from `web/` (check all that apply):
- [ ] `npm test` (Vitest)
- [ ] `npx tsc --noEmit`
- [ ] `npm run lint`
- [ ] `npm run build`
- [ ] Database migration previewed (`.\scripts\run-supabase-migrations.ps1`) / pgTAP checked

### Test Evidence / Notes
- 
