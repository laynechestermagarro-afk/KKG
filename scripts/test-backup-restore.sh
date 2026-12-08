#!/usr/bin/env sh
set -eu

repo_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
test_dir=$(mktemp -d "${TMPDIR:-/tmp}/hope-backup-test.XXXXXX")
trap 'rm -rf "$test_dir"' EXIT HUP INT TERM
mock_bin="$test_dir/bin"
mkdir -p "$mock_bin"

cat >"$mock_bin/pg_dump" <<'MOCK'
#!/usr/bin/env sh
set -eu
archive=""
while [ "$#" -gt 0 ]; do
  if [ "$1" = "--file" ]; then archive=$2; shift 2; else shift; fi
done
[ -n "$archive" ] || exit 20
printf 'mock custom-format database archive\n' >"$archive"
MOCK

cat >"$mock_bin/pg_restore" <<'MOCK'
#!/usr/bin/env sh
set -eu
if [ "${1:-}" = "--list" ]; then
  [ -s "$2" ]
  exit
fi
printf '%s\n' "$*" >>"$HOPE_RESTORE_LOG"
MOCK

chmod +x "$mock_bin/pg_dump" "$mock_bin/pg_restore"
archive="$test_dir/test.dump"
restore_log="$test_dir/restore.log"
passfile="$test_dir/pgpass"
: >"$passfile"

PATH="$mock_bin:$PATH" PGPASSFILE="$passfile" \
HOPE_DB_HOST=db.example.test HOPE_DB_PORT=5432 HOPE_DB_NAME=hope_test \
HOPE_DB_USER=postgres HOPE_RESTORE_LOG="$restore_log" \
  sh "$repo_root/scripts/backup-restore-supabase.sh" backup "$archive"

[ -s "$archive" ] || { echo "Backup action did not create an archive." >&2; exit 1; }

PATH="$mock_bin:$PATH" PGPASSFILE="$passfile" \
HOPE_DB_HOST=db.example.test HOPE_DB_PORT=5432 HOPE_DB_NAME=hope_test \
HOPE_DB_USER=postgres HOPE_RESTORE_LOG="$restore_log" \
  sh "$repo_root/scripts/backup-restore-supabase.sh" restore "$archive"

grep -q -- '--single-transaction' "$restore_log"
grep -q -- '--no-owner' "$restore_log"
if grep -q -- '--clean' "$restore_log"; then
  echo "Default restore should not drop existing objects." >&2
  exit 1
fi

echo "Backup/restore command-flow test passed using mocked PostgreSQL client tools."
