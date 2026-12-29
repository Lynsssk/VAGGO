// O app de verdade no Chromium. A parte "real" responde pelo banco temporário
// de supabase/tests/run.sh, com as migrações aplicadas: só o servidor de login
// e o HTTP do Supabase são simulados. Rodar: npm run test:navegador
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('node:child_process');
const { join } = require('node:path');

const PORTA = 8123, APP = `http://localhost:${PORTA}`, SB = 'https://teste.supabase.co';
const FOTOS = process.env.FOTOS;
let falhas = 0, servidor;
const ok = (c, nome) => { console.log(`  ${c ? 'ok' : 'FALHOU'}: ${nome}`); if (!c) falhas++; };
const sql = (...cmds) => execFileSync('bash', ['-c', 'sql "$@"', '_', ...cmds.flatMap((c) => ['-c', c])],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const uid = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const lit = (v) => (v === null ? 'null' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (n) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uid(n), role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })}.x`;

async function supabaseFalso(rota) {
  const q = rota.request(), u = new URL(q.url());
  if (q.method() === 'OPTIONS') return rota.fulfill({ headers: CORS });
  const json = (status, corpo) => rota.fulfill({ status, headers: CORS, json: corpo });
  if (u.pathname === '/auth/v1/token') {
    const { email, password } = q.postDataJSON();
    const n = Number(/^u(\d+)@/.exec(email)?.[1]);
    if (!n || password !== 'senha') return json(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    return json(200, { access_token: token(n), token_type: 'bearer', expires_in: 3600, refresh_token: 'r', user: { id: uid(n), email, aud: 'authenticated' } });
  }
  const m = /^\/rest\/v1\/rpc\/(\w+)$/.exec(u.pathname);
  if (!m) return json(404, {});
  const sub = JSON.parse(Buffer.from(q.headers().authorization.split('.')[1] ?? '', 'base64url').toString() || '{}').sub;
  const args = Object.entries(q.postDataJSON() ?? {}).map(([k, v]) => `${k} => ${lit(v)}`).join(', ');
  try {
    const saida = sql('\\set VERBOSITY verbose', `set role ${sub ? 'authenticated' : 'anon'}`,
      `select set_config('request.jwt.claim.sub', '${sub ?? ''}', false)`, `select to_jsonb(public.${m[1]}(${args}))`).split('\n').slice(1).join('\n');
    return json(200, saida ? JSON.parse(saida) : null);
  } catch (e) {
    const [, code, message] = /ERROR:\s+(\w{5}): (.*)/.exec(e.stderr) ?? [null, 'XX000', String(e)];
    return json(400, { code, message });
  }
}

(async () => {
  servidor = spawn('node', [join(__dirname, '..', 'scripts', 'servidor.mjs')], { env: { ...process.env, PORT: PORTA } });
  await new Promise((r) => servidor.stdout.once('data', r));
  const b = await chromium.launch();
  const foto = (p, nome) => FOTOS && p.screenshot({ path: join(FOTOS, `${nome}.png`) });
  const erros = [];

  async function abrir({ config, relogio = 0, sw = 'block', supabase = supabaseFalso, espera = true } = {}) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', serviceWorkers: sw });
    await c.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#eef0ea"/><path d="M0 60H256M0 190H256M80 0V256M200 0V256" stroke="#fff" stroke-width="12"/></svg>' }));
    if (config !== undefined) await c.route('**/js/config.local.js', (r) => r.fulfill(typeof config === 'string' ? { contentType: 'text/javascript', body: config } : config));
    const chamadas = [];
    await c.route(`${SB}/**`, (r) => { chamadas.push(new URL(r.request().url()).pathname); return supabase(r); });
    if (relogio) await c.addInitScript((d) => { const R = Date.now; Date.now = () => R() + d; }, relogio);
    c.setDefaultTimeout(8000);
    const p = await c.newPage();
    p.on('pageerror', (e) => erros.push(String(e)));
    await p.goto(APP);
    if (espera) await p.waitForFunction(() => !document.getElementById('aviso').hidden || document.getElementById('painel').open);
    return Object.assign(p, { chamadas });
  }
  const pinos = (p) => p.$$eval('.leaflet-marker-icon.pino', (x) => x.map((e) => e.title));
  const LOCAL = `export default { supabaseUrl: '${SB}', supabaseKey: 'sb_publishable_' + 'teste' };`;
  const entrar = async (n, extra) => {
    const p = await abrir({ config: LOCAL, ...extra });
    await p.fill('[type=email]', `u${n}@teste.local`); await p.fill('[type=password]', 'senha');
    await p.click('#painel button[type=submit]'); await p.waitForSelector('#painel', { state: 'hidden' });
    return p;
  };
  const fechar = (p) => p.click('#painel >> text=Fechar');
  const recarregar = async (p) => { await p.reload(); await p.waitForSelector('.pino'); };

  console.log('  -- demonstração');
  let p = await abrir();
  ok((await pinos(p)).length === 9 && p.chamadas.length === 0, 'sem configuração: 9 vagas fictícias e nenhuma chamada ao Supabase');
  ok(await p.textContent('#aviso') === 'Demonstração: as vagas são fictícias.', 'a demonstração se identifica na tela');
  await p.getByTitle(/^Zona Azul: Livre, informação recente$/).click({ force: true });
  const zona = await p.textContent('.regra');
  ok(/Recife/.test(zona) && /ponto de venda autorizado/.test(zona) && /Ainda sem confirmação oficial/.test(zona), 'Zona Azul do Recife, com os dois meios e as pendências');
  await foto(p, 'demo-zona-azul');
  await p.click('text=Informação errada'); await p.waitForSelector('text=Você contestou');
  await p.click('text=Estacionei aqui'); await p.waitForSelector('.estado:has-text("ocupada")'); await fechar(p);
  await p.click('text=Saí da vaga'); await p.waitForSelector('#meu-carro', { state: 'hidden' });
  await p.click('text=Chance por região'); await p.waitForSelector('path.leaflet-interactive');
  await p.click('#nova-vaga'); await p.click('#marcar-ok'); await p.check('[type=checkbox]'); await p.click('text=Publicar');
  await p.waitForSelector('#painel', { state: 'hidden' });
  ok(await p.evaluate(() => JSON.parse(localStorage['vaggo-demo-v2']).vagas.length) === 10, 'contestar, estacionar, sair, regiões e publicar continuam funcionando');
  p = await abrir({ config: { status: 404, body: '' } });
  ok((await pinos(p)).length === 9, 'hospedagem sem o arquivo (404): demonstração');
  p = await abrir({ config: { contentType: 'text/html', body: '<html>' } });
  ok((await pinos(p)).length === 9, 'hospedagem que devolve HTML no lugar do 404: demonstração');
  p = await abrir({ sw: 'allow' });
  await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(500);
  await p.context().setOffline(true); await recarregar(p);
  ok((await pinos(p)).length === 9, 'demonstração abre sem internet');

  console.log('  -- configuração com problema');
  for (const [nome, config, texto] of [
    ['incompleta', `export default { supabaseUrl: '${SB}' };`, /incompleta/],
    ['com chave privada', `export default { supabaseUrl: '${SB}', supabaseKey: 'sb_' + 'secret_x' };`, /privada/],
    ['com erro de digitação', 'export default { supabaseUrl: ', /tem um erro/],
    ['com falha do servidor', { status: 500, body: '' }, /Não foi possível ler/],
  ]) {
    p = await abrir({ config });
    ok(texto.test(await p.textContent('#aviso')) && (await pinos(p)).length === 0 && p.chamadas.length === 0
      && await p.isDisabled('#nova-vaga'), `${nome}: mostra o erro, sem vagas fictícias`);
  }
  p = await abrir({ config: LOCAL, supabase: (r) => r.abort() });
  await p.fill('[type=email]', 'u1@teste.local'); await p.fill('[type=password]', 'senha'); await p.click('#painel button[type=submit]');
  await p.waitForSelector('#toast:has-text("Não foi possível entrar")');
  ok((await pinos(p)).length === 0, 'Supabase fora do ar: erro, sem vagas fictícias');

  console.log('  -- banco real (temporário), com contas diferentes');
  p = await abrir({ config: LOCAL });
  await p.waitForSelector('#painel >> text=testes fechados');
  ok(p.chamadas.length === 0 && (await pinos(p)).length === 0, 'sem entrar: nada é consultado nem exibido');
  await foto(p, 'entrada');
  await p.fill('[type=email]', 'u1@teste.local'); await p.fill('[type=password]', 'errada'); await p.click('#painel button[type=submit]');
  await p.waitForSelector('#toast:has-text("incorretos")'); ok(true, 'senha errada é recusada');

  await p.fill('[type=email]', 'u77@teste.local'); await p.fill('[type=password]', 'senha'); await p.click('#painel button[type=submit]');
  await p.waitForSelector('#toast:has-text("não foi convidada")');
  ok(await p.$eval('#painel', (d) => d.open) && (await pinos(p)).length === 0, 'conta não convidada, com senha certa, não entra');
  await p.reload(); await p.waitForSelector('#painel >> text=testes fechados'); ok(true, 'e a sessão dela não fica guardada');

  const A = await entrar(1);
  await A.click('#nova-vaga'); await A.waitForTimeout(400); await A.click('#marcar-ok');
  await A.fill('[name=referencia]', 'ligue 81 99999-0000'); await A.check('[type=checkbox]'); await A.click('text=Publicar');
  await A.waitForSelector('#toast:has-text("dados pessoais")'); ok(true, 'texto com telefone é recusado');
  await A.fill('[name=referencia]', '<img src=x onerror=alert(1)>'); await A.click('text=Publicar');
  await A.waitForSelector('.pino');
  ok((await pinos(A))[0] === 'Rua: Talvez livre, precisa de confirmação', 'A publica: aparece em amarelo');

  const B = await entrar(2); await B.waitForSelector('.pino'); await B.click('.pino');
  ok(await B.locator('#painel >> text=<img src=x').count() === 1 && await B.locator('#painel img').count() === 0, 'texto de A aparece para B como texto, sem executar');
  await B.click('text=Confirmar'); await B.waitForSelector('text=Você confirmou'); await fechar(B);
  ok((await pinos(B))[0] === 'Rua: Livre, informação recente', 'B confirma: fica verde');
  await A.click('text=Ajuda'); await A.waitForSelector('text=com 1 acertos'); ok(true, 'A ganha 1 acerto');
  ok(/u1@teste\.local/.test(await A.textContent('#painel')), 'Ajuda mostra a conta em uso'); await foto(A, 'conta'); await fechar(A);

  const adiantado = await entrar(3, { relogio: 6 * 3600_000 }); await adiantado.waitForSelector('.pino');
  ok((await pinos(adiantado))[0] === 'Rua: Livre, informação recente', 'celular 6 h adiantado: vaga continua válida');
  sql("update public.informes set criado_em = criado_em - interval '20 min', renovado_em = renovado_em - interval '20 min', disponivel_em = disponivel_em - interval '20 min', expira_em = expira_em - interval '20 min'");
  const atrasado = await entrar(4, { relogio: -6 * 3600_000 }); await atrasado.waitForSelector('.pino');
  ok((await pinos(atrasado))[0] === 'Rua: Informação expirada', 'celular 6 h atrasado: vaga vencida fica cinza');

  await atrasado.click('.pino'); await atrasado.click('text=Está ocupada'); await atrasado.waitForSelector('.estado:has-text("Informada como ocupada")');
  ok(true, 'informar ocupada fica vermelha'); await fechar(atrasado);
  for (const x of [A, B]) { await recarregar(x); await x.click('.pino'); await x.click('text=Informação errada'); await x.waitForSelector('#toast:has-text("Contestação")'); await fechar(x); }
  await A.waitForTimeout(100); await recarregar(A);
  ok(!/ocupada/.test((await pinos(A))[0]), 'duas contestações derrubam o informe');
  await B.click('.pino'); await B.click('text=Dado pessoal no texto'); await B.waitForSelector('#toast:has-text("Denúncia")');
  ok(await B.locator('#painel >> text=<img src=x').count() === 0, 'denunciar dado pessoal esconde o texto'); await fechar(B);
  await B.click('.pino'); await B.click('text=Estacionei aqui'); await B.waitForSelector('#toast:has-text("avisar quando sair")'); await fechar(B);
  await B.click('text=Saio em 5 min'); await B.waitForSelector('#toast:has-text("5 min")');
  ok(/Deve vagar em \d min/.test((await pinos(B))[0]), 'estacionei e saio em 5 min');

  await A.evaluate(() => localStorage.setItem('vaggo-mapa-v2', JSON.stringify({ centro: [-8.017, -34.85], zoom: 18 })));
  await A.reload(); await A.waitForTimeout(500); await A.click('#nova-vaga'); await A.click('#marcar-ok');
  await A.waitForSelector('#toast:has-text("só é possível publicar no Recife")'); ok(!await A.$eval('#painel', (d) => d.open), 'publicar em Olinda é recusado');

  B.on('dialog', (d) => d.accept());
  await B.click('text=Ajuda'); await B.click('text=Apagar meus dados'); await B.waitForSelector('#toast:has-text("foram apagados")');
  ok(sql(`select count(*) from auth.users where id = '${uid(2)}'`) === '0' && (await pinos(B)).length === 0, 'B apaga a conta e perde o acesso');
  sql(`update auth.users set banned_until = now() + interval '1 day' where id = '${uid(3)}'`);
  await adiantado.reload(); await adiantado.waitForSelector('#painel >> text=testes fechados');
  ok((await pinos(adiantado)).length === 0, 'conta bloqueada no painel perde o acesso com o token ainda válido');
  await atrasado.click('text=Ajuda'); await atrasado.click('#painel >> text=Sair'); await atrasado.waitForSelector('.leaflet-marker-icon.pino', { state: 'detached' });
  ok(true, 'sair limpa o mapa');

  ok(erros.length === 0, `nenhum erro de JavaScript${erros.length ? `: ${erros[0]}` : ''}`);
  await b.close(); servidor.kill();
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); servidor?.kill(); process.exit(1); });
