-- ------------------------------------------------ catálogo: comparação com lista fixa
select t.ok((select array_agg(proname::text order by proname) from pg_proc
  where pronamespace = 'public'::regnamespace and has_function_privilege('authenticated', oid, 'execute'))
  = array['apagar_meus_dados','chance_por_regiao','criar_vaga','denunciar_vaga','informar','minha_reputacao','vagas_na_area','votar'],
  'só as 8 funções do app são executáveis por usuários');
select t.ok(not exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace
  and has_function_privilege('anon', oid, 'execute')), 'visitante não executa nenhuma função');
select t.ok(not exists (select 1 from pg_proc p where pronamespace = 'public'::regnamespace
  and (proacl is null or exists (select 1 from aclexplode(proacl) a where a.grantee = 0))), 'nenhuma função aberta a PUBLIC');
-- Gatilhos de evento são do Supabase (RLS automático), não do VAGGO, e não podem ser chamados.
select t.ok(not exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and prorettype <> 'event_trigger'::regtype
  and not coalesce(proconfig, '{}') @> array['search_path=""']), 'todas as funções têm search_path vazio');
select t.ok(not exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and prorettype <> 'event_trigger'::regtype and prosrc ~* '\mexecute\M'), 'nenhuma função usa SQL dinâmico');
select t.ok(not exists (select 1 from pg_class, unnest(array['anon','authenticated']) r
  where relnamespace = 'public'::regnamespace and relkind = 'r'
  and (not relrowsecurity or has_table_privilege(r, oid, 'select,insert,update,delete,truncate,references,trigger')
       or has_any_column_privilege(r, oid, 'select,insert,update,references'))), 'tabelas com RLS e sem nenhum privilégio');

-- ------------------------------------------------ privilégios futuros
create function public.teste_exposta() returns int language sql security definer set search_path = '' as $$ select count(*)::int from auth.users $$;
create table public.teste_tabela (x int);
create sequence public.teste_seq;
create schema teste_outro; grant usage on schema teste_outro to anon, authenticated;
create function teste_outro.exposta() returns int language sql security definer set search_path = '' as $$ select 1 $$;
set role anon;
select t.falha('select public.teste_exposta()', '42501', 'função nova: visitante não executa');
select t.falha('select teste_outro.exposta()', '42501', 'função nova em outro esquema: visitante não executa');
set role authenticated; select t.sou(1);
select t.falha('select public.teste_exposta()', '42501', 'função nova: usuário não executa');
select t.falha('select * from public.teste_tabela', '42501', 'tabela nova: usuário não lê');
select t.falha($$select nextval('public.teste_seq')$$, '42501', 'sequência nova: usuário não usa');
select t.falha('create function public.teste_minha() returns int language sql as $f$ select 1 $f$', '42501', 'usuário não cria função no public');
select t.falha('grant execute on function public.teste_exposta() to authenticated', '42501', 'usuário não concede permissão a si mesmo');
-- Mesmo que consiga criar uma função temporária, ela roda com os privilégios do próprio usuário.
create function pg_temp.espiar() returns bigint language sql security definer as $$ select count(*) from public.informes $$;
select t.falha('select pg_temp.espiar()', '42501', 'função temporária do usuário não alcança as tabelas');
reset role;
drop function public.teste_exposta(); drop table public.teste_tabela; drop sequence public.teste_seq; drop schema teste_outro cascade;

-- ------------------------------------------------ dados de base
set role authenticated;
select t.sou(1); select t.nova('livre') as vaga \gset
select t.informe() as informe \gset

-- ------------------------------------------------ as 8 funções por tipo de conta
reset role;
create table t.chamadas (nome text, cmd text);
grant select on t.chamadas to anon, authenticated;
insert into t.chamadas values
  ('vagas_na_area', 'select public.vagas_na_area(-8.08,-34.91,-8.04,-34.87)'),
  ('chance_por_regiao', 'select public.chance_por_regiao(-8.08,-34.91,-8.04,-34.87)'),
  ('informar', format('select public.informar(%L, ''ocupada'')', :'vaga')),
  ('criar_vaga', $$select t.nova('livre', -8.065)$$),
  ('votar', format('select public.votar(%L, true)', :'informe')),
  ('denunciar_vaga', format('select public.denunciar_vaga(%L, ''proibido'')', :'vaga')),
  ('minha_reputacao', 'select public.minha_reputacao()'),
  ('apagar_meus_dados', 'select public.apagar_meus_dados()');
set role anon; select t.sou(0);
select t.falha(cmd, '42501', 'visitante recusado em ' || nome) from t.chamadas;
set role authenticated;
select t.sou(0);  select t.falha(cmd, 'VG401', 'sem auth.uid(), recusado em ' || nome) from t.chamadas;
select t.sou(90); select t.falha(cmd, 'VG401', 'conta anônima recusada em ' || nome) from t.chamadas;
select t.sou(91); select t.falha(cmd, 'VG401', 'conta bloqueada recusada em ' || nome) from t.chamadas;
select t.sou(92); select t.falha(cmd, 'VG401', 'conta desativada recusada em ' || nome) from t.chamadas;
select t.sou(99); select t.falha(cmd, 'VG401', 'conta apagada com token válido recusada em ' || nome) from t.chamadas;
select t.sou(77); select t.falha(cmd, '%não foi convidada%', 'conta não convidada recusada em ' || nome) from t.chamadas;
select t.falha('insert into public.convidados (usuario) values (t.id(77))', '42501', 'conta não convidada não se inclui na lista');
select t.sou(1); select t.falha('insert into public.convidados (usuario) values (t.id(77))', '42501', 'convidado não convida outros');
reset role; delete from public.convidados where usuario = t.id(59); set role authenticated;
select t.sou(59); select t.falha('select t.area()', '%não foi convidada%', 'retirar da lista corta o acesso com token válido');

-- ------------------------------------------------ acesso direto e dados de terceiros
select t.sou(2);
select t.falha(format('select * from public.%I', tab), '42501', 'leitura direta recusada em ' || tab),
       t.falha(format('delete from public.%I', tab), '42501', 'escrita direta recusada em ' || tab)
from unnest(array['perfis','vagas','informes','votos','alertas','acoes','areas_piloto','convidados','limpezas']) tab;
select t.falha('select * from auth.users', '42501', 'lista de contas recusada');
select t.falha('update public.perfis set acertos = 99', '42501', 'usuário não altera reputação');
select public.votar(:'informe', true);
select public.denunciar_vaga(:'vaga', 'dados_errados');
select t.ok(public.vagas_na_area(-8.08,-34.91,-8.04,-34.87)::text !~ '00000000-0000-0000-0000', 'resposta não traz identificador de usuário');
select t.ok((select array_agg(k order by k) from jsonb_object_keys(t.area()->0) k)
  = array['alertas','id','info','lat','lng','perto','placa','referencia','reserva','tipo'], 'campos da vaga conferem com a lista fixa');
select t.ok((select array_agg(k order by k) from jsonb_object_keys(t.area()->0->'info') k)
  = array['autor_rep','confirmacoes','contestacoes','criado_em','disponivel_em','expira_em','id','meu','meu_voto','peso_confirma','peso_contesta','renovado_em','situacao'],
  'campos do informe conferem com a lista fixa');
select t.sou(3);
select t.ok(t.area()->0->'info'->>'meu_voto' is null and not (t.area()->0->'info'->>'meu')::bool, 'usuário não vê voto nem autoria alheios');
select public.apagar_meus_dados();
reset role;
select t.ok((select count(*) from public.informes where autor = t.id(1)) = 1 and (select count(*) from public.votos where usuario = t.id(2)) = 1
  and (select count(*) from auth.users where id in (t.id(1), t.id(2))) = 2, 'apagar dados só atinge a própria conta');

-- ------------------------------------------------ privacidade
update public.perfis set acertos = 17, erros = 2 where id = t.id(1);
set role authenticated; select t.sou(2);
select t.ok((t.area()->0->'info'->>'autor_rep')::numeric in (0.3, 0.5, 0.75), 'reputação do autor só em faixas');
select t.ok(extract(second from (t.area()->0->'info'->>'criado_em')::timestamptz) = 0, 'horários arredondados para o minuto');
select t.sou(20);
select t.nova('livre', -8.0712345678, -34.8912345678) as fina \gset
reset role;
select t.ok((select lat = -8.07123 and lng = -34.89123 from public.vagas where id = :'fina'), 'coordenadas arredondadas para cerca de 1 m');
update public.informes set criado_em = now() - interval '25 hours', renovado_em = now() - interval '25 hours', disponivel_em = now() - interval '25 hours',
  expira_em = now() - interval '24 hours 45 min' where vaga_id = :'fina';
set role authenticated;
select t.ok((select e->'info' = 'null' from jsonb_array_elements(t.area()) e where e->>'id' = :'fina'), 'horário de informe expirado há mais de 24 h não é mostrado');
select t.falha(format('select t.nova(''livre'', -8.0701, -34.88, %L)', txt), '%dados pessoais%', 'texto recusado: ' || nome)
from (values ('e-mail', 'fale com ana@exemplo.com'), ('telefone', 'ligue 81 99999-0000'), ('CPF', '123.456.789-09'),
  ('placa antiga', 'atras do ABC-1234'), ('placa Mercosul', 'atras do abc1d23'), ('placa com espaço', 'atras do ABC 1234'), ('placa minúscula com espaços', 'abc  1 234'),
  ('Mercosul com espaço', 'ABC 1D23'), ('Mercosul com hífen', 'abc-1d-23'), ('placa com pontos', 'A.B.C.1.2.3.4'), ('placa toda espaçada', 'A B C 1 2 3 4'),
  ('placa com barra', 'ABC/1234'), ('placa com dois-pontos', 'placa:ABC:1234'), ('placa com travessão', 'ABC — 1234'), ('placa com sublinhado', 'ABC_1234'),
  ('placa em letras largas', 'ＡＢＣ１２３４'), ('placa com acento', 'ÁBC 1234'), ('placa com caractere invisível', E'AB\u200BC1\u200B234'),
  ('placa depois de texto parecido', 'rua 1234 ABC 1234'), ('placa RUA com hífen', 'RUA-1234'), ('placa quebrada em linhas', E'ABC\n1234'), ('link', 'veja https://exemplo.com')) x(nome, txt);
select t.falha($$select t.nova('livre', -8.0701, -34.88, '', 'Zap (81) 9 8888 7777')$$, '%dados pessoais%', 'campo da placa também é verificado');
select t.nova('livre', -8.0702, -34.8801, 'Rua 1234, em frente ao 120', 'Seg a sex 08:00-18:00, sab 08:00-12:00, max 2 h');
select t.nova('livre', -8.0702, -34.8801, x), t.ok(true, 'texto comum aceito: ' || x)
from unnest(array['Seg a sex 08-18', 'Sáb: 08-12', 'das 8 a 12', 'Sab 8h12', 'até 2h30', 'max 2h30', 'BR 101 km 12', 'Loja 1234', 'Av. 17 de Agosto, 1250', 'Via 1040', 'ao nº 1234', 'Bloco B, 2 vagas']) x;
select t.sou(21); select t.nova('livre', -8.0733, -34.8833, 'casa da fulana') as txt \gset
select t.sou(22); select public.denunciar_vaga(:'txt', 'dados_pessoais');
select t.falha(format('select public.revisar_texto(%L, ''reexibir'')', :'txt'), '42501', 'usuário não reexibe texto oculto');
select t.ok((select e->>'referencia' = '' and e->>'alertas' = '0' from jsonb_array_elements(t.area()) e where e->>'id' = :'txt'), 'denúncia de dado pessoal esconde o texto na hora, sem marcar o local');
reset role;
select t.falha(format('select public.revisar_texto(%L, ''xpto'')', :'txt'), 'Decisão%', 'decisão administrativa inválida é recusada');
set role authenticated;
-- Ordem da resposta: não pode acompanhar a ordem de criação.
select t.sou(25);
select t.nova('livre', -8.0750 - n * 0.0002, -34.8850) from generate_series(1, 12) n;
reset role;
create function t.ordem() returns text[] language sql as $$ select array_agg(e->>'id' order by n) from jsonb_array_elements(t.area()) with ordinality x(e, n) $$;
update public.vagas set criado_em = now() - random() * interval '80 days';
select t.sou(25); select t.ordem() as antes \gset
update public.vagas set criado_em = now() - random() * interval '80 days';
select t.ok(t.ordem() = :'antes'::text[], 'ordem das vagas não muda quando as datas de criação mudam');
select t.ok(t.ordem() = (select array_agg(x order by x::uuid) from unnest(t.ordem()) x), 'vagas saem pelo identificador aleatório');
select t.ok((select bool_and(substr(id::text, 15, 1) = '4') from public.vagas), 'identificadores são UUID v4, sem data embutida');
set role authenticated;
-- Região só com um autor revelaria a rotina dele.
select t.sou(23); select public.informar(:'txt', 'livre') from generate_series(1, 8);
select t.ok(public.chance_por_regiao(-8.0740, -34.8840, -8.0730, -34.8830) = '[]', 'região com menos de 3 autores não aparece');
select t.sou(24); select public.informar(:'txt', 'livre');
select t.ok((public.chance_por_regiao(-8.0740, -34.8840, -8.0730, -34.8830)->0->>'total')::int = 10, 'região com 3 autores aparece');

-- ------------------------------------------------ limites e abuso
select t.sou(30);
select t.falha($x$do $d$ begin for n in 1..61 loop perform public.votar(t.informe(), n % 2 = 0); end loop; end $d$$x$, 'Limite de avaliações%', 'trocar o voto conta no limite');
select t.sou(1); select public.informar(:'vaga', 'ocupada');
select t.sou(31);
select t.falha(format('select public.votar(%L, true)', :'informe'), '%substituída%', 'não vota em informe já substituído');
select t.sou(32); select public.denunciar_vaga(:'vaga', 'proibido');
select t.sou(33); select public.denunciar_vaga(:'vaga', 'proibido');
reset role; update public.alertas set criado_em = now() - interval '91 days'; set role authenticated;
select t.ok((select bool_and(e->>'alertas' = '0') from jsonb_array_elements(t.area()) e), 'denúncia perde o efeito após 90 dias');

-- ------------------------------------------------ geografia
select t.sou(40);
select t.falha(format('select t.nova(''livre'', %s, %s)', lat, lng), '%Recife%', 'fora do piloto: ' || nome)
from (values ('Olinda', -8.0170, -34.8500), ('Jaboatão', -8.1750, -34.9170), ('Camaragibe', -8.0230, -34.9790), ('São Paulo', -23.5614, -46.6559),
  ('alto-mar', -8.07, -34.80), ('Paris', 48.85, 2.35), ('coordenadas trocadas', -34.8885, -8.0595)) x(nome, lat, lng);
select t.falha($$select t.nova('livre', 'NaN', -34.89)$$, '%Recife%', 'latitude NaN recusada');
select t.falha($$select t.nova('livre', -8.06, 'Infinity')$$, '%Recife%', 'longitude infinita recusada');
select t.falha($$select t.nova('livre', null, -34.89)$$, '%Recife%', 'latitude nula recusada');
select t.nova('livre', lat, lng), t.ok(true, 'dentro do piloto: ' || nome)
from (values ('Marco Zero', -8.0631, -34.8711), ('Boa Viagem', -8.1326, -34.9010), ('Várzea', -8.0520, -34.9510), ('Casa Amarela', -8.0260, -34.9180)) x(nome, lat, lng);

-- A cerca de 100 m das divisas com os municípios vizinhos (malha do IBGE).
select t.sou(42);
select t.falha(format('select t.nova(''livre'', %s, %s)', lat, lng), '%Recife%', 'divisa, lado de fora: ' || nome)
from (values ('Olinda 1', -8.02169, -34.8728), ('Olinda 2', -7.99995, -34.90081), ('Jaboatão 1', -8.07986, -34.97311), ('Jaboatão 2', -8.13249, -34.95666), ('Camaragibe 1', -7.96333, -34.99084), ('Camaragibe 2', -8.01459, -34.96425)) x(nome, lat, lng);
select t.nova('livre', lat, lng), t.ok(true, 'divisa, lado do Recife: ' || lat || ' ' || lng)
from (values (-8.02112, -34.8747), (-8.00135, -34.90217), (-8.0794, -34.97117), (-8.13389, -34.9553), (-7.96145, -34.99066), (-8.01424, -34.9623)) x(lat, lng);

-- ------------------------------------------------ entradas hostis
select t.sou(41);
select t.nova('livre', -8.0790, -34.8890, $$'); drop table public.vagas; --$$) as inj \gset
select t.ok((select e->>'referencia' from jsonb_array_elements(t.area()) e where e->>'id' = :'inj') = $$'); drop table public.vagas; --$$, 'injeção de SQL é só texto');
select t.falha($$select t.nova('xpto', -8.0785, -34.8885)$$, '23514', 'situação inválida');
select t.falha($$select t.nova('livre', -8.0785, -34.8885, repeat('x', 81))$$, '23514', 'texto longo demais');
select t.falha($$select public.vagas_na_area('NaN', 0, 'NaN', 0)$$, 'Aproxime%', 'área NaN recusada');
select t.falha($$select public.vagas_na_area(null, 0, null, 0)$$, 'Aproxime%', 'área nula recusada');
select t.falha($$select public.chance_por_regiao('-Infinity', 0, 1, 1)$$, 'Aproxime%', 'área infinita recusada');
create temp table perfis (id uuid, acertos int, erros int);
insert into pg_temp.perfis values (t.id(41), 999, 0);
select t.ok(public.minha_reputacao()->>'acertos' = '0', 'tabela temporária não engana a função');
