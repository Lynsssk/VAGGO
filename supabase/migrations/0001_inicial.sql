-- VAGGO: esquema inicial.
-- As tabelas ficam fechadas; o app só fala com o banco pelas funções abaixo,
-- que validam dados, limitam abuso e nunca devolvem quem publicou o quê.

create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  acertos int not null default 0,
  erros int not null default 0,
  criado_em timestamptz not null default now()
);

create table public.vagas (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('rua', 'zona_azul', 'particular', 'estabelecimento')),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  reserva text not null default 'nenhuma' check (reserva in ('nenhuma', 'pcd', 'idoso', 'outra')),
  perto text not null default 'nenhum' check (perto in ('nenhum', 'comercio', 'hospital', 'faculdade', 'transporte', 'outro')),
  referencia text not null default '' check (char_length(referencia) <= 80),
  placa text not null default '' check (char_length(placa) <= 160),
  criado_por uuid references public.perfis (id) on delete set null,
  criado_em timestamptz not null default now()
);
create index vagas_posicao on public.vagas (lat, lng);
create index vagas_autor on public.vagas (criado_por, criado_em);

create table public.informes (
  id uuid primary key default gen_random_uuid(),
  vaga_id uuid not null references public.vagas (id) on delete cascade,
  autor uuid not null references public.perfis (id) on delete cascade,
  situacao text not null check (situacao in ('livre', 'saindo', 'ocupada')),
  criado_em timestamptz not null default now(),
  disponivel_em timestamptz not null default now(),
  renovado_em timestamptz not null default now(),
  expira_em timestamptz not null
);
create index informes_vaga on public.informes (vaga_id, criado_em desc);
create index informes_autor on public.informes (autor, criado_em desc);

create table public.votos (
  informe_id uuid not null references public.informes (id) on delete cascade,
  usuario uuid not null references public.perfis (id) on delete cascade,
  confirma boolean not null,
  peso double precision not null,
  criado_em timestamptz not null default now(),
  primary key (informe_id, usuario)
);
create index votos_usuario on public.votos (usuario, criado_em);

create table public.alertas (
  vaga_id uuid not null references public.vagas (id) on delete cascade,
  usuario uuid not null references public.perfis (id) on delete cascade,
  motivo text not null check (motivo in ('proibido', 'nao_existe', 'dados_errados')),
  criado_em timestamptz not null default now(),
  primary key (vaga_id, usuario)
);
create index alertas_usuario on public.alertas (usuario, criado_em);

alter table public.perfis enable row level security;
alter table public.vagas enable row level security;
alter table public.informes enable row level security;
alter table public.votos enable row level security;
alter table public.alertas enable row level security;
revoke all on public.perfis, public.vagas, public.informes, public.votos, public.alertas from anon, authenticated;

-- ---------------------------------------------------------------- auxiliares

-- Espelha prazoMinutos() em js/confianca.js.
create function public.prazo_minutos(p_tipo text, p_situacao text) returns int
language sql immutable set search_path = '' as $$
  select case
    when p_situacao = 'ocupada' then 60
    when p_situacao = 'saindo' then 10
    when p_tipo in ('rua', 'zona_azul') then 15
    else 60 end
$$;

create function public.usuario_atual() returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'Entre no app para participar.'; end if;
  insert into public.perfis (id) values (v) on conflict do nothing;
  -- Serializa as ações do mesmo usuário, para os limites valerem em chamadas paralelas.
  perform 1 from public.perfis where id = v for update;
  return v;
end $$;

-- Informe que vale para a vaga: o mais recente que a comunidade não derrubou.
create function public.informe_vigente(p_vaga uuid) returns public.informes
language sql stable set search_path = '' as $$
  select i.* from public.informes i
  where i.vaga_id = p_vaga
    and (select count(*) filter (where not v.confirma) - count(*) filter (where v.confirma)
         from public.votos v where v.informe_id = i.id) < 2
  order by i.criado_em desc limit 1
$$;

-- ---------------------------------------------------------------- leitura

create function public.vagas_na_area(p_sul float8, p_oeste float8, p_norte float8, p_leste float8)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if p_norte - p_sul > 0.3 or p_leste - p_oeste > 0.5 then
    raise exception 'Aproxime o mapa para ver as vagas.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id, 'tipo', s.tipo, 'lat', s.lat, 'lng', s.lng, 'reserva', s.reserva,
      'perto', s.perto, 'referencia', s.referencia, 'placa', s.placa,
      'alertas', (select count(*) from public.alertas a where a.vaga_id = s.id),
      'info', case when i.id is null then null else jsonb_build_object(
        'id', i.id, 'situacao', i.situacao, 'criado_em', i.criado_em,
        'disponivel_em', i.disponivel_em, 'renovado_em', i.renovado_em, 'expira_em', i.expira_em,
        'autor_rep', round((p.acertos + 2)::numeric / (p.acertos + p.erros + 4), 2),
        'confirmacoes', t.confirmacoes, 'contestacoes', t.contestacoes,
        'peso_confirma', t.peso_confirma, 'peso_contesta', t.peso_contesta,
        'meu', i.autor is not distinct from v, 'meu_voto', t.meu_voto) end))
    from (
      select * from public.vagas
      where lat between p_sul and p_norte and lng between p_oeste and p_leste
      order by criado_em desc limit 500
    ) s
    left join lateral public.informe_vigente(s.id) i on true
    left join public.perfis p on p.id = i.autor
    left join lateral (
      select count(*) filter (where w.confirma) confirmacoes,
             count(*) filter (where not w.confirma) contestacoes,
             coalesce(sum(w.peso) filter (where w.confirma), 0) peso_confirma,
             coalesce(sum(w.peso) filter (where not w.confirma), 0) peso_contesta,
             bool_or(w.confirma) filter (where w.usuario = v) meu_voto
      from public.votos w where w.informe_id = i.id
    ) t on true
  ), '[]'::jsonb);
end $$;

-- Chance estimada por quadra (~275 m), com informes dos últimos 28 dias.
create function public.chance_por_regiao(p_sul float8, p_oeste float8, p_norte float8, p_leste float8)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if p_norte - p_sul > 0.3 or p_leste - p_oeste > 0.5 then
    raise exception 'Aproxime o mapa para ver as regiões.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('lat', c.y * 0.0025, 'lng', c.x * 0.0025,
                                        'chance', (c.livres + 1.0) / (c.total + 2.0), 'total', c.total))
    from (
      select floor(s.lat / 0.0025) y, floor(s.lng / 0.0025) x,
             count(*) total, count(*) filter (where i.situacao <> 'ocupada') livres
      from public.informes i join public.vagas s on s.id = i.vaga_id
      where s.lat between p_sul and p_norte and s.lng between p_oeste and p_leste
        and i.criado_em > now() - interval '28 days'
      group by 1, 2 having count(*) >= 5
    ) c
  ), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------- escrita

create function public.informar(p_vaga uuid, p_situacao text, p_em_minutos int default 0)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v uuid := public.usuario_atual();
  v_tipo text;
  v_livre_em timestamptz;
  v_id uuid;
begin
  select tipo into v_tipo from public.vagas where id = p_vaga;
  if v_tipo is null then raise exception 'Vaga não encontrada.'; end if;
  if p_em_minutos is null or p_em_minutos not between 0 and 30 or (p_situacao <> 'saindo' and p_em_minutos <> 0) then
    raise exception 'Tempo de saída inválido.';
  end if;
  if (select count(*) from public.informes where autor = v and criado_em > now() - interval '1 hour') >= 30 then
    raise exception 'Limite de informes por hora atingido. Tente mais tarde.';
  end if;
  v_livre_em := now() + make_interval(mins => p_em_minutos);
  insert into public.informes (vaga_id, autor, situacao, disponivel_em, expira_em)
  values (p_vaga, v, p_situacao, v_livre_em,
          v_livre_em + make_interval(mins => public.prazo_minutos(v_tipo, p_situacao)))
  returning id into v_id;
  return v_id;
end $$;

create function public.criar_vaga(
  p_tipo text, p_lat float8, p_lng float8, p_reserva text, p_perto text,
  p_referencia text, p_placa text, p_situacao text, p_em_minutos int default 0
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid := public.usuario_atual(); v_id uuid;
begin
  -- Mesmo tipo e mesma reserva a menos de ~8 m: é a mesma vaga.
  select id into v_id from public.vagas
  where tipo = p_tipo and reserva = p_reserva
    and lat between p_lat - 0.0001 and p_lat + 0.0001
    and lng between p_lng - 0.0002 and p_lng + 0.0002
    and sqrt(power((lat - p_lat) * 111320, 2)
           + power((lng - p_lng) * 111320 * cos(radians(p_lat)), 2)) < 8
  order by criado_em limit 1;

  if v_id is null then
    if (select count(*) from public.vagas where criado_por = v and criado_em > now() - interval '1 day') >= 20 then
      raise exception 'Limite de novas vagas por dia atingido.';
    end if;
    insert into public.vagas (tipo, lat, lng, reserva, perto, referencia, placa, criado_por)
    values (p_tipo, p_lat, p_lng, p_reserva, p_perto, trim(p_referencia), trim(p_placa), v)
    returning id into v_id;
  end if;
  perform public.informar(v_id, p_situacao, p_em_minutos);
  return v_id;
end $$;

create function public.votar(p_informe uuid, p_confirma boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v uuid := public.usuario_atual();
  i public.informes;
  v_prazo interval;
  v_mudou int;
begin
  select * into i from public.informes where id = p_informe for update;
  if i.id is null or i.expira_em <= now() then raise exception 'Esta informação já expirou.'; end if;
  if i.autor = v then raise exception 'Você não pode avaliar a própria informação.'; end if;
  if (select count(*) from public.votos where usuario = v and criado_em > now() - interval '1 hour') >= 60 then
    raise exception 'Limite de avaliações por hora atingido. Tente mais tarde.';
  end if;

  insert into public.votos (informe_id, usuario, confirma, peso)
  select p_informe, v, p_confirma, 0.5 + (acertos + 2)::float8 / (acertos + erros + 4)
  from public.perfis where id = v
  on conflict (informe_id, usuario) do update set confirma = excluded.confirma, peso = excluded.peso
  where public.votos.confirma <> excluded.confirma;
  get diagnostics v_mudou = row_count;
  if v_mudou = 0 then return; end if;

  -- Confirmar renova a validade, até 4 prazos após a publicação.
  if p_confirma and i.disponivel_em <= now() then
    select make_interval(mins => public.prazo_minutos(tipo, i.situacao)) into v_prazo
    from public.vagas where id = i.vaga_id;
    update public.informes
    set renovado_em = now(),
        expira_em = greatest(expira_em, least(now() + v_prazo, disponivel_em + 4 * v_prazo))
    where id = p_informe;
  end if;

  -- Acerto: mais confirmações que contestações. Erro: o contrário.
  update public.perfis p set acertos = c.acertos, erros = c.erros
  from (
    select count(*) filter (where s.saldo > 0) acertos, count(*) filter (where s.saldo < 0) erros
    from (
      select sum(case when w.confirma then 1 else -1 end) saldo
      from public.informes r join public.votos w on w.informe_id = r.id
      where r.autor = i.autor group by r.id
    ) s
  ) c
  where p.id = i.autor;
end $$;

create function public.denunciar_vaga(p_vaga uuid, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v uuid := public.usuario_atual();
begin
  if (select count(*) from public.alertas where usuario = v and criado_em > now() - interval '1 day') >= 20 then
    raise exception 'Limite de denúncias por dia atingido.';
  end if;
  insert into public.alertas (vaga_id, usuario, motivo) values (p_vaga, v, p_motivo)
  on conflict (vaga_id, usuario) do update set motivo = excluded.motivo;
end $$;

create function public.minha_reputacao()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('acertos', coalesce(max(acertos), 0), 'erros', coalesce(max(erros), 0))
  from public.perfis where id = auth.uid()
$$;

-- LGPD: apaga perfil, informes, votos e denúncias. Os locais ficam, sem autoria.
create function public.apagar_meus_dados()
returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid()
$$;

-- Retenção: informes (e seus votos) somem após 90 dias.
create function public.limpar_antigos()
returns void language sql security definer set search_path = '' as $$
  delete from public.informes where criado_em < now() - interval '90 days'
$$;

-- ---------------------------------------------------------------- permissões

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.vagas_na_area(float8, float8, float8, float8),
  public.chance_por_regiao(float8, float8, float8, float8)
to anon, authenticated;
grant execute on function
  public.informar(uuid, text, int),
  public.criar_vaga(text, float8, float8, text, text, text, text, text, int),
  public.votar(uuid, boolean),
  public.denunciar_vaga(uuid, text),
  public.minha_reputacao(),
  public.apagar_meus_dados()
to authenticated;

-- Limpeza diária, onde o pg_cron existir (é o caso do Supabase).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('vaggo-limpeza', '17 6 * * *', 'select public.limpar_antigos()');
  end if;
end $$;
