# [S1-SM-01] Repository Setup, Branch Protection & Templates

- **Task ID:** `S1-SM-01`
- **Sprint / Week:** Sprint 1, Week 1 (Due: Sprint Day 1)
- **Owner:** Scrum Master
- **Repository:** `laynechestermagarro-afk/KKG` (**HOPE, Inc. ERP**)

---

## 1. Repository Governance Objectives

1. Prevent direct commits and accidental force-pushes to `main`.
2. Enforce **1 planned task = 1 feature branch = 1 Pull Request** across all 5 roles.
3. Standardize Pull Request descriptions, User Stories, Bug Reports, and Database Migration issues via `.github/` templates.
4. Keep credentials, `.env*` files, and database backups out of Git history.

---

## 2. Branch Protection Rules for `main`

Configure in GitHub under **Settings → Branches → Branch protection rules → Add rule**:

| Setting | Configured Value | Why |
| :--- | :--- | :--- |
| **Branch name pattern** | `main` | Protects the production/integration branch |
| **Require a pull request before merging** | Enabled (`1` approving review) | Ensures peer review on every change |
| **Dismiss stale pull request approvals when new commits are pushed** | Enabled | Guarantees re-review after major edits |
| **Require conversation resolution before merging** | Enabled | Prevents unresolved review feedback from slipping in |
| **Require linear history** *(optional)* | Recommended (Squash or Merge commits allowed per team agreement) | Keeps history traceable to Task IDs |
| **Do not allow bypassing the above settings** | Enabled for standard workflow (Lead override only for emergencies) | Keeps all contributors on the same standard |
| **Allow force pushes** | Disabled | Protects commit history |
| **Allow deletions** | Disabled | Prevents accidental deletion of `main` |

---

## 3. Branch Naming & Commit Conventions

| Prefix | Use Case | Example |
| :--- | :--- | :--- |
| `feat/` | New user story or module task | `feat/S2-DEV-01-customer-list-search-filter` |
| `fix/` | Bug fix or post-review hardening | `fix/audit-log-live-schema` |
| `docs/` | Documentation, handoffs, Scrum artifacts | `docs/S1-SM-02-sprint1-board-roadmap` |
| `chore/` | Repo setup, tooling, CI/config | `chore/S1-SM-01-repo-setup-templates` |
| `test/` | Standalone test plans or automated test suites | `test/S1-TST-04-permission-matrix` |

**Commit & PR Title Format:**
```text
[<Task-ID>] <Concise imperative description>
```
Example: `[S1-DEV-03] Implement login, logout, and first-login password setup`

---

## 4. Installed GitHub Templates

| Template Path | Purpose |
| :--- | :--- |
| `.github/PULL_REQUEST_TEMPLATE.md` | Standardized PR summary, module scope, security/permission checklist, and verification steps |
| `.github/ISSUE_TEMPLATE/user-story.md` | Sprint story template with role, Given/When/Then acceptance criteria, and planned branch |
| `.github/ISSUE_TEMPLATE/bug-report.md` | Defect template with severity, role/rights tested, repro steps, and expected vs. actual behavior |
| `.github/ISSUE_TEMPLATE/database-migration.md` | DBA migration checklist covering RLS, `ON DELETE RESTRICT`, and dry-run preview |
| `.github/ISSUE_TEMPLATE/config.yml` | Links issue creators directly to the Database Setup Guide and Team Working Agreement |

---

## 5. Step-by-Step PR Workflow for Team Members

```powershell
# 1. Start from an up-to-date main branch
git checkout main
git pull origin main

# 2. Create your task branch
git checkout -b feat/S1-DEV-01-project-scaffold

# 3. Make focused edits, run checks (from web/: npm test, npx tsc --noEmit, npm run lint)
git status
git add <files>
git commit -m "[S1-DEV-01] Initialize Next.js project scaffold and Supabase connection"

# 4. Push and open a Pull Request using the PR template
git push -u origin feat/S1-DEV-01-project-scaffold
```
