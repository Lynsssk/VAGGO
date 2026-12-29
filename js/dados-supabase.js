// Acesso aos dados reais. Mesma interface de dados-demo.js.

function carregarBiblioteca() {
  return new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = 'vendor/supabase/supabase.js';
    s.onload = () => ok(window.supabase);
    s.onerror = () => erro(new Error('Não foi possível carregar o app. Verifique sua conexão.'));
    document.head.append(s);
  });
}

export async function criarDadosSupabase({ supabaseUrl, supabaseKey }) {
  const { createClient } = await carregarBiblioteca();
  const sb = createClient(supabaseUrl, supabaseKey);
  let entrando = null;

  // Só cria usuário (anônimo) na primeira participação; quem apenas consulta não gera conta.
  async function garantirUsuario() {
    const { data } = await sb.auth.getSession();
    if (data.session) return;
    entrando ??= sb.auth.signInAnonymously().finally(() => { entrando = null; });
    const { error } = await entrando;
    if (error) throw new Error('Não foi possível identificar este aparelho. Tente novamente.');
  }

  async function chamar(funcao, args) {
    const { data, error } = await sb.rpc(funcao, args);
    if (!error) return data;
    console.error(funcao, error);
    // P0001 = mensagens escritas por nós nas funções do banco.
    throw new Error(error.code === 'P0001' ? error.message : 'Não foi possível falar com o servidor. Tente novamente.');
  }
  const participar = async (funcao, args) => { await garantirUsuario(); return chamar(funcao, args); };
  const area = (l) => ({ p_sul: l.sul, p_oeste: l.oeste, p_norte: l.norte, p_leste: l.leste });

  return {
    demo: false,
    vagas: (l) => chamar('vagas_na_area', area(l)),
    regioes: (l) => chamar('chance_por_regiao', area(l)),
    informar: (id, situacao, minutos = 0) =>
      participar('informar', { p_vaga: id, p_situacao: situacao, p_em_minutos: minutos }),
    criar: (v) => participar('criar_vaga', {
      p_tipo: v.tipo, p_lat: v.lat, p_lng: v.lng, p_reserva: v.reserva, p_perto: v.perto,
      p_referencia: v.referencia, p_placa: v.placa, p_situacao: v.situacao, p_em_minutos: v.minutos,
    }),
    votar: (informeId, confirma) => participar('votar', { p_informe: informeId, p_confirma: confirma }),
    denunciar: (id, motivo) => participar('denunciar_vaga', { p_vaga: id, p_motivo: motivo }),
    async reputacao() {
      const { data } = await sb.auth.getSession();
      return data.session ? chamar('minha_reputacao') : { acertos: 0, erros: 0 };
    },
    async apagarMeusDados() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return;
      await chamar('apagar_meus_dados');
      await sb.auth.signOut({ scope: 'local' });
    },
  };
}
