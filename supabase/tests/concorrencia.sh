#!/usr/bin/env bash
# Chamadas simultâneas em conexões separadas. Executado por run.sh.
set -uo pipefail
falhas=0
confere() { if [ "$2" = "$3" ]; then echo "  ok: $1 ($2)"; else echo "  FALHOU: $1 (esperado $3, obtido $2)"; falhas=1; fi; }
valor() { sql -c "$1"; }
# paralelo TOTAL COMANDO: {n} vira o número da chamada. 40 conexões ao mesmo tempo.
umavez() { sql -c "set role authenticated" -c "$(sed "s/{n}/$1/g" <<< "$2")" 2>&1; }
export -f umavez
paralelo() { seq 1 "$1" | xargs -P 40 -I@@ bash -c 'umavez "$@"' _ @@ "$2" > "$DIR/saida"
  # Só são aceitas as recusas previstas; qualquer outro erro é falha.
  local outros; outros=$(grep 'ERROR' "$DIR/saida" | grep -vcE 'Limite de|Entre com sua conta')
  [ "$outros" = 0 ] || { echo "  FALHOU: $outros erros inesperados:"; grep ERROR "$DIR/saida" | sort | uniq -c | head -3; falhas=1; }
}

valor "set role authenticated; select t.sou(1); select t.nova('livre');" >/dev/null
VAGA=$(valor "select id from public.vagas limit 1")
INF=$(valor "select id from public.informes limit 1")

paralelo 50 "select t.sou(2); select public.informar('$VAGA', 'ocupada')"
confere "50 informes simultâneos do mesmo usuário: passam 30" "$(valor "select count(*) from public.informes where autor = t.id(2)")" 30

paralelo 40 "select t.sou(3); select t.nova('livre', -8.05 - {n} * 0.0005)"
confere "40 vagas novas simultâneas: passam 20" "$(valor "select count(*) from public.vagas where criado_por = t.id(3)")" 20

paralelo 20 "select t.sou(10 + {n}); select t.nova('livre', -8.0777, -34.8777)"
confere "20 pessoas publicam o mesmo local: 1 vaga" "$(valor "select count(*) from public.vagas where lat = -8.0777")" 1
confere "  e 20 informes nela" "$(valor "select count(*) from public.informes i join public.vagas v on v.id = vaga_id where lat = -8.0777")" 20

valor "insert into public.vagas (tipo, lat, lng) select 'rua', -8.1 - n * 0.0005, -34.92 from generate_series(1, 40) n" >/dev/null
valor "create table t.alvo as select id, row_number() over () n from public.vagas where lng = -34.92; grant select on t.alvo to authenticated" >/dev/null
paralelo 40 "select t.sou(4); select public.denunciar_vaga((select id from t.alvo where n = {n}), 'proibido')"
confere "40 denúncias simultâneas do mesmo usuário: passam 20" "$(valor "select count(*) from public.alertas where usuario = t.id(4)")" 20
paralelo 20 "select t.sou(10 + {n}); select public.denunciar_vaga('$VAGA', 'proibido')"
confere "20 pessoas denunciam o mesmo local: 20 denúncias" "$(valor "select count(*) from public.alertas where vaga_id = '$VAGA'")" 20

# Votos num informe vigente.
valor "delete from public.informes where vaga_id = '$VAGA' and id <> '$INF'" >/dev/null
paralelo 20 "select t.sou(10 + {n}); select public.votar('$INF', true)"
confere "20 votos simultâneos no mesmo informe: 20 votos" "$(valor "select count(*) from public.votos where informe_id = '$INF'")" 20
confere "  e 1 acerto para o autor" "$(valor "select acertos || '/' || erros from public.perfis where id = t.id(1)")" "1/0"
paralelo 90 "select t.sou(5); select public.votar('$INF', {n} % 2 = 0)"
confere "90 trocas de voto simultâneas: 30 recusadas" "$(grep -c '^ERROR.*Limite de avaliações' "$DIR/saida")" 30

# A avalia B enquanto B avalia A: a ordem errada das travas causaria deadlock.
valor "set role authenticated; select t.sou(41); select t.nova('livre', -8.0601, -34.9001); select t.sou(42); select t.nova('livre', -8.0605, -34.9005);" >/dev/null
IA=$(valor "select id from public.informes where autor = t.id(41)"); IB=$(valor "select id from public.informes where autor = t.id(42)")
ANTES=$(grep -c 'deadlock detected' "$DIR/log")
cruzar() { for n in $(seq 1 50); do echo "select public.votar('$2', $((n % 2)) = 1);"; done | sql -c "set role authenticated" -c "select t.sou($1)" -f - 2>&1; }
for r in 1 2 3; do
  valor "$( [ "$(valor "select to_regclass('public.acoes') is not null")" = t ] && echo "delete from public.acoes")" >/dev/null 2>&1
  cruzar 41 "$IB" > /dev/null & cruzar 42 "$IA" > /dev/null & wait
done
confere "votos cruzados sem deadlock" "$(($(grep -c 'deadlock detected' "$DIR/log") - ANTES))" 0

# Contas apagadas enquanto votam: nada pode sobrar nem travar.
valor "set role authenticated; select t.sou(43); select t.nova('livre', -8.0611, -34.9011)" >/dev/null
IC=$(valor "select id from public.informes where autor = t.id(43)")
ANTES=$(grep -c 'deadlock detected' "$DIR/log")
paralelo 40 "select t.sou(45 + {n} % 10); select public.votar('$IC', true); select public.apagar_meus_dados()"
confere "votar e apagar a conta ao mesmo tempo sem deadlock" "$(($(grep -c 'deadlock detected' "$DIR/log") - ANTES))" 0
confere "  reputações iguais às recalculadas do zero" "$(valor "
  select count(*) from public.perfis p left join lateral (
    select count(*) filter (where s > 0) a, count(*) filter (where s < 0) e from (
      select sum(case when confirma then 1 else -1 end) s from public.informes i join public.votos v on v.informe_id = i.id where i.autor = p.id group by i.id) x
  ) c on true where (p.acertos, p.erros) is distinct from (c.a::int, c.e::int)")" 0
exit $falhas
