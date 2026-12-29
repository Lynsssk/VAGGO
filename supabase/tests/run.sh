#!/usr/bin/env bash
# Sobe um Postgres temporário por etapa, aplica as migrações e roda os testes.
#   bash run.sh                   todas as migrações; para na primeira falha
#   ETAPAS=navegador bash run.sh  só uma etapa (aqui, o app no navegador ligado a este banco)
#   ATE=0001 bash run.sh          só até essa migração, listando as falhas (compara antes e depois)
#   PADRAO=novo bash run.sh      como projetos criados desde 2026: tabelas novas já não são expostas
set -euo pipefail
cd "$(dirname "$0")/.."
ETAPAS=${ETAPAS:-funcional seguranca concorrencia}
if [[ "$ETAPAS" == *" "* ]]; then
  for e in $ETAPAS; do ETAPAS=$e bash tests/run.sh; done
  exit
fi
BIN=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}
ATE=${ATE:-9999}
DIR=$(mktemp -d)
export BIN DIR PGDATABASE=postgres
como() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }
sql() { como "$BIN/psql" -h "$DIR" -U postgres -v ON_ERROR_STOP="${PARAR:-1}" -qAt "$@"; }
export -f como sql
[ "$(id -u)" = 0 ] && chown postgres "$DIR"
trap 'como "$BIN/pg_ctl" -D "$DIR/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
como "$BIN/initdb" -D "$DIR/db" -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null
# Com o pg_cron instalado, o agendamento é testado de verdade; sem ele, a 0002 avisa.
CRON=; [ -e "$("$BIN/pg_config" --pkglibdir)/pg_cron.so" ] && CRON="-c shared_preload_libraries=pg_cron -c cron.host=$DIR"
como "$BIN/pg_ctl" -D "$DIR/db" -o "-k $DIR -c listen_addresses='' -c max_connections=200 $CRON" -l "$DIR/log" -w start >/dev/null

echo "== $ETAPAS"
if [ "${PADRAO:-antigo}" = novo ]; then
  { grep -v '^alter default privileges' tests/simula_supabase.sql; cat tests/simula_rls_automatico.sql; } | sql
else sql < tests/simula_supabase.sql; fi
for f in migrations/*.sql; do n=$(basename "$f"); [[ "${n%%_*}" > "$ATE" ]] || sql < "$f"; done
sql < tests/apoio.sql
case "$ETAPAS" in
  navegador) node ../tests/navegador.cjs ;; # precisa do Playwright
  concorrencia) bash tests/concorrencia.sh ;;
  conferir) sql -c "delete from auth.users where id not in (t.id(1), t.id(2), t.id(3))" -f - < conferir.sql ;;
  *) PARAR=$([ "$ATE" = 9999 ] && echo 1 || echo 0) sql < "tests/$ETAPAS.sql" 2>&1 | grep -E 'ok:|FALHOU|ERROR' | sed -E 's/^.*(ok:|FALHOU)/  \1/' ;;
esac
