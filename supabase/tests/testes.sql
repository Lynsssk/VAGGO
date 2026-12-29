create schema t;
grant usage on schema t to anon, authenticated;
create function t.sou(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', case when n = 0 then '' else
    '00000000-0000-0000-0000-' || lpad(n::text, 12, '0') end, false) $$;
create function t.ok(c boolean, nome text) returns void language plpgsql as $$
begin if c is not true then raise exception 'FALHOU: %', nome; end if; raise notice 'ok: %', nome; end $$;
create function t.falha(cmd text, nome text) returns void language plpgsql as $$
begin
  begin execute cmd; exception when others then raise notice 'ok: % (%)', nome, sqlerrm; return; end;
  raise exception 'FALHOU, deveria dar erro: %', nome;
end $$;
create function t.area() returns jsonb language sql as $$ select public.vagas_na_area(-23.57, -46.67, -23.55, -46.64) $$;
create function t.nova(sit text, lat float8 default -23.56) returns uuid language sql as
  $$ select public.criar_vaga('rua', lat, -46.65, 'nenhuma', 'hospital', 'Em frente ao 100', '', sit) $$;
insert into auth.users select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid from generate_series(1, 9) n;

set role anon;
select t.sou(0);
select t.ok(t.area() = '[]', 'visitante consulta o mapa');
select t.falha($$select * from public.informes$$, 'visitante não lê tabelas');
select t.falha($$select t.nova('livre')$$, 'visitante não publica');

set role authenticated;
select t.falha($$select t.nova('livre')$$, 'papel sem usuário não publica');
select t.sou(1);
select t.falha($$select * from public.vagas$$, 'usuário não lê tabelas direto');
select t.falha($$update public.perfis set acertos = 99$$, 'usuário não mexe na reputação');
select t.falha($$select public.limpar_antigos()$$, 'usuário não roda limpeza');
select t.falha($$select public.usuario_atual()$$, 'auxiliar não é exposta');
select t.nova('livre');
select t.ok(jsonb_array_length(t.area()) = 1 and (t.area()->0->'info'->>'meu')::bool, 'autor vê a vaga como sua');
select t.ok(t.area()::text not like '%00000000-0000-0000-0000%', 'resposta não expõe usuários');
select t.falha($$select public.votar((t.area()->0->'info'->>'id')::uuid, true)$$, 'autor não vota em si');
select t.falha($$select public.informar((t.area()->0->>'id')::uuid, 'xpto')$$, 'situação inválida');
select t.falha($$select public.informar((t.area()->0->>'id')::uuid, 'livre', 10)$$, 'livre não aceita espera');

select t.sou(2);
select t.ok(t.nova('saindo', -23.56003) = (t.area()->0->>'id')::uuid, 'vaga a 3 m é a mesma');
reset role; delete from public.informes where situacao = 'saindo'; set role authenticated;
select public.votar((t.area()->0->'info'->>'id')::uuid, true);
select public.votar((t.area()->0->'info'->>'id')::uuid, true);
select t.ok((t.area()->0->'info'->>'confirmacoes')::int = 1 and (t.area()->0->'info'->>'peso_confirma')::float = 1
  and (t.area()->0->'info'->>'meu_voto')::bool, 'voto conta uma vez, com peso 1');
select t.sou(1);
select t.ok(public.minha_reputacao() = '{"acertos":1,"erros":0}', 'confirmação vira acerto');
select t.sou(2);
select public.votar((t.area()->0->'info'->>'id')::uuid, false);
select t.sou(1);
select t.ok(public.minha_reputacao() = '{"acertos":0,"erros":1}', 'trocar o voto recalcula');
select t.sou(3);
select public.votar((t.area()->0->'info'->>'id')::uuid, false);
select t.ok(t.area()->0->'info' = 'null', 'duas contestações derrubam o informe');

select public.informar((t.area()->0->>'id')::uuid, 'ocupada');
reset role;
update public.informes set criado_em = criado_em - interval '50 min', disponivel_em = disponivel_em - interval '50 min',
  renovado_em = renovado_em - interval '50 min', expira_em = expira_em - interval '50 min' where situacao = 'ocupada';
set role authenticated;
select t.sou(4);
select public.votar((t.area()->0->'info'->>'id')::uuid, true);
select t.ok((t.area()->0->'info'->>'expira_em')::timestamptz > now() + interval '59 min', 'confirmação renova a validade');
reset role; update public.informes set expira_em = now(); set role authenticated;
select t.sou(5);
select t.falha($$select public.votar((t.area()->0->'info'->>'id')::uuid, true)$$, 'não vota em expirada');

select public.denunciar_vaga((t.area()->0->>'id')::uuid, 'proibido');
select public.denunciar_vaga((t.area()->0->>'id')::uuid, 'proibido');
select t.ok((t.area()->0->>'alertas')::int = 1, 'denúncia conta uma vez por usuário');

select t.sou(6);
select public.informar((t.area()->0->>'id')::uuid, 'livre') from generate_series(1, 30);
select t.falha($$select public.informar((t.area()->0->>'id')::uuid, 'livre')$$, 'limite de informes por hora');
select t.ok((public.chance_por_regiao(-23.57, -46.67, -23.55, -46.64)->0->>'total')::int = 32, 'região agrega informes');
select t.falha($$select public.vagas_na_area(-30, -50, -20, -40)$$, 'área grande demais é recusada');

select t.sou(1);
select public.apagar_meus_dados();
reset role;
select t.ok((select count(*) from auth.users) = 8 and (select count(*) from public.vagas where criado_por is null) = 1
  and not exists (select 1 from public.informes where autor = '00000000-0000-0000-0000-000000000001'),
  'apagar dados remove o usuário e mantém o local');
