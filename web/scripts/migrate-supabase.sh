#!/usr/bin/env sh
set -eu

if [ -z "${SUPABASE_DB_URL:-}" ]; then
  echo "SUPABASE_DB_URL is required."
  echo "Example: SUPABASE_DB_URL='postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres'"
  exit 1
fi

for migration in supabase/migrations/*.sql; do
  echo "Applying $migration"
  psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f "$migration"
done
