// Decide entre demonstração e banco real. Regra: só abre a demonstração quando
// não há configuração nenhuma. Qualquer dúvida vira erro na tela, nunca dados
// fictícios no lugar dos reais.

const ULTIMO_MODO = 'vaggo-modo';

function papelDoJwt(chave) {
  try {
    const corpo = chave.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(corpo)).role;
  } catch { return null; }
}

/** @returns {'demo'|'real'} ou lança um erro com a explicação. */
export function modoDaConexao({ supabaseUrl, supabaseKey, acesso }) {
  const url = String(supabaseUrl ?? '').trim(), chave = String(supabaseKey ?? '').trim();
  if (!url && !chave) return 'demo';
  if (chave.startsWith('sb_secret_') || (papelDoJwt(chave) ?? 'anon') !== 'anon') {
    throw new Error('Chave privada no navegador: remova-a de js/config.local.js e gere outra no painel do Supabase. Use só a chave publicável.');
  }
  if (!url || !chave) throw new Error('Configuração do Supabase incompleta: preencha a URL e a chave publicável em js/config.local.js.');
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)) throw new Error('URL do Supabase inválida em js/config.local.js.');
  if (!chave.startsWith('sb_publishable_') && papelDoJwt(chave) !== 'anon') throw new Error('Chave do Supabase inválida em js/config.local.js.');
  if (!['convite', 'anonimo'].includes(acesso)) throw new Error('Tipo de acesso inválido na configuração.');
  return 'real';
}

/** Lê js/config.local.js, se existir. Ausente (404) é normal; ilegível é erro. */
async function lerConfigLocal() {
  let r;
  try {
    r = await fetch('js/config.local.js', { cache: 'no-cache' });
  } catch {
    // Sem rede não dá para saber se o arquivo existe: vale o último modo usado.
    if (localStorage.getItem(ULTIMO_MODO) === 'demo') return {};
    throw new Error('Sem conexão. Conecte-se à internet para abrir o VAGGO.');
  }
  // Algumas hospedagens devolvem uma página HTML no lugar do 404.
  const ehScript = /javascript/.test(r.headers.get('content-type') ?? '');
  if (r.status === 404 || (r.ok && !ehScript)) return {};
  if (!r.ok) throw new Error('Não foi possível ler js/config.local.js.');
  try {
    return (await import('./config.local.js')).default ?? {};
  } catch {
    throw new Error('O arquivo js/config.local.js tem um erro. Compare com config.local.exemplo.js.');
  }
}

export async function abrirDados(CONFIG) {
  const config = { ...CONFIG, ...await lerConfigLocal() };
  const modo = modoDaConexao(config);
  const dados = modo === 'real'
    ? await (await import('./dados-supabase.js')).criarDadosSupabase(config)
    : (await import('./dados-demo.js')).criarDadosDemo(config.centroInicial);
  localStorage.setItem(ULTIMO_MODO, modo);
  return dados;
}
