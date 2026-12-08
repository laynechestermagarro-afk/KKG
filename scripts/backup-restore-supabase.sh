#!/usr/bin/env sh
set -eu

usage() {
  cat <<'HELP'
Usage:
  scripts/backup-restore-supabase.sh backup [ARCHIVE.dump]
  scripts/backup-restore-supabase.sh restore ARCHIVE.dump [--clean]

Connection settings come from HOPE_DB_HOST. Optional settings:
HOPE_DB_PORT (5432), HOPE_DB_NAME (postgres), HOPE_DB_USER (postgres),
HOPE_DB_SSLMODE (require). If PGPASSFILE is unset, libpq prompts securely.

Backup uses pg_dump custom format. Restore expects a compatible target database.
--clean drops conflicting objects; it requires typing the target database name.
No Docker or Supabase CLI is used.
HELP
}

fail() { printf '%s\n' "$1" >&2; exit 2; }

action=${1:-}
[ -n "$action" ] || { usage >&2; exit 2; }
shift

case "$action" in
  backup)
    if [ "$#" -gt 1 ]; then usage >&2; exit 2; fi
    timestamp=$(date -u '+%Y%m%dT%H%M%SZ')
    archive=${1:-"backups/hope-$timestamp.dump"}
    clean=false
    ;;
  restore)
    [ "$#" -ge 1 ] || { usage >&2; exit 2; }
    archive=$1
    shift
    clean=false
    if [ "${1:-}" = "--clean" ]; then clean=true; shift; fi
    [ "$#" -eq 0 ] || { usage >&2; exit 2; }
    [ -f "$archive" ] || fail "Backup archive does not exist: $archive"
    ;;
  --help|-h)
    usage
    exit 0
    ;;
  *) usage >&2; exit 2 ;;
esac

: "${HOPE_DB_HOST:?Set HOPE_DB_HOST to the Supabase PostgreSQL host.}"
HOPE_DB_PORT=${HOPE_DB_PORT:-5432}
HOPE_DB_NAME=${HOPE_DB_NAME:-postgres}
HOPE_DB_USER=${HOPE_DB_USER:-postgres}
HOPE_DB_SSLMODE=${HOPE_DB_SSLMODE:-require}
export PGSSLMODE="$HOPE_DB_SSLMODE"

command -v pg_dump >/dev/null 2>&1 || fail "pg_dump was not found. Install the PostgreSQL client tools (version 17 recommended)."
command -v pg_restore >/dev/null 2>&1 || fail "pg_restore was not found. Install the PostgreSQL client tools (version 17 recommended)."

if [ "$action" = backup ]; then
  [ ! -e "$archive" ] || fail "Refusing to overwrite existing backup: $archive"
  umask 077
  case "$archive" in
    */*) archive_dir=${archive%/*}; [ -n "$archive_dir" ] || archive_dir=/ ;;
    *) archive_dir=. ;;
  esac
  mkdir -p "$archive_dir"
  printf 'Backing up database %s on %s to %s\n' "$HOPE_DB_NAME" "$HOPE_DB_HOST" "$archive"
  if [ -n "${PGPASSFILE:-}" ]; then
    pg_dump --format=custom --no-owner --file "$archive" \
      --host "$HOPE_DB_HOST" --port "$HOPE_DB_PORT" --username "$HOPE_DB_USER" \
      --dbname "$HOPE_DB_NAME"
  else
    pg_dump --password --format=custom --no-owner --file "$archive" \
      --host "$HOPE_DB_HOST" --port "$HOPE_DB_PORT" --username "$HOPE_DB_USER" \
      --dbname "$HOPE_DB_NAME"
  fi
  pg_restore --list "$archive" >/dev/null
  printf 'Backup verified: %s\n' "$archive"
  exit 0
fi

pg_restore --list "$archive" >/dev/null || fail "The archive is invalid or unreadable: $archive"
restore_args=""
if [ "$clean" = true ]; then
  [ -r /dev/tty ] || fail "--clean requires an interactive terminal."
  printf 'This will drop conflicting objects in database %s on %s. Type the database name to continue: ' "$HOPE_DB_NAME" "$HOPE_DB_HOST" >/dev/tty
  IFS= read -r confirmation </dev/tty
  [ "$confirmation" = "$HOPE_DB_NAME" ] || fail "Target confirmation did not match; restore cancelled."
  restore_args="--clean --if-exists"
fi

printf 'Restoring %s into database %s on %s\n' "$archive" "$HOPE_DB_NAME" "$HOPE_DB_HOST"
if [ -n "${PGPASSFILE:-}" ]; then
  # shellcheck disable=SC2086
  pg_restore --exit-on-error --single-transaction --no-owner $restore_args \
    --host "$HOPE_DB_HOST" --port "$HOPE_DB_PORT" --username "$HOPE_DB_USER" \
    --dbname "$HOPE_DB_NAME" "$archive"
else
  # shellcheck disable=SC2086
  pg_restore --password --exit-on-error --single-transaction --no-owner $restore_args \
    --host "$HOPE_DB_HOST" --port "$HOPE_DB_PORT" --username "$HOPE_DB_USER" \
    --dbname "$HOPE_DB_NAME" "$archive"
fi
printf 'Restore completed.\n'
