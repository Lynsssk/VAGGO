#!/usr/bin/env bash
# Sobe Postgres temporários, aplica as migrações e roda os testes.
#   bash run.sh              todas as migrações; para na primeira falha
#   ETAPAS=navegador bash run.sh  só uma etapa (aqui, o app no navegador ligado a este banco)
#   ATE=0001 bash run.sh     só até essa migração, listando as falhas (compara antes e depois)
set -euo pipefail
cd "$(dirname "$0")/.."
BIN=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}
ATE=${ATE:-9999}
DIR=$(mktemp -d)
export BIN DIR
como() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }
sql() { como "$BIN/psql" -h "$DIR" -U postgres -v ON_ERROR_STOP="${PARAR:-1}" -qAt "$@"; }
export -f como sql
[ "$(id -u)" = 0 ] && chown postgres "$DIR"
trap 'como "$BIN/pg_ctl" -D "$DIR/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
como "$BIN/initdb" -D "$DIR/db" -U postgres -A trust >/dev/null
como "$BIN/pg_ctl" -D "$DIR/db" -o "-k $DIR -c listen_addresses='' -c max_connections=200" -l "$DIR/log" -w start >/dev/null

# "navegador" abre as telas do app falando com este banco e precisa do Playwright.
ETAPAS=${ETAPAS:-funcional seguranca concorrencia}
primeiro=1
for teste in $ETAPAS; do
  export PGDATABASE="t_$teste"
  como "$BIN/createdb" -h "$DIR" -U postgres "$PGDATABASE"
  echo "== $teste"
  # Os papéis são do servidor inteiro, então só o primeiro banco os cria.
  if [ "$primeiro" = 1 ]; then sql < tests/simula_supabase.sql; primeiro=0
  else grep -v '^create role' tests/simula_supabase.sql | sql; fi
  for f in migrations/*.sql; do n=$(basename "$f"); [[ "${n%%_*}" > "$ATE" ]] || sql < "$f"; done
  sql < tests/apoio.sql
  if [ "$teste" = navegador ]; then node ../tests/navegador.cjs
  elif [ "$teste" = concorrencia ]; then bash tests/concorrencia.sh
  else PARAR=$([ "$ATE" = 9999 ] && echo 1 || echo 0) sql < "tests/$teste.sql" 2>&1 | grep -E 'ok:|FALHOU|ERROR' | sed -E 's/^.*(ok:|FALHOU)/  \1/'; fi
done
