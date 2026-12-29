set role authenticated;
select t.sou(1);
select t.nova('livre');
select t.ok(jsonb_array_length(t.area()) = 1 and (t.area()->0->'info'->>'meu')::bool, 'publicar: autor vê a vaga como sua');
select t.ok(abs(extract(epoch from now() - (public.vagas_na_area(-8.08, -34.91, -8.04, -34.87)->>'agora')::timestamptz)) < 1, 'leitura traz a hora do servidor');
select t.falha($$select public.votar(t.informe(), true)$$, '%própria%', 'votar: autor não vota em si');
select t.falha($$select public.informar(t.vaga(), 'livre', 10)$$, 'Tempo de saída%', 'informar: livre não aceita espera');
select t.falha($$select public.informar(t.vaga(), 'saindo', 31)$$, 'Tempo de saída%', 'informar: saída em até 30 min');

select t.sou(2);
select t.ok(t.nova('livre', -8.06003) = t.vaga(), 'publicar: vaga a 3 m é a mesma');
reset role; delete from public.informes where autor = t.id(2); set role authenticated;
select public.votar(t.informe(), true);
select public.votar(t.informe(), true);
select t.ok((t.area()->0->'info'->>'confirmacoes')::int = 1 and (t.area()->0->'info'->>'peso_confirma')::float = 1
  and (t.area()->0->'info'->>'meu_voto')::bool, 'confirmar: conta uma vez, com peso 1');
select t.sou(1);
select t.ok(public.minha_reputacao() = '{"acertos":1,"erros":0}', 'confirmação vira acerto');
select t.sou(2);
select public.votar(t.informe(), false);
select t.sou(1);
select t.ok(public.minha_reputacao() = '{"acertos":0,"erros":1}', 'trocar o voto recalcula a reputação');
select t.sou(3);
select public.votar(t.informe(), false);
select t.ok(t.area()->0->'info' = 'null', 'contestar: duas derrubam o informe');

select public.informar(t.vaga(), 'ocupada');
reset role;
update public.informes set criado_em = criado_em - interval '50 min', disponivel_em = disponivel_em - interval '50 min',
  renovado_em = renovado_em - interval '50 min', expira_em = expira_em - interval '50 min' where situacao = 'ocupada';
set role authenticated;
select t.sou(4);
select public.votar(t.informe(), true);
select t.ok((t.area()->0->'info'->>'expira_em')::timestamptz > now() + interval '58 min', 'confirmação renova a validade');
reset role; update public.informes set expira_em = now(); set role authenticated;
select t.sou(5);
select t.falha($$select public.votar(t.informe(), true)$$, '%expirou%', 'expirada: não aceita voto');

select public.denunciar_vaga(t.vaga(), 'proibido');
select public.denunciar_vaga(t.vaga(), 'proibido');
select public.denunciar_vaga(t.vaga(), 'nao_existe');
select t.ok((t.area()->0->>'alertas')::int = 1, 'denúncia conta uma vez por pessoa');

select t.falha($$select public.vagas_na_area(-30, -50, -20, -40)$$, 'Aproxime%', 'área grande demais é recusada');

-- Exclusão de conta: 10 cria duas vagas; 11 informa numa delas e tem o informe confirmado por 10.
select t.sou(10);
select t.nova('livre', -8.061, -34.881, 'texto do usuario 10') as so_minha \gset
select t.nova('livre', -8.062, -34.882, 'texto do usuario 10') as compartilhada \gset
select public.denunciar_vaga(t.vaga(), 'proibido');
select t.sou(11);
select public.informar(:'compartilhada', 'ocupada') as do_11 \gset
select t.sou(10);
select public.votar(:'do_11', true);
select t.sou(11);
select t.ok(public.minha_reputacao()->>'acertos' = '1', 'exclusão: 11 tinha 1 acerto dado por 10');
select t.sou(10);
select public.apagar_meus_dados();
reset role;
select t.ok(not exists (select 1 from auth.users where id = t.id(10)) and not exists (select 1 from public.perfis where id = t.id(10)), 'exclusão: conta e perfil somem');
select t.ok(not exists (select 1 from public.informes where autor = t.id(10)) and not exists (select 1 from public.votos where usuario = t.id(10))
  and not exists (select 1 from public.alertas where usuario = t.id(10)), 'exclusão: informes, votos e denúncias somem');
select t.ok(not exists (select 1 from public.vagas where id = :'so_minha'), 'exclusão: vaga que só ele informou some');
select t.ok((select criado_por is null and referencia = '' and placa = '' from public.vagas where id = :'compartilhada'), 'exclusão: vaga usada por outros fica sem autoria e sem textos');
select t.ok((select acertos = 0 and erros = 0 from public.perfis where id = t.id(11)), 'exclusão: reputação de quem ele avaliou é recalculada');
select t.ok(exists (select 1 from public.informes where id = :'do_11') and exists (select 1 from auth.users where id = t.id(11)), 'exclusão: dados dos outros ficam');
-- Pelo painel, a conta é apagada direto em auth.users.
set role authenticated; select t.sou(12); select t.nova('livre', -8.063, -34.883) as v12 \gset
reset role; delete from auth.users where id = t.id(12);
select t.ok(not exists (select 1 from public.vagas where id = :'v12'), 'exclusão pelo painel tem o mesmo efeito');

-- Retenção.
set role authenticated; select t.sou(13); select t.nova('livre', -8.064, -34.884) as v13 \gset
select public.informar(:'v13', 'ocupada') as i13 \gset
select t.sou(14); select public.votar(:'i13', true); select public.denunciar_vaga(:'v13', 'proibido');
reset role;
update public.informes set criado_em = now() - interval '91 days' where vaga_id = :'v13';
update public.alertas set criado_em = now() - interval '91 days' where vaga_id = :'v13';
select public.limpar_antigos();
select t.ok(not exists (select 1 from public.informes where vaga_id = :'v13') and not exists (select 1 from public.alertas where vaga_id = :'v13'), 'limpeza: informes e denúncias somem após 90 dias');
select t.ok((select acertos = 0 from public.perfis where id = t.id(13)), 'limpeza: reputação é recalculada');
