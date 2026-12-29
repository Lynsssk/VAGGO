// Acesso aos dados reais. Mesma interface de dados-demo.js, mais entrar() e sair().

// O app reconhece este erro pela marca e abre a tela de entrada.
const precisaEntrar = (motivo = 'Entre com sua conta de teste.') => Object.assign(new Error(motivo), { precisaEntrar: true });

function carregarBiblioteca() {
  return new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = 'vendor/supabase/supabase.js';
    s.onload = () => ok(window.supabase);
    s.onerror = () => erro(new Error('Não foi possível carregar o app. Verifique sua conexão.'));
    document.head.append(s);
  });
}

export async function criarDadosSupabase({ supabaseUrl, supabaseKey, acesso }) {
  const { createClient } = await carregarBiblioteca();
  const sb = createClient(supabaseUrl.trim(), supabaseKey.trim());
  let entrando = null;

  const sessao = async () => (await sb.auth.getSession()).data.session;

  async function garantirUsuario() {
    if (await sessao()) return;
    if (acesso !== 'anonimo') throw precisaEntrar();
    entrando ??= sb.auth.signInAnonymously().finally(() => { entrando = null; });
    const { error } = await entrando;
    if (error) throw new Error('Não foi possível identificar este aparelho. Tente novamente.');
  }

  async function chamar(funcao, args) {
    await garantirUsuario();
    const { data, error } = await sb.rpc(funcao, args);
    if (!error) return data;
    console.error(funcao, error.code, error.message);
    // VG401: conta apagada, bloqueada ou não permitida. PGRST301/303: token vencido ou inválido.
    if (['VG401', 'PGRST301', 'PGRST303'].includes(error.code)) {
      await sb.auth.signOut({ scope: 'local' });
      throw precisaEntrar(error.code === 'VG401' ? error.message : undefined);
    }
    // P0001 = mensagens escritas por nós nas funções do banco.
    throw new Error(error.code === 'P0001' ? error.message : 'Não foi possível falar com o servidor. Tente novamente.');
  }
  const area = (l) => ({ p_sul: l.sul, p_oeste: l.oeste, p_norte: l.norte, p_leste: l.leste });

  return {
    demo: false,
    exigeEntrada: acesso === 'convite',
    conta: async () => { const s = await sessao(); return s && { email: s.user.email ?? null }; },
    async entrar(email, senha) {
      const { error } = await sb.auth.signInWithPassword({ email, password: senha });
      // A senha certa não basta: o banco também precisa reconhecer o convite.
      if (!error) return void await chamar('minha_reputacao');
      console.error('entrar', error.code);
      throw new Error({
        invalid_credentials: 'E-mail ou senha incorretos.',
        user_banned: 'Esta conta está bloqueada.',
        over_request_rate_limit: 'Muitas tentativas. Aguarde alguns minutos.',
      }[error.code] ?? 'Não foi possível entrar. Tente novamente.');
    },
    sair: async () => { await sb.auth.signOut({ scope: 'local' }); },
    vagas: (l) => chamar('vagas_na_area', area(l)),
    regioes: (l) => chamar('chance_por_regiao', area(l)),
    informar: (id, situacao, minutos = 0) =>
      chamar('informar', { p_vaga: id, p_situacao: situacao, p_em_minutos: minutos }),
    criar: (v) => chamar('criar_vaga', {
      p_tipo: v.tipo, p_lat: v.lat, p_lng: v.lng, p_reserva: v.reserva, p_perto: v.perto,
      p_referencia: v.referencia, p_placa: v.placa, p_situacao: v.situacao, p_em_minutos: v.minutos,
    }),
    votar: (informeId, confirma) => chamar('votar', { p_informe: informeId, p_confirma: confirma }),
    denunciar: (id, motivo) => chamar('denunciar_vaga', { p_vaga: id, p_motivo: motivo }),
    reputacao: async () => ((await sessao()) ? chamar('minha_reputacao') : { acertos: 0, erros: 0 }),
    async apagarMeusDados() {
      await chamar('apagar_meus_dados');
      await sb.auth.signOut({ scope: 'local' });
    },
  };
}
