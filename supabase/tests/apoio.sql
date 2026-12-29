-- Funções auxiliares, num esquema à parte para não contaminar a auditoria do public.
create schema t;
grant usage on schema t to anon, authenticated;
create function t.id(n int) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function t.sou(n int) returns void language sql as
  $$ select set_config('request.jwt.claim.sub', case when n = 0 then '' else t.id(n)::text end, false) $$;
create function t.ok(c boolean, nome text) returns void language plpgsql as $$
begin if c is not true then raise exception 'FALHOU: %', nome; end if; raise notice 'ok: %', nome; end $$;
-- Exige o erro esperado: um erro qualquer (até de digitação) não conta como proteção.
create function t.falha(cmd text, esperado text, nome text) returns void language plpgsql as $$
begin
  begin execute cmd;
  exception when others then
    if sqlstate = esperado or sqlerrm like esperado then raise notice 'ok: %', nome; return; end if;
    raise exception 'FALHOU: % (erro inesperado % %)', nome, sqlstate, sqlerrm;
  end;
  raise exception 'FALHOU: % (foi permitido)', nome;
end $$;
-- Área em torno da Boa Vista, no Recife. Aceita o formato antigo (lista) e o atual (objeto).
create function t.area() returns jsonb language sql as $$
  select case when jsonb_typeof(r) = 'array' then r else r->'vagas' end
  from public.vagas_na_area(-8.08, -34.91, -8.04, -34.87) r $$;
create function t.nova(sit text, lat float8 default -8.06, lng float8 default -34.89, ref text default 'Em frente ao 100', placa text default '')
returns uuid language sql as
  $$ select public.criar_vaga('rua', lat, lng, 'nenhuma', 'hospital', ref, placa, sit) $$;
create function t.vaga() returns uuid language sql as $$ select (t.area()->0->>'id')::uuid $$;
create function t.informe() returns uuid language sql as $$ select (t.area()->0->'info'->>'id')::uuid $$;
grant execute on all functions in schema t to anon, authenticated;
insert into auth.users select t.id(n) from generate_series(1, 60) n;
insert into auth.users (id, is_anonymous) values (t.id(90), true);
insert into auth.users (id, banned_until) values (t.id(91), now() + interval '1 day');
insert into auth.users (id, deleted_at) values (t.id(92), now());
insert into auth.users (id) values (t.id(77)); -- conta que se cadastrou sozinha
-- 90, 91 e 92 também são convidadas, para testar cada recusa isoladamente.
do $$ begin
  if to_regclass('public.convidados') is not null then
    insert into public.convidados (usuario) select id from auth.users where id <> t.id(77);
  end if;
end $$;
