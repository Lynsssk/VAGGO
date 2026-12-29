-- Confere o projeto real. Só lê: não altera nada e não mostra dados de ninguém.
-- Cole no SQL Editor depois das migrações, das contas e dos convites.
-- Todas as linhas devem dar "ok".
with f as (
  select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prorettype <> 'event_trigger'::regtype
), t as (
  select c.oid, c.relname, c.relrowsecurity from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
), itens (n, item, certo, visto) as (
  select 1, 'As 9 tabelas do VAGGO existem', count(*) = 9, count(*)::text from t
    where relname in ('vagas', 'informes', 'votos', 'alertas', 'perfis', 'acoes', 'areas_piloto', 'convidados', 'limpezas')
  union all
  select 2, 'RLS ligado em todas as tabelas', coalesce(bool_and(relrowsecurity), false), coalesce(string_agg(relname, ', ') filter (where not relrowsecurity), 'todas') from t
  union all
  select 3, 'Nenhuma tabela aberta ao app', count(*) = 0, coalesce(string_agg(distinct relname || ' (' || r || ')', ', '), 'nenhuma')
    from t, unnest(array['anon', 'authenticated']) r where has_table_privilege(r, t.oid, 'select, insert, update, delete, truncate')
  union all
  select 4, 'Contas executam só as 8 funções do app',
    array_agg(proname::text order by proname::text collate "C") = array['apagar_meus_dados', 'chance_por_regiao', 'criar_vaga', 'denunciar_vaga', 'informar', 'minha_reputacao', 'vagas_na_area', 'votar'],
    coalesce(string_agg(proname, ', ' order by proname), 'nenhuma')
    from f where has_function_privilege('authenticated', oid, 'execute')
  union all
  select 5, 'Visitante não executa nenhuma função', count(*) = 0, coalesce(string_agg(proname, ', '), 'nenhuma')
    from f where has_function_privilege('anon', oid, 'execute')
  union all
  select 6, 'Funções e tabelas futuras nascem fechadas', count(*) = 0, coalesce(string_agg(d.defaclacl::text, ' '), 'fechadas')
    from pg_default_acl d where d.defaclrole = current_user::regrole and d.defaclnamespace in (0, 'public'::regnamespace)
      and exists (select 1 from aclexplode(d.defaclacl) a where a.grantee in (0, 'anon'::regrole, 'authenticated'::regrole))
  union all
  select 7, 'pg_cron instalado (limpeza diária)', count(*) = 1, coalesce(max(extversion), 'ausente') from pg_extension where extname = 'pg_cron'
  union all
  select 8, 'Publicação restrita a uma área', count(*) = 1, count(*)::text || ' área(s)' from public.areas_piloto
  union all
  select 9, 'Três contas convidadas', count(*) = 3, count(*)::text from public.convidados
  union all
  select 10, 'Nenhuma conta fora da lista', count(*) = 0, count(*)::text || ' fora da lista'
    from auth.users u where not exists (select 1 from public.convidados c where c.usuario = u.id)
  union all
  select 11, 'Postgres 16 ou 17, as versões testadas', current_setting('server_version_num')::int / 10000 in (16, 17), current_setting('server_version')
)
select case when certo then 'ok' else 'FALHA' end as resultado, item, visto from itens order by n;
