-- VAGGO: endurecimento para a fase de testes fechada.
-- Pressupõe a 0001. Ordem das travas em todas as funções, para não haver
-- deadlock: perfis (por id) -> trava de publicação -> vagas -> informes.

-- ---------------------------------------------------------------- privilégios futuros

-- O EXECUTE para PUBLIC é um padrão global do PostgreSQL: só sai com o comando
-- sem "in schema". Os demais desfazem os padrões que o Supabase aplica ao public.
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
revoke create on schema public from public, anon, authenticated;

-- ---------------------------------------------------------------- tabelas

-- Uma linha por ação, só para os limites. Apagada depois de um dia.
create table public.acoes (
  usuario uuid not null references public.perfis (id) on delete cascade,
  tipo text not null,
  criado_em timestamptz not null default now()
);
create index acoes_usuario on public.acoes (usuario, tipo, criado_em);

-- Quem pode usar o app. Só o administrador inclui, pelo SQL Editor. Vale pelo
-- identificador da conta, e não pelo e-mail: cadastrar-se com o e-mail de um
-- convidado não dá acesso.
create table public.convidados (
  usuario uuid primary key references auth.users (id) on delete cascade,
  incluido_em timestamptz not null default now()
);

-- Comprovante de cada limpeza diária.
create table public.limpezas (
  feita_em timestamptz primary key default clock_timestamp(),
  informes int not null,
  autorias int not null,
  denuncias int not null
);

-- Onde é permitido publicar. Abrir outra cidade é incluir uma linha.
create table public.areas_piloto (
  nome text primary key,
  contorno polygon not null, -- pontos (longitude, latitude)
  ativa boolean not null default true
);
-- Cópia de js/contornos.js; tests/contornos.test.js garante que são iguais.
insert into public.areas_piloto (nome, contorno) values ('Recife', polygon '((-35.0167,-8.0558),(-35.0137,-8.0563),(-35.0123,-8.058),(-35.0123,-8.059),(-35.0113,-8.0595),(-35.01,-8.0593),(-35.0094,-8.0603),(-35.0066,-8.0597),(-35.0049,-8.0627),(-35.0033,-8.0628),(-35.0027,-8.064),(-35.0003,-8.0639),(-34.998,-8.0625),(-34.9962,-8.0609),(-34.9954,-8.061),(-34.9951,-8.0624),(-34.9931,-8.0622),(-34.9938,-8.0636),(-34.993,-8.0664),(-34.992,-8.0666),(-34.9901,-8.0689),(-34.9893,-8.0692),(-34.9894,-8.0712),(-34.9857,-8.072),(-34.9862,-8.074),(-34.984,-8.0749),(-34.983,-8.0759),(-34.981,-8.0755),(-34.9791,-8.0764),(-34.9789,-8.0779),(-34.9774,-8.0782),(-34.9761,-8.0805),(-34.9751,-8.0791),(-34.9739,-8.0783),(-34.9717,-8.0784),(-34.9723,-8.0793),(-34.9709,-8.0817),(-34.9713,-8.0839),(-34.9736,-8.0864),(-34.9732,-8.0875),(-34.9717,-8.0882),(-34.9702,-8.0875),(-34.9695,-8.0893),(-34.9682,-8.0899),(-34.9678,-8.0913),(-34.9662,-8.0911),(-34.9643,-8.0931),(-34.9662,-8.0941),(-34.9658,-8.0947),(-34.9634,-8.0932),(-34.9614,-8.095),(-34.9622,-8.0959),(-34.962,-8.0987),(-34.9629,-8.0997),(-34.9627,-8.1015),(-34.9629,-8.106),(-34.9633,-8.1065),(-34.9618,-8.1096),(-34.9605,-8.1104),(-34.9576,-8.1114),(-34.9589,-8.112),(-34.9597,-8.1145),(-34.9589,-8.1167),(-34.959,-8.1177),(-34.9599,-8.1188),(-34.9601,-8.1199),(-34.9592,-8.1224),(-34.9607,-8.1263),(-34.9603,-8.1276),(-34.9585,-8.1297),(-34.9576,-8.1298),(-34.9566,-8.1288),(-34.9556,-8.1291),(-34.9547,-8.1262),(-34.9537,-8.1242),(-34.9525,-8.1293),(-34.9525,-8.1306),(-34.9572,-8.1341),(-34.9565,-8.1365),(-34.956,-8.1375),(-34.955,-8.1373),(-34.9537,-8.1385),(-34.953,-8.1386),(-34.9512,-8.1375),(-34.9503,-8.1382),(-34.9477,-8.1376),(-34.9442,-8.1376),(-34.9431,-8.1373),(-34.9372,-8.1368),(-34.9364,-8.1379),(-34.9332,-8.1416),(-34.9325,-8.1419),(-34.9279,-8.1412),(-34.9216,-8.1416),(-34.918,-8.1431),(-34.9157,-8.1444),(-34.9136,-8.1451),(-34.9145,-8.1476),(-34.914,-8.1487),(-34.9115,-8.1497),(-34.9125,-8.1522),(-34.9136,-8.1539),(-34.9113,-8.1542),(-34.9088,-8.1551),(-34.9068,-8.15),(-34.9042,-8.1442),(-34.9013,-8.1383),(-34.9006,-8.136),(-34.8984,-8.1309),(-34.8965,-8.1267),(-34.8956,-8.1243),(-34.8919,-8.1175),(-34.8893,-8.1135),(-34.888,-8.1105),(-34.8841,-8.1025),(-34.8832,-8.1015),(-34.8819,-8.0984),(-34.8802,-8.093),(-34.8792,-8.0903),(-34.877,-8.083),(-34.8756,-8.0799),(-34.8747,-8.0771),(-34.8718,-8.0706),(-34.8705,-8.0669),(-34.8684,-8.0627),(-34.8663,-8.0572),(-34.8622,-8.0485),(-34.8615,-8.0478),(-34.859,-8.0472),(-34.8605,-8.0445),(-34.8642,-8.041),(-34.8755,-8.0317),(-34.8761,-8.0298),(-34.8757,-8.0276),(-34.8734,-8.0203),(-34.8729,-8.0173),(-34.8776,-8.0165),(-34.8793,-8.0161),(-34.8798,-8.0119),(-34.8815,-8.0097),(-34.8832,-8.0088),(-34.885,-8.0066),(-34.886,-8.0057),(-34.8876,-8.0053),(-34.8887,-8.0044),(-34.891,-8.0034),(-34.893,-8.0034),(-34.8955,-8.0029),(-34.8973,-8.0016),(-34.8991,-8.0021),(-34.9019,-8.0004),(-34.9063,-7.9974),(-34.9069,-7.9961),(-34.9082,-7.9948),(-34.9095,-7.9929),(-34.9169,-7.988),(-34.9162,-7.9864),(-34.9167,-7.9851),(-34.9151,-7.983),(-34.9137,-7.9822),(-34.9139,-7.9794),(-34.9135,-7.9749),(-34.9129,-7.9698),(-34.9102,-7.9531),(-34.9092,-7.944),(-34.9106,-7.9428),(-34.9113,-7.9411),(-34.9112,-7.9391),(-34.9153,-7.9358),(-34.9162,-7.9348),(-34.918,-7.9353),(-34.9184,-7.9359),(-34.9224,-7.9344),(-34.9235,-7.9335),(-34.9255,-7.9339),(-34.9261,-7.9354),(-34.9275,-7.9357),(-34.9286,-7.9351),(-34.9305,-7.9349),(-34.933,-7.9336),(-34.9339,-7.9325),(-34.9353,-7.9327),(-34.9361,-7.9321),(-34.9381,-7.9331),(-34.9402,-7.9312),(-34.941,-7.9316),(-34.9426,-7.9309),(-34.9428,-7.93),(-34.945,-7.9299),(-34.9458,-7.9303),(-34.9484,-7.9295),(-34.949,-7.931),(-34.951,-7.933),(-34.9523,-7.9355),(-34.954,-7.936),(-34.9566,-7.9355),(-34.9578,-7.9363),(-34.9584,-7.936),(-34.9602,-7.9382),(-34.9632,-7.939),(-34.9646,-7.9401),(-34.9678,-7.9418),(-34.9696,-7.9414),(-34.9709,-7.9401),(-34.9721,-7.9412),(-34.9738,-7.941),(-34.9751,-7.9399),(-34.9772,-7.9396),(-34.9796,-7.9411),(-34.9824,-7.9398),(-34.9831,-7.9402),(-34.9847,-7.9394),(-34.9851,-7.9403),(-34.9863,-7.941),(-34.9878,-7.9405),(-34.9887,-7.9388),(-34.9904,-7.9388),(-34.9909,-7.9383),(-34.9909,-7.9363),(-34.9914,-7.9349),(-34.9927,-7.9343),(-34.9927,-7.9333),(-34.9937,-7.9329),(-34.9959,-7.9333),(-34.9966,-7.9324),(-34.9964,-7.9312),(-34.9973,-7.9302),(-34.9984,-7.9303),(-35.0001,-7.9292),(-35.0084,-7.9457),(-35.0058,-7.9462),(-35.0041,-7.9468),(-35.0033,-7.9475),(-35.002,-7.9471),(-35.0006,-7.9481),(-34.9987,-7.9485),(-35.0037,-7.9596),(-35.0001,-7.9638),(-34.9982,-7.9635),(-34.9974,-7.9627),(-34.9953,-7.9627),(-34.9938,-7.9616),(-34.9927,-7.9616),(-34.991,-7.9625),(-34.9899,-7.9623),(-34.9888,-7.9641),(-34.9856,-7.9663),(-34.9834,-7.9667),(-34.9806,-7.9689),(-34.9798,-7.9699),(-34.9784,-7.97),(-34.9773,-7.969),(-34.9747,-7.9689),(-34.9734,-7.9697),(-34.9722,-7.9718),(-34.9703,-7.9717),(-34.966,-7.9731),(-34.9655,-7.9736),(-34.9635,-7.9737),(-34.9621,-7.9741),(-34.9612,-7.9756),(-34.9626,-7.9779),(-34.9623,-7.9785),(-34.9623,-7.9807),(-34.9619,-7.9819),(-34.9622,-7.9831),(-34.9637,-7.9849),(-34.9641,-7.9874),(-34.9623,-7.9904),(-34.9644,-8.0087),(-34.9619,-8.0214),(-34.9655,-8.0198),(-34.9665,-8.0221),(-34.9684,-8.0226),(-34.9741,-8.0293),(-34.9754,-8.0298),(-34.9761,-8.0289),(-34.9787,-8.0294),(-34.9797,-8.0307),(-34.9799,-8.0327),(-34.9821,-8.0342),(-34.9823,-8.0348),(-34.9847,-8.0355),(-34.986,-8.0367),(-34.9873,-8.0362),(-34.9896,-8.0337),(-34.9905,-8.0324),(-34.9939,-8.0321),(-34.995,-8.033),(-34.9962,-8.0333),(-34.996,-8.0349),(-34.9965,-8.0353),(-34.9961,-8.0369),(-34.995,-8.0383),(-34.9937,-8.0404),(-34.9933,-8.0427),(-34.9943,-8.0444),(-34.9948,-8.0461),(-34.9964,-8.0467),(-35.0055,-8.0508))');

-- Texto denunciado por conter dado pessoal. Independe da denúncia, que some com
-- a conta ou em 90 dias: só revisar_texto() o reexibe.
alter table public.vagas add column texto_oculto boolean not null default false;
create index vagas_idade on public.vagas (criado_em) where criado_por is not null;

alter table public.acoes enable row level security;
alter table public.convidados enable row level security;
alter table public.limpezas enable row level security;
alter table public.areas_piloto enable row level security;
revoke all on public.acoes, public.areas_piloto, public.convidados, public.limpezas from public, anon, authenticated;

alter table public.alertas drop constraint alertas_motivo_check;
alter table public.alertas add constraint alertas_motivo_check
  check (motivo in ('proibido', 'nao_existe', 'dados_errados', 'dados_pessoais'));
alter table public.alertas drop constraint alertas_pkey;
alter table public.alertas add primary key (vaga_id, usuario, motivo);
create index alertas_idade on public.alertas (criado_em);
create index informes_idade on public.informes (criado_em);

-- ---------------------------------------------------------------- auxiliares

-- Toda função do app começa aqui. Consulta auth.users, e não só o token, para
-- recusar na hora conta apagada, bloqueada ou anônima com token ainda válido.
-- Conta criada por fora do convite entra no Supabase, mas não passa daqui.
create function public.exigir_conta() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null or not exists (
    select 1 from auth.users u
    where u.id = v and not u.is_anonymous and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
  ) then
    raise exception using errcode = 'VG401', message = 'Entre com sua conta de teste.';
  end if;
  if not exists (select 1 from public.convidados where usuario = v) then
    raise exception using errcode = 'VG401', message = 'Esta conta não foi convidada para o teste.';
  end if;
  return v;
end $$;

create function public.garantir_perfil(p_usuario uuid) returns void
language plpgsql set search_path = '' as $$
begin
  insert into public.perfis (id) values (p_usuario) on conflict do nothing;
exception when foreign_key_violation then -- a conta foi apagada neste instante
  raise exception using errcode = 'VG401', message = 'Entre com sua conta de teste.';
end $$;

-- Trava o próprio perfil: as ações do mesmo usuário passam uma de cada vez,
-- e os limites valem mesmo com chamadas simultâneas.
create or replace function public.usuario_atual() returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid := public.exigir_conta();
begin
  perform public.garantir_perfil(v);
  perform 1 from public.perfis where id = v for no key update;
  if not found then
    raise exception using errcode = 'VG401', message = 'Entre com sua conta de teste.';
  end if;
  return v;
end $$;

-- Exige o perfil já travado por quem chama.
create function public.registrar_acao(p_usuario uuid, p_tipo text, p_limite int, p_janela interval, p_mensagem text)
returns void language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.acoes
      where usuario = p_usuario and tipo = p_tipo and criado_em > now() - p_janela) >= p_limite then
    raise exception '%', p_mensagem;
  end if;
  insert into public.acoes (usuario, tipo) values (p_usuario, p_tipo);
end $$;

-- Os outros usuários só veem a faixa: o valor exato ajudaria a ligar publicações da mesma pessoa.
create function public.faixa_reputacao(p_acertos int, p_erros int) returns numeric
language sql immutable set search_path = '' as $$
  select case
    when (p_acertos + 2.0) / (p_acertos + p_erros + 4) >= 0.7 then 0.75
    when (p_acertos + 2.0) / (p_acertos + p_erros + 4) < 0.45 then 0.3
    else 0.5 end
$$;

create function public.dentro_do_piloto(p_lat float8, p_lng float8) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(p_lat between -90 and 90 and p_lng between -180 and 180, false)
    and exists (select 1 from public.areas_piloto where ativa and contorno @> point(p_lng, p_lat))
$$;

-- Minúsculas, sem acentos, sem caracteres invisíveis e com letras e números
-- especiais (como os "largos") convertidos nos comuns.
create function public.normalizar_texto(p_texto text) returns text
language sql immutable set search_path = '' as $$
  select lower(regexp_replace(normalize(p_texto, NFKD), '[\u0300-\u036f\u00ad\u200b-\u200f\u2060\ufeff]', '', 'g'))
$$;

-- Placa antiga (ABC1234) ou Mercosul (ABC1D23), com qualquer separador.
create function public.tem_placa_de_veiculo(p_texto text) returns boolean
language sql immutable set search_path = '' as $$
  select exists (
    select 1
    from regexp_matches(public.normalizar_texto(p_texto),
      -- três letras juntas, ligadas por símbolo ou todas espaçadas
      '(?<![a-z0-9])([a-z][-._/]*[a-z][-._/]*[a-z]|[a-z][^a-z0-9]+[a-z][^a-z0-9]+[a-z])([^a-z0-9]*)'
      -- quatro posições; dois-pontos entre elas indicam horário, não placa
      || '[0-9][^a-z0-9:]*[a-z0-9][^a-z0-9:]*[0-9][^a-z0-9:]*[0-9](?![a-z0-9])', 'g') m
    -- "rua 1234", "sex 08-18": palavras comuns separadas do número por espaço.
    where not (m[2] ~ '^[\s:]' and m[1] in ('rua', 'via', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom',
                                            'dia', 'das', 'ate', 'por', 'com', 'num', 'max', 'min', 'box'))
  )
$$;

-- Barra os casos reconhecíveis por formato. Nomes não são detectáveis: para eles há a denúncia.
create function public.tem_dado_pessoal(p_texto text) returns boolean
language sql immutable set search_path = '' as $$
  select public.normalizar_texto(p_texto) ~ '@|https?:|www\.'         -- e-mail, perfil ou link
      or public.normalizar_texto(p_texto) ~ '([0-9][ .()/+-]*){8}'    -- telefone, CPF ou CNPJ
      or public.tem_placa_de_veiculo(p_texto)
$$;

-- Acerto: mais confirmações que contestações. Erro: o contrário.
create function public.recalcular_reputacao(p_usuarios uuid[]) returns void
language sql set search_path = '' as $$
  update public.perfis p set acertos = c.acertos, erros = c.erros
  from (
    select u.id, count(*) filter (where s.saldo > 0) acertos, count(*) filter (where s.saldo < 0) erros
    from unnest(p_usuarios) u(id)
    left join lateral (
      select sum(case when w.confirma then 1 else -1 end) saldo
      from public.informes i join public.votos w on w.informe_id = i.id
      where i.autor = u.id group by i.id
    ) s on true
    group by u.id
  ) c
  where p.id = c.id and (p.acertos, p.erros) is distinct from (c.acertos::int, c.erros::int)
$$;

-- ---------------------------------------------------------------- leitura

create or replace function public.vagas_na_area(p_sul float8, p_oeste float8, p_norte float8, p_leste float8)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := public.exigir_conta();
begin
  if coalesce(p_norte - p_sul > 0.3 or p_leste - p_oeste > 0.5, true) then
    raise exception 'Aproxime o mapa para ver as vagas.';
  end if;
  return jsonb_build_object('agora', now(), 'vagas', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id, 'tipo', s.tipo, 'lat', s.lat, 'lng', s.lng, 'reserva', s.reserva, 'perto', s.perto,
      'referencia', case when s.texto_oculto then '' else s.referencia end,
      'placa', case when s.texto_oculto then '' else s.placa end,
      'alertas', a.pessoas,
      -- Horários em minutos e só do último dia: não formam um histórico de ninguém.
      'info', case when i.id is null or i.expira_em < now() - interval '24 hours' then null else jsonb_build_object(
        'id', i.id, 'situacao', i.situacao,
        'criado_em', date_trunc('minute', i.criado_em), 'disponivel_em', date_trunc('minute', i.disponivel_em),
        'renovado_em', date_trunc('minute', i.renovado_em), 'expira_em', date_trunc('minute', i.expira_em),
        'autor_rep', public.faixa_reputacao(p.acertos, p.erros),
        'confirmacoes', t.confirmacoes, 'contestacoes', t.contestacoes,
        'peso_confirma', t.peso_confirma, 'peso_contesta', t.peso_contesta,
        'meu', i.autor = v, 'meu_voto', t.meu_voto) end)
      -- Pelo identificador aleatório: a ordem de criação ajudaria a deduzir autores.
      order by s.id)
    from (
      select * from public.vagas
      where lat between p_sul and p_norte and lng between p_oeste and p_leste
      -- Em área cheia, ficam as mais próximas do centro do mapa.
      order by power(lat - (p_sul + p_norte) / 2, 2) + power(lng - (p_oeste + p_leste) / 2, 2), id limit 500
    ) s
    cross join lateral (
      select count(distinct x.usuario) pessoas
      from public.alertas x where x.vaga_id = s.id and x.motivo <> 'dados_pessoais' and x.criado_em > now() - interval '90 days'
    ) a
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
  ), '[]'::jsonb));
end $$;

create or replace function public.chance_por_regiao(p_sul float8, p_oeste float8, p_norte float8, p_leste float8)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_conta();
  if coalesce(p_norte - p_sul > 0.3 or p_leste - p_oeste > 0.5, true) then
    raise exception 'Aproxime o mapa para ver as regiões.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('lat', c.y * 0.0025, 'lng', c.x * 0.0025,
                                        'chance', (c.livres + 1.0) / (c.total + 2.0), 'total', c.total) order by c.y, c.x)
    from (
      select floor(s.lat / 0.0025) y, floor(s.lng / 0.0025) x,
             count(*) total, count(*) filter (where i.situacao <> 'ocupada') livres
      from public.informes i join public.vagas s on s.id = i.vaga_id
      where s.lat between p_sul and p_norte and s.lng between p_oeste and p_leste
        and i.criado_em > now() - interval '28 days'
      -- Com poucos autores, a média mostraria a rotina de uma pessoa.
      group by 1, 2 having count(*) >= 5 and count(distinct i.autor) >= 3
    ) c
  ), '[]'::jsonb);
end $$;

create or replace function public.minha_reputacao()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid := public.exigir_conta();
begin
  return (select jsonb_build_object('acertos', coalesce(max(acertos), 0), 'erros', coalesce(max(erros), 0))
          from public.perfis where id = v);
end $$;

-- ---------------------------------------------------------------- escrita

create or replace function public.informar(p_vaga uuid, p_situacao text, p_em_minutos int default 0)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v uuid := public.usuario_atual();
  v_tipo text;
  v_livre_em timestamptz;
  v_id uuid;
begin
  if p_em_minutos is null or p_em_minutos not between 0 and 30 or (p_situacao <> 'saindo' and p_em_minutos <> 0) then
    raise exception 'Tempo de saída inválido.';
  end if;
  perform public.registrar_acao(v, 'informar', 30, interval '1 hour', 'Limite de informes por hora atingido. Tente mais tarde.');
  select tipo into v_tipo from public.vagas where id = p_vaga for no key update;
  if v_tipo is null then raise exception 'Vaga não encontrada.'; end if;
  v_livre_em := now() + make_interval(mins => p_em_minutos);
  -- clock_timestamp: quem esperou a trava foi, de fato, o último a informar.
  insert into public.informes (vaga_id, autor, situacao, criado_em, disponivel_em, expira_em)
  values (p_vaga, v, p_situacao, clock_timestamp(), v_livre_em,
          v_livre_em + make_interval(mins => public.prazo_minutos(v_tipo, p_situacao)))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.criar_vaga(
  p_tipo text, p_lat float8, p_lng float8, p_reserva text, p_perto text,
  p_referencia text, p_placa text, p_situacao text, p_em_minutos int default 0
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v uuid := public.usuario_atual();
  v_id uuid;
  -- 5 casas decimais (~1 m): o suficiente para a vaga, sem a precisão excessiva do GPS.
  v_lat float8 := round(p_lat::numeric, 5);
  v_lng float8 := round(p_lng::numeric, 5);
begin
  if not public.dentro_do_piloto(p_lat, p_lng) then
    raise exception 'Nesta fase, só é possível publicar em: %.',
      (select string_agg(nome, ', ' order by nome) from public.areas_piloto where ativa);
  end if;
  if public.tem_dado_pessoal(p_referencia) or public.tem_dado_pessoal(p_placa) then
    raise exception 'Retire telefones, e-mails, links, documentos e placas de veículos: o texto não pode ter dados pessoais.';
  end if;

  -- Uma publicação por vez, para duas pessoas não criarem a mesma vaga em duplicidade.
  perform pg_advisory_xact_lock(8261, 1);
  select id into v_id from public.vagas
  where tipo = p_tipo and reserva = p_reserva
    and lat between v_lat - 0.0001 and v_lat + 0.0001
    and lng between v_lng - 0.0002 and v_lng + 0.0002
    and sqrt(power((lat - v_lat) * 111320, 2)
           + power((lng - v_lng) * 111320 * cos(radians(v_lat)), 2)) < 8
  order by criado_em limit 1;

  if v_id is null then
    perform public.registrar_acao(v, 'criar', 20, interval '1 day', 'Limite de novas vagas por dia atingido.');
    insert into public.vagas (tipo, lat, lng, reserva, perto, referencia, placa, criado_por)
    values (p_tipo, v_lat, v_lng, p_reserva, p_perto, trim(p_referencia), trim(p_placa), v)
    returning id into v_id;
  end if;
  perform public.informar(v_id, p_situacao, p_em_minutos);
  return v_id;
end $$;

create or replace function public.votar(p_informe uuid, p_confirma boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v uuid := public.exigir_conta();
  v_autor uuid;
  v_vaga uuid;
  i public.informes;
  v_prazo interval;
  v_mudou int;
begin
  perform public.garantir_perfil(v);
  select autor, vaga_id into v_autor, v_vaga from public.informes where id = p_informe;
  if v_autor = v then raise exception 'Você não pode avaliar a própria informação.'; end if;
  -- Quem vota e quem é avaliado, sempre na mesma ordem.
  perform 1 from public.perfis where id in (v, v_autor) order by id for no key update;
  if not exists (select 1 from public.perfis where id = v) then
    raise exception using errcode = 'VG401', message = 'Entre com sua conta de teste.';
  end if;
  perform public.registrar_acao(v, 'votar', 60, interval '1 hour', 'Limite de avaliações por hora atingido. Tente mais tarde.');
  perform 1 from public.vagas where id = v_vaga for no key update;
  select * into i from public.informes where id = p_informe for update;
  if i.id is null or i.expira_em <= now() then raise exception 'Esta informação já expirou.'; end if;
  if i.id is distinct from (public.informe_vigente(i.vaga_id)).id then
    raise exception 'Esta informação já foi substituída por outra mais recente.';
  end if;

  insert into public.votos (informe_id, usuario, confirma, peso)
  select p_informe, v, p_confirma, 0.5 + public.faixa_reputacao(acertos, erros)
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
  perform public.recalcular_reputacao(array[i.autor]);
end $$;

create or replace function public.denunciar_vaga(p_vaga uuid, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v uuid := public.usuario_atual();
begin
  perform public.registrar_acao(v, 'denunciar', 20, interval '1 day', 'Limite de denúncias por dia atingido.');
  if not exists (select 1 from public.vagas where id = p_vaga) then raise exception 'Vaga não encontrada.'; end if;
  insert into public.alertas (vaga_id, usuario, motivo) values (p_vaga, v, p_motivo)
  on conflict (vaga_id, usuario, motivo) do update set criado_em = now();
  if p_motivo = 'dados_pessoais' then
    update public.vagas set texto_oculto = true where id = p_vaga and not texto_oculto;
  end if;
end $$;

-- Decisão do administrador sobre um texto oculto. Nenhum usuário do app a executa.
create function public.revisar_texto(p_vaga uuid, p_decisao text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_decisao is null or p_decisao not in ('reexibir', 'apagar') then
    raise exception 'Decisão deve ser reexibir ou apagar.';
  end if;
  update public.vagas set texto_oculto = false,
    referencia = case p_decisao when 'apagar' then '' else referencia end,
    placa = case p_decisao when 'apagar' then '' else placa end
  where id = p_vaga and texto_oculto;
  if not found then raise exception 'Esta vaga não tem texto oculto.'; end if;
end $$;

-- ---------------------------------------------------------------- exclusão e retenção

-- Vale tanto para "Apagar meus dados" quanto para a exclusão pelo painel.
-- Informes, votos, denúncias e ações da pessoa somem em cascata.
create function public.ao_excluir_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_avaliados uuid[];
begin
  select array_agg(distinct i.autor) into v_avaliados
  from public.votos w join public.informes i on i.id = w.informe_id where w.usuario = old.id;
  perform 1 from public.perfis where id = any (v_avaliados) order by id for no key update;

  perform 1 from public.vagas where criado_por = old.id order by id for update;
  delete from public.vagas s where s.criado_por = old.id
    and not exists (select 1 from public.informes i where i.vaga_id = s.id and i.autor <> old.id);
  update public.vagas set referencia = '', placa = '' where criado_por = old.id;

  delete from public.votos where usuario = old.id;
  perform public.recalcular_reputacao(v_avaliados);
  return old;
end $$;
create trigger ao_excluir_perfil before delete on public.perfis
  for each row execute function public.ao_excluir_perfil();

create or replace function public.apagar_meus_dados()
returns void language plpgsql security definer set search_path = '' as $$
declare v uuid := public.exigir_conta();
begin
  perform 1 from public.perfis
  where id = v or id in (select i.autor from public.votos w join public.informes i on i.id = w.informe_id where w.usuario = v)
  order by id for no key update;
  delete from auth.users where id = v;
end $$;

-- Retenção de 90 dias. Agendada na 0001 para rodar todo dia pelo pg_cron.
create or replace function public.limpar_antigos()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_corte timestamptz := now() - interval '90 days';
  v_autores uuid[];
  n_informes int;
  n_autorias int;
  n_denuncias int;
begin
  select array_agg(distinct autor) into v_autores from public.informes where criado_em < v_corte;
  perform 1 from public.perfis where id = any (v_autores) order by id for no key update;

  -- A vaga continua no mapa, mas ninguém mais sabe quem a criou nem a que horas.
  perform 1 from public.vagas where criado_por is not null and criado_em < v_corte order by id for no key update;
  update public.vagas set criado_por = null, criado_em = date_trunc('day', criado_em, 'UTC')
  where criado_por is not null and criado_em < v_corte;
  get diagnostics n_autorias = row_count;

  delete from public.informes where criado_em < v_corte;
  get diagnostics n_informes = row_count;
  perform public.recalcular_reputacao(v_autores);
  delete from public.alertas where criado_em < v_corte;
  get diagnostics n_denuncias = row_count;
  delete from public.acoes where criado_em < now() - interval '1 day';

  delete from public.limpezas where feita_em < v_corte;
  insert into public.limpezas (informes, autorias, denuncias) values (n_informes, n_autorias, n_denuncias);
end $$;

-- ---------------------------------------------------------------- permissões

-- Lista completa e explícita: só contas autenticadas, só as 8 funções do app.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.vagas_na_area(float8, float8, float8, float8),
  public.chance_por_regiao(float8, float8, float8, float8),
  public.informar(uuid, text, int),
  public.criar_vaga(text, float8, float8, text, text, text, text, text, int),
  public.votar(uuid, boolean),
  public.denunciar_vaga(uuid, text),
  public.minha_reputacao(),
  public.apagar_meus_dados()
to authenticated;

-- Sem o agendamento, os prazos de 90 dias não seriam cumpridos.
do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise warning 'pg_cron ausente: a limpeza diária NÃO está agendada.';
  end if;
end $$;
