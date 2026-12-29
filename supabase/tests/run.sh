#!/usr/bin/env bash
# Sobe um Postgres temporário, aplica as migrações e roda os testes.
set -euo pipefail
cd "$(dirname "$0")/.."
BIN=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1)}
DIR=$(mktemp -d)
como() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }
[ "$(id -u)" = 0 ] && chown postgres "$DIR"
trap 'como "$BIN/pg_ctl" -D "$DIR/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
como "$BIN/initdb" -D "$DIR/db" -U postgres -A trust >/dev/null
como "$BIN/pg_ctl" -D "$DIR/db" -o "-k $DIR -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null
sql() { como "$BIN/psql" -h "$DIR" -U postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
for f in tests/simula_supabase.sql migrations/*.sql tests/testes.sql; do sql < "$f"; done
