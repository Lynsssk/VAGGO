-- O mínimo do Supabase que o esquema usa, incluindo os privilégios padrão
-- permissivos que os projetos aplicam ao esquema public.
create role anon;
create role authenticated;
create schema auth;
create table auth.users (
  id uuid primary key,
  is_anonymous boolean not null default false,
  banned_until timestamptz,
  deleted_at timestamptz
);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
