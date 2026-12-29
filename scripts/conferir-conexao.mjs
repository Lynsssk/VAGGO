// Confere o projeto do Supabase pelo lado de fora, como um visitante faria.
// Só faz leituras: não cria conta, não entra e não mostra a chave.
// Uso, depois de preencher js/config.local.js: npm run conferir
import { pathToFileURL } from 'node:url';
import { CONFIG } from '../js/config.js';
import { modoDaConexao } from '../js/conexao.js';

/** @returns {Promise<{item: string, certo: boolean, visto: string}[]>} */
export async function conferir(config, buscar = fetch) {
  const base = config.supabaseUrl.trim().replace(/\/$/, ''), apikey = config.supabaseKey.trim();
  const pedir = async (caminho, corpo) => {
    try {
      const r = await buscar(base + caminho, {
        method: corpo ? 'POST' : 'GET',
        headers: { apikey, 'Content-Type': 'application/json' },
        body: corpo && JSON.stringify(corpo),
      });
      return { status: r.status, dados: await r.json().catch(() => null) };
    } catch (e) {
      return { status: 0, dados: null, visto: `sem resposta (${e.cause?.code ?? e.message})` };
    }
  };
  const visto = (r) => r.visto ?? `HTTP ${r.status}${r.dados?.code ? `, código ${r.dados.code}` : ''}`;

  const itens = [];
  const auth = await pedir('/auth/v1/settings');
  const chave = (item, valor, esperado) => itens.push({
    item, certo: auth.status === 200 && valor === esperado,
    visto: auth.status !== 200 ? visto(auth) : valor === undefined ? 'não informado' : valor ? 'ligado' : 'desligado',
  });
  const aberto = auth.dados?.disable_signup;
  chave('Cadastro de novas contas desligado', aberto === undefined ? undefined : !aberto, false);
  chave('Entrada anônima desligada', auth.dados?.external?.anonymous_users, false);
  chave('Entrada por e-mail ligada', auth.dados?.external?.email, true);

  // 42501 é a recusa por falta de permissão. Outro erro não prova que está fechado.
  const mapa = await pedir('/rest/v1/rpc/vagas_na_area', { p_sul: -8.08, p_oeste: -34.91, p_norte: -8.04, p_leste: -34.87 });
  itens.push({ item: 'Visitante não lê o mapa', certo: mapa.dados?.code === '42501', visto: visto(mapa) });
  for (const tabela of ['vagas', 'informes', 'perfis', 'convidados']) {
    const r = await pedir(`/rest/v1/${tabela}?limit=1`);
    itens.push({ item: `Visitante não lê a tabela ${tabela}`, certo: ['42501', 'PGRST205'].includes(r.dados?.code), visto: visto(r) });
  }
  return itens;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    const local = await import('../js/config.local.js').catch((e) => {
      throw new Error(e.code === 'ERR_MODULE_NOT_FOUND'
        ? 'Falta js/config.local.js. Copie js/config.local.exemplo.js e preencha.'
        : 'js/config.local.js tem um erro. Compare com o exemplo.');
    });
    const config = { ...CONFIG, ...local.default };
    if (modoDaConexao(config) === 'demo') throw new Error('js/config.local.js está vazio: preencha a URL e a chave publicável.');
    const itens = await conferir(config);
    for (const i of itens) console.log(`${i.certo ? 'ok   ' : 'FALHA'}  ${i.item}: ${i.visto}`);
    if (itens.some((i) => !i.certo)) process.exitCode = 1;
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
