#!/bin/bash
# CommonGround's own Postgres on port 5433, kept in .local/pg. It never touches the server on 5432.
set -euo pipefail
cd "$(dirname "$0")/.."
BIN=${PG_BIN:-/opt/homebrew/opt/postgresql@17/bin}; D="$PWD/.local/pg"
case "${1:-}" in
  start) [ -d "$D" ] || { mkdir -p .local; "$BIN/initdb" -D "$D" -U commonground -A trust -E UTF8 >/dev/null; }
         "$BIN/pg_ctl" -D "$D" -l "$PWD/.local/pg.log" -w \
           -o "-p 5433 -c listen_addresses=127.0.0.1 -c unix_socket_directories='' -c shared_buffers=256MB" start ;;
  stop)  "$BIN/pg_ctl" -D "$D" stop ;;
  load)  DB=${2:-commonground}; "$BIN/createdb" -h 127.0.0.1 -p 5433 -U commonground "$DB"
         "$BIN/psql" -h 127.0.0.1 -p 5433 -U commonground -d "$DB" -v ON_ERROR_STOP=1 -q -f server/db/schema.sql -f server/db/migrate.sql -f server/db/functions.sql ;;
  update) "$BIN/psql" -h 127.0.0.1 -p 5433 -U commonground -d "${2:-commonground}" -v ON_ERROR_STOP=1 -q -f server/db/migrate.sql -f server/db/functions.sql ;;
  psql)  shift; exec "$BIN/psql" -h 127.0.0.1 -p 5433 -U commonground "$@" ;;
  *) echo "usage: $0 start|stop|load [db]|update [db]|psql ..."; exit 1 ;;
esac
