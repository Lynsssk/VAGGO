-- Opção "RLS automático" da criação do projeto: um gatilho liga o RLS em cada tabela nova.
create function public.rls_auto_enable() returns event_trigger language plpgsql security definer set search_path = pg_catalog as $$
declare c record;
begin
  for c in select * from pg_event_trigger_ddl_commands() where object_type = 'table' and schema_name = 'public' loop
    execute format('alter table if exists %s enable row level security', c.object_identity);
  end loop;
end $$;
create event trigger ensure_rls on ddl_command_end when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO') execute function public.rls_auto_enable();
