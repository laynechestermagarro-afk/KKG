#!/usr/bin/env sh
set -eu

repo_root="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$repo_root"

if [ "${1:-}" = "--apply" ]; then
  shift
  npx supabase db push "$@"
else
  npx supabase db push --dry-run "$@"
fi
