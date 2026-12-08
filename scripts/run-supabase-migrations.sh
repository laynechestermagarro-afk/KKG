#!/usr/bin/env sh
set -eu

usage() {
  cat <<'HELP'
Usage: scripts/run-supabase-migrations.sh --project-ref PROJECT_REF [--apply]

Default: link to the hosted project, show migration status, and preview pending
migrations. --apply pushes all pending root supabase/migrations to that project.
This script uses Supabase CLI and does not start Docker or a local database.
HELP
}

project_ref=""
apply=false
while [ "$#" -gt 0 ]; do
  case "$1" in
    --project-ref|-p)
      [ "$#" -ge 2 ] || { usage >&2; exit 2; }
      project_ref="$2"
      shift 2
      ;;
    --apply)
      apply=true
      shift
      ;;
    --help|-h)
      usage
      exit 0
      ;;
    *)
      usage >&2
      exit 2
      ;;
  esac
done

case "$project_ref" in
  "") usage >&2; exit 2 ;;
  *[!a-z0-9]*) echo "Project ref must contain lowercase letters and digits only." >&2; exit 2 ;;
esac
[ "${#project_ref}" -eq 20 ] || { echo "Project ref must be 20 characters." >&2; exit 2; }

repo_root="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
cd "$repo_root"

npx supabase link --project-ref "$project_ref"
npx supabase migration list

if [ "$apply" = true ]; then
  echo "Applying all pending migrations to the linked hosted database."
  npx supabase db push
else
  echo "Previewing pending migrations only; no database changes will be applied."
  npx supabase db push --dry-run
fi
