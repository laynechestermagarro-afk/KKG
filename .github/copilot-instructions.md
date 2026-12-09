# Global Copilot Instructions

- Tech Stack: Next.js (App Router), Tailwind CSS, Supabase Auth & Database.
- User Roles: superadmin, admin, user. Default role for new signups is 'user'; make team members superadmin with supabase/templates/bootstrap-team-superadmins.sql.
- Security: Enable Row Level Security (RLS) on all Supabase tables.
- Git Strategy: Never commit directly to main branch. Always create feature branches.
