import { CONFIG } from './config.js';
import { avaliar, reputacao, tempoRelativo } from './confianca.js';
import { cidadeEm, horarioGeral } from './zona-azul.js';
import { abrirDados } from './conexao.js';

const L = window.L;
const $ = (id) => document.getElementById(id);

const TIPOS = {
  rua: 'Rua', zona_azul: 'Zona Azul', particular: 'Estacionamento particular', estabelecimento: 'Pátio de estabelecimento',
};
const PERTO = {
  nenhum: 'Nenhum', comercio: 'Comércio', hospital: 'Hospital', faculdade: 'Faculdade', transporte: 'Transporte público', outro: 'Outro',
};
const RESERVAS = {
  nenhuma: 'Não é reservada', pcd: 'Pessoa com deficiência', idoso: 'Pessoa idosa', outra: 'Outra (carga, táxi, farmácia…)',
};
const SIMBOLO = { verde: '✓', amarelo: '?', vermelho: '✕', cinza: '–' };

/** Cria elementos sem HTML em texto: o conteúdo vem de outros usuários. */
function h(tag, attrs = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  el.append(...filhos.flat().filter((f) => f != null && f !== false));
  return el;
}

// ------------------------------------------------------------------ avisos

let timerToast;
function toast(texto) {
  const t = $('toast');
  // Um <dialog> modal cobre o resto da página; o aviso precisa estar dentro dele.
  ($('painel').open ? $('painel') : document.body).append(t);
  t.textContent = texto;
  t.hidden = false;
  clearTimeout(timerToast);
  timerToast = setTimeout(() => { t.hidden = true; }, 4500);
}

function aviso(texto) {
  $('aviso').textContent = texto ?? '';
  $('aviso').hidden = !texto;
}

/** Executa uma ação de botão, evitando toque duplo e mostrando erros. */
async function agir(botao, acao) {
  if (botao) botao.disabled = true;
  try { await acao(); return true; }
  catch (e) {
    console.error(e);
    if (e.precisaEntrar) abrirEntrada();
    toast(e.message || 'Algo deu errado. Tente novamente.');
    return false;
  }
  finally { if (botao) botao.disabled = false; }
}

// ------------------------------------------------------------------ mapa

const guardado = (() => { try { return JSON.parse(localStorage.getItem('vaggo-mapa-v2')); } catch { return null; } })();
const mapa = L.map('mapa', { zoomControl: false }).setView(
  guardado?.centro ?? CONFIG.centroInicial, guardado?.zoom ?? CONFIG.zoomInicial);
L.tileLayer(CONFIG.tiles.url, { maxZoom: CONFIG.tiles.maxZoom, attribution: CONFIG.tiles.attribution }).addTo(mapa);
if (matchMedia('(min-width: 760px)').matches) L.control.zoom({ position: 'bottomright', zoomInTitle: 'Aproximar', zoomOutTitle: 'Afastar' }).addTo(mapa);

const camadaRegioes = L.layerGroup().addTo(mapa);
const camadaVagas = L.layerGroup().addTo(mapa);
const marcadores = new Map(); // id -> { marcador, assinatura }

let dados = null; // só existe depois de decidir entre demonstração e banco real
// Diferença entre o relógio do servidor e o deste aparelho: a validade das
// vagas segue sempre o servidor.
let diferencaRelogio = 0;
const agora = () => Date.now() + diferencaRelogio;
let vagas = [];
let pedido = 0;
const filtro = { tipos: new Set(), perto: '', soLivres: false, regioes: false };

function limites(folga = 0.15) {
  const b = mapa.getBounds().pad(folga);
  return { sul: b.getSouth(), oeste: b.getWest(), norte: b.getNorth(), leste: b.getEast() };
}

async function atualizar() {
  if (!dados) return;
  const meu = ++pedido;
  if (mapa.getZoom() < CONFIG.zoomMinimoVagas) {
    vagas = [];
    desenhar();
    camadaRegioes.clearLayers();
    aviso('Aproxime o mapa para ver as vagas.');
    return;
  }
  try {
    const l = limites();
    const [novas, regioes] = await Promise.all([dados.vagas(l), filtro.regioes ? dados.regioes(l) : []]);
    if (meu !== pedido) return; // o mapa já se moveu
    diferencaRelogio = Date.parse(novas.agora) - Date.now();
    vagas = novas.vagas;
    desenhar();
    desenharRegioes(regioes);
    aviso(dados.demo ? 'Demonstração: as vagas são fictícias.' : null);
  } catch (e) {
    if (meu !== pedido) return;
    if (e.precisaEntrar) {
      esvaziarMapa();
      aviso('Ambiente de testes fechado. Entre com sua conta para ver as vagas.');
      return;
    }
    console.error(e);
    desenhar(); // mantém as últimas vagas, com a idade recalculada
    aviso(navigator.onLine ? e.message : 'Sem conexão. As vagas podem estar desatualizadas.');
  }
}

function esvaziarMapa() {
  vagas = [];
  desenhar();
  camadaRegioes.clearLayers();
}

function visivel(v, estado) {
  return (!filtro.tipos.size || filtro.tipos.has(v.tipo))
    && (!filtro.perto || v.perto === filtro.perto)
    && (!filtro.soLivres || (estado.cor === 'verde' && v.reserva === 'nenhuma'));
}

function desenhar() {
  const instante = agora();
  const manter = new Set();
  for (const v of vagas) {
    const estado = avaliar(v, instante);
    if (!visivel(v, estado)) continue;
    manter.add(v.id);
    const reservada = v.reserva !== 'nenhuma';
    const titulo = `${TIPOS[v.tipo]}: ${estado.rotulo}${reservada ? ', vaga reservada' : ''}`;
    const assinatura = estado.cor + titulo;
    const atual = marcadores.get(v.id);
    if (atual?.assinatura === assinatura) continue;
    atual?.marcador.remove();
    const marcador = L.marker([v.lat, v.lng], {
      icon: L.divIcon({ className: `pino ${estado.cor}${reservada ? ' reservada' : ''}`, html: SIMBOLO[estado.cor], iconSize: [34, 34] }),
      title: titulo, alt: titulo, zIndexOffset: { verde: 300, amarelo: 200, vermelho: 100, cinza: 0 }[estado.cor],
    }).on('click', () => { if (!marcandoLocal) abrirVaga(v.id); }).addTo(camadaVagas);
    marcadores.set(v.id, { marcador, assinatura });
  }
  for (const [id, m] of marcadores) if (!manter.has(id)) { m.marcador.remove(); marcadores.delete(id); }
}

function desenharRegioes(regioes) {
  camadaRegioes.clearLayers();
  for (const r of regioes) {
    // Azul de intensidade variável: as cores de estado ficam reservadas para as vagas.
    L.rectangle([[r.lat, r.lng], [r.lat + 0.0025, r.lng + 0.0025]], {
      stroke: false, fillColor: '#123a7a', fillOpacity: 0.08 + r.chance * 0.5, bubblingMouseEvents: false,
    }).bindPopup(`<strong>Chance estimada: ${Math.round(r.chance * 100)}%</strong><br>${Number(r.total)} informes em 28 dias`)
      .addTo(camadaRegioes);
  }
}

// ------------------------------------------------------------------ filtros

function montarFiltros() {
  const alternar = (texto, ligado, aoMudar) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(ligado) }, texto);
    b.addEventListener('click', () => {
      const novo = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(novo));
      aoMudar(novo);
    });
    return b;
  };
  const perto = h('select', { 'aria-label': 'Perto de', onchange: () => { filtro.perto = perto.value; desenhar(); } },
    h('option', { value: '' }, 'Perto de: tudo'),
    Object.entries(PERTO).filter(([k]) => k !== 'nenhum').map(([k, t]) => h('option', { value: k }, t)));
  $('filtros').append(
    alternar('Só livres', false, (x) => { filtro.soLivres = x; desenhar(); }),
    ...[['rua', 'Rua'], ['zona_azul', 'Zona Azul'], ['particular', 'Particular'], ['estabelecimento', 'Estabelecimento']]
      .map(([k, t]) => alternar(t, false, (x) => { filtro.tipos[x ? 'add' : 'delete'](k); desenhar(); })),
    perto,
    alternar('Chance por região', false, (x) => { filtro.regioes = x; atualizar(); }),
  );
}

// ------------------------------------------------------------------ painel

function abrirPainel(titulo, ...conteudo) {
  const p = $('painel');
  const t = $('toast');
  if (p.contains(t)) document.body.append(t);
  p.replaceChildren(
    h('div', { class: 'cabeca' }, h('h2', { id: 'painel-titulo' }, titulo),
      h('button', { type: 'button', onclick: () => p.close() }, 'Fechar')),
    ...conteudo.flat().filter(Boolean));
  if (!p.open) p.showModal();
  p.scrollTop = 0;
}
$('painel').addEventListener('close', () => document.body.append($('toast')));
$('painel').addEventListener('click', (e) => { if (e.target === $('painel')) $('painel').close(); });

const pino = (cor) => h('span', { class: `pino ${cor}`, 'aria-hidden': 'true' }, SIMBOLO[cor]);

function linksNavegacao(lat, lng) {
  const abrir = (texto, href) => h('a', { class: 'link-botao', href, target: '_blank', rel: 'noopener' }, texto);
  return h('div', { class: 'botoes' },
    abrir('Google Maps', `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`),
    abrir('Waze', `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`),
    abrir('OpenStreetMap', `https://www.openstreetmap.org/directions?to=${lat},${lng}`));
}

function blocoZonaAzul(v) {
  const cidade = cidadeEm(v.lat, v.lng);
  if (!cidade) {
    return h('div', { class: 'regra' }, h('p', {}, h('strong', {}, 'Zona Azul')),
      h('p', {}, 'Ainda não temos as regras desta cidade. Siga o horário e o tempo máximo indicados na placa.'));
  }
  const momento = {
    dentro: 'Agora está dentro do horário geral da Zona Azul.',
    fora: 'Agora está fora do horário geral da Zona Azul.',
    conferir: 'Hoje é feriado. Confira na placa se a Zona Azul vale.',
  }[horarioGeral(cidade, new Date(agora()))];
  return h('div', { class: 'regra' },
    h('p', {}, h('strong', {}, momento)),
    h('p', {}, `${cidade.nome}. A placa do local sempre prevalece.`),
    h('ul', {}, cidade.regras.map((r) => h('li', {}, r))),
    cidade.pendencias.length > 0 && h('p', {}, h('strong', {}, 'Ainda sem confirmação oficial: '),
      `${cidade.pendencias.join('; ')}. ${cidade.contato}`),
    h('p', { class: 'suave' }, `Consultado em ${cidade.consultadoEm}. Fonte: `,
      h('a', { href: cidade.fonte, target: '_blank', rel: 'noopener' }, cidade.fonteNome)));
}

function abrirVaga(id) {
  const v = vagas.find((x) => x.id === id);
  if (!v) return;
  const estado = avaliar(v, agora());
  const i = v.info;
  const ativa = i && Date.parse(i.expira_em) > agora();
  const naVia = v.tipo === 'rua' || v.tipo === 'zona_azul';

  const fazer = (acao, mensagem) => (e) => agir(e.currentTarget, async () => {
    await acao();
    await atualizar();
    abrirVaga(id);
    toast(mensagem);
  });
  const botao = (texto, onclick, classe = '') => h('button', { type: 'button', class: classe, onclick }, texto);

  const detalhes = i && [
    `Publicada ${tempoRelativo(i.criado_em, agora())}`,
    i.renovado_em > i.criado_em && `confirmada ${tempoRelativo(i.renovado_em, agora())}`,
    `${i.confirmacoes} ${i.confirmacoes === 1 ? 'confirmação' : 'confirmações'}`,
    i.contestacoes > 0 && `${i.contestacoes} ${i.contestacoes === 1 ? 'contestação' : 'contestações'}`,
    ativa && `confiança de ${Math.round(estado.confianca * 100)}%`,
  ].filter(Boolean).join(' · ');

  abrirPainel(TIPOS[v.tipo],
    v.referencia && h('p', {}, v.referencia),
    h('div', { class: 'estado' }, pino(estado.cor), h('div', {}, h('strong', {}, estado.rotulo),
      detalhes && h('span', { class: 'suave' }, detalhes))),

    v.reserva !== 'nenhuma' && h('div', { class: 'regra alerta' },
      h('p', {}, h('strong', {}, `Vaga reservada: ${RESERVAS[v.reserva]}`)),
      h('p', {}, v.reserva === 'outra' ? 'Verifique na placa quem pode usar.' : 'Exige credencial visível no veículo.')),
    v.alertas > 0 && h('div', { class: 'regra alerta' },
      h('p', {}, `${v.alertas} ${v.alertas === 1 ? 'pessoa denunciou' : 'pessoas denunciaram'} um problema neste local. Confira antes de estacionar.`)),
    v.placa && h('p', {}, h('strong', {}, 'Placa ou regras: '), v.placa),
    v.tipo === 'zona_azul' && blocoZonaAzul(v),
    naVia && h('p', { class: 'suave' }, 'Vaga vazia não significa estacionamento permitido. Confira placas, pintura no chão e guias rebaixadas.'),

    ativa && !i.meu && [
      h('h3', {}, 'Esta informação está certa?'),
      h('div', { class: 'botoes' },
        botao(i.meu_voto === true ? 'Você confirmou' : 'Confirmar', fazer(() => dados.votar(i.id, true), 'Obrigado por confirmar.'), 'primario'),
        botao(i.meu_voto === false ? 'Você contestou' : 'Informação errada', fazer(() => dados.votar(i.id, false), 'Contestação registrada.'))),
    ],

    h('h3', {}, 'Como está a vaga agora?'),
    h('div', { class: 'botoes' },
      !(ativa && i.situacao === 'livre' && !i.meu) && botao('Está livre', fazer(() => dados.informar(id, 'livre'), 'Vaga informada como livre.')),
      !(ativa && i.situacao === 'ocupada' && !i.meu) && botao('Está ocupada', fazer(() => dados.informar(id, 'ocupada'), 'Vaga informada como ocupada.')),
      botao('Estacionei aqui', fazer(async () => {
        await dados.informar(id, 'ocupada');
        guardarCarro({ id, lat: v.lat, lng: v.lng, nome: v.referencia || TIPOS[v.tipo], desde: agora() });
      }, 'Lembre-se de avisar quando sair.'))),

    h('h3', {}, 'Ir até a vaga'),
    linksNavegacao(v.lat, v.lng),

    h('h3', {}, 'Problema neste local?'),
    h('div', { class: 'botoes' },
      [['proibido', 'Proibido estacionar'], ['nao_existe', 'Não existe'], ['dados_errados', 'Dados errados'], ['dados_pessoais', 'Dado pessoal no texto']].map(([motivo, texto]) =>
        botao(texto, fazer(() => dados.denunciar(id, motivo), 'Denúncia registrada.'), 'perigo'))),
  );
}

// ------------------------------------------------------------------ meu carro

// Um carro salvo por modo: as vagas da demonstração não existem no banco real.
const chaveCarro = () => (dados?.demo ? 'vaggo-carro-demo' : 'vaggo-carro-real');
function lerCarro() { try { return JSON.parse(localStorage.getItem(chaveCarro())); } catch { return null; } }
function guardarCarro(carro) {
  if (carro) localStorage.setItem(chaveCarro(), JSON.stringify(carro));
  else localStorage.removeItem(chaveCarro());
  mostrarCarro();
}
function mostrarCarro() {
  const c = lerCarro();
  const el = $('meu-carro');
  el.hidden = !c || marcandoLocal;
  if (!c) return;
  const sair = (minutos, texto) => h('button', {
    type: 'button', class: minutos ? '' : 'primario',
    onclick: (e) => agir(e.currentTarget, async () => {
      await dados.informar(c.id, 'saindo', minutos);
      if (!minutos) guardarCarro(null);
      await atualizar();
      toast(minutos ? 'Avisamos que a vaga deve abrir em 5 min.' : 'Obrigado por avisar. Boa viagem!');
    }),
  }, texto);
  el.replaceChildren(
    h('p', {}, h('strong', {}, 'Seu carro: '), `${c.nome}, ${tempoRelativo(new Date(c.desde).toISOString(), agora())}`),
    h('div', { class: 'botoes' }, sair(0, 'Saí da vaga'), sair(5, 'Saio em 5 min'),
      h('button', { type: 'button', onclick: () => mapa.setView([c.lat, c.lng], 18) }, 'Ver no mapa'),
      h('button', { type: 'button', onclick: () => guardarCarro(null) }, 'Esquecer')));
}

// ------------------------------------------------------------------ nova vaga

let marcandoLocal = false;
function marcarLocal(ligar) {
  marcandoLocal = ligar;
  $('mira').hidden = !ligar;
  $('marcando').hidden = !ligar;
  $('nova-vaga').hidden = ligar;
  mostrarCarro();
}
$('nova-vaga').addEventListener('click', async () => {
  if (dados.exigeEntrada && !await dados.conta()) return abrirEntrada();
  if (mapa.getZoom() < 18) mapa.setZoom(18);
  marcarLocal(true);
});
$('marcar-cancelar').addEventListener('click', () => marcarLocal(false));
$('marcar-ok').addEventListener('click', () => {
  const c = mapa.getCenter();
  // O banco faz a verificação que vale; esta só avisa antes de preencher tudo.
  if (!dados.demo && !cidadeEm(c.lat, c.lng)?.piloto) return toast('Nesta fase, só é possível publicar no Recife.');
  formularioVaga(c);
});

function formularioVaga({ lat, lng }) {
  const opcoes = (mapaOpcoes) => Object.entries(mapaOpcoes).map(([k, t]) => h('option', { value: k }, t));
  const campo = (texto, el) => h('label', { class: 'campo' }, texto, el);
  const permitido = h('input', { type: 'checkbox', required: true });
  const enviar = h('button', { class: 'primario', type: 'submit' }, 'Publicar');
  const form = h('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      const f = new FormData(form);
      const [situacao, minutos] = f.get('situacao').split(':');
      const ok = await agir(enviar, () => dados.criar({
        tipo: f.get('tipo'), lat, lng, reserva: f.get('reserva'), perto: f.get('perto'),
        referencia: f.get('referencia').trim(), placa: f.get('placa').trim(), situacao, minutos: Number(minutos ?? 0),
      }));
      if (!ok) return;
      $('painel').close();
      marcarLocal(false);
      toast('Vaga publicada. Obrigado!');
      atualizar();
    },
  },
    campo('Situação', h('select', { name: 'situacao' }, opcoes({
      livre: 'Está livre agora', 'saindo:0': 'Estou saindo agora', 'saindo:5': 'Saio em 5 minutos', 'saindo:10': 'Saio em 10 minutos', ocupada: 'Está ocupada',
    }))),
    campo('Tipo', h('select', { name: 'tipo' }, opcoes(TIPOS))),
    campo('Vaga reservada?', h('select', { name: 'reserva' }, opcoes(RESERVAS))),
    campo('Perto de', h('select', { name: 'perto' }, opcoes(PERTO))),
    campo('Referência (opcional)', h('input', { name: 'referencia', maxlength: 80, placeholder: 'Em frente ao número 120' })),
    campo('O que diz a placa? (opcional)', h('input', { name: 'placa', maxlength: 160, placeholder: 'Seg a sex, 8h às 18h, máximo 2 h' })),
    h('label', { class: 'marcar' }, permitido, h('span', {}, 'Conferi a sinalização e é permitido estacionar aqui.')),
    h('p', { class: 'suave' }, 'O local e o texto ficam visíveis para os outros usuários, sem o seu nome. Não publique garagens particulares nem inclua nomes, telefones ou placas de veículos.'),
    h('div', { class: 'botoes' }, enviar));
  abrirPainel('Informar vaga', form);
}

// ------------------------------------------------------------------ localização

let marcaEu, circuloEu;
$('localizar').addEventListener('click', (e) => {
  const b = e.currentTarget;
  if (!navigator.geolocation) return toast('Este navegador não oferece localização.');
  b.disabled = true;
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    b.disabled = false;
    const ponto = [coords.latitude, coords.longitude];
    marcaEu?.remove(); circuloEu?.remove();
    circuloEu = L.circle(ponto, { radius: coords.accuracy, weight: 1, color: '#2f6fed', fillOpacity: 0.08, interactive: false }).addTo(mapa);
    marcaEu = L.marker(ponto, { icon: L.divIcon({ className: 'eu', iconSize: [18, 18] }), title: 'Você está aqui', interactive: false }).addTo(mapa);
    mapa.setView(ponto, Math.max(mapa.getZoom(), 17));
  }, (erro) => {
    b.disabled = false;
    toast(erro.code === erro.PERMISSION_DENIED
      ? 'Localização bloqueada. Libere nas permissões do navegador ou busque um endereço.'
      : 'Não foi possível obter sua localização.');
  }, { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 });
});

// ------------------------------------------------------------------ busca
// Só ao enviar: a política do Nominatim proíbe autocompletar e limita a
// 1 requisição por segundo somando todos os usuários do app.

const cacheBusca = new Map();
let ultimaBusca = 0;
$('busca').addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = $('busca-texto').value.trim();
  const lista = $('resultados');
  if (q.length < 3) return toast('Digite ao menos 3 letras.');
  await agir(e.submitter, async () => {
    let achados = cacheBusca.get(q);
    if (!achados) {
      const espera = ultimaBusca + 1500 - Date.now();
      if (espera > 0) await new Promise((r) => setTimeout(r, espera));
      ultimaBusca = Date.now();
      const c = mapa.getCenter();
      const url = new URL(CONFIG.nominatimUrl);
      url.search = new URLSearchParams({
        q, format: 'jsonv2', limit: 5, countrycodes: 'br', 'accept-language': 'pt-BR',
        viewbox: [c.lng - 0.3, c.lat + 0.3, c.lng + 0.3, c.lat - 0.3].join(','),
      });
      let r;
      try { r = await fetch(url); } catch { /* tratado abaixo */ }
      if (!r?.ok) throw new Error('A busca está indisponível agora. Mova o mapa até o local.');
      achados = await r.json();
      cacheBusca.set(q, achados);
    }
    lista.replaceChildren(...(achados.length ? achados.map((a) => h('li', {}, h('button', {
      type: 'button',
      onclick: () => { lista.hidden = true; mapa.setView([+a.lat, +a.lon], 17); },
    }, a.display_name))) : [h('li', {}, 'Nada encontrado. Tente incluir a cidade.')]));
    lista.hidden = false;
  });
});
$('busca-texto').addEventListener('input', () => { $('resultados').hidden = true; });
mapa.on('mousedown', () => { $('resultados').hidden = true; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('resultados').hidden = true; });

// ------------------------------------------------------------------ conta

function abrirEntrada() {
  const email = h('input', { type: 'email', autocomplete: 'username', required: true });
  const senha = h('input', { type: 'password', autocomplete: 'current-password', required: true });
  const botao = h('button', { class: 'primario', type: 'submit' }, 'Entrar');
  abrirPainel('Entrar', h('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      if (!await agir(botao, () => dados.entrar(email.value.trim(), senha.value))) return;
      $('painel').close();
      mostrarCarro();
      atualizar();
    },
  },
    h('p', {}, 'O VAGGO está em testes fechados. As contas são criadas pelo administrador.'),
    h('label', { class: 'campo' }, 'E-mail', email),
    h('label', { class: 'campo' }, 'Senha', senha),
    h('div', { class: 'botoes' }, botao)));
}

async function sair() {
  await dados.sair();
  guardarCarro(null);
  $('painel').close();
  pedido++; // descarta uma consulta em andamento
  await atualizar();
}

// ------------------------------------------------------------------ ajuda

$('abrir-sobre').addEventListener('click', async () => {
  let rep = { acertos: 0, erros: 0 }, conta = null;
  try { conta = await dados?.conta(); rep = await dados?.reputacao() ?? rep; } catch (e) { console.error(e); }
  const item = (cor, texto) => h('li', {}, pino(cor), texto);
  abrirPainel('Como funciona',
    h('ul', { class: 'legenda' },
      item('verde', 'Livre, com informação recente e confiável'),
      item('amarelo', 'Precisa de confirmação ou vai vagar em breve'),
      item('vermelho', 'Informada como ocupada'),
      item('cinza', 'Expirada, contestada ou sem informação')),
    h('p', {}, 'Pinos quadrados são vagas reservadas. Na rua, uma vaga livre vale por 15 minutos; confirmar renova o prazo.'),
    h('p', {}, 'O VAGGO mostra o que outros motoristas informaram. Ele não garante a vaga nem autoriza estacionar: a sinalização do local sempre prevalece.'),
    h('p', {}, h('strong', {}, 'Não use o celular dirigindo.'), ' Pare em local seguro ou peça ajuda ao passageiro.'),
    h('h3', {}, 'Sua reputação'),
    h('p', {}, `${Math.round(reputacao(rep.acertos, rep.erros) * 100)}%, com ${rep.acertos} acertos e ${rep.erros} erros. Ela sobe quando outros confirmam o que você publica.`),
    dados?.exigeEntrada && [
      h('h3', {}, 'Sua conta'),
      h('p', {}, conta ? `Ambiente de testes. Você entrou como ${conta.email ?? 'usuário anônimo'}.` : 'Ambiente de testes. Você não entrou.'),
      h('div', { class: 'botoes' }, h('button', { type: 'button', onclick: conta ? (e) => agir(e.currentTarget, sair) : abrirEntrada }, conta ? 'Sair' : 'Entrar')),
    ],
    h('h3', {}, 'Privacidade'),
    h('p', {}, 'Sua posição exata fica no aparelho; para carregar as vagas, enviamos só a área do mapa em exibição. O mapa e a busca usam servidores do OpenStreetMap.'),
    dados && (dados.demo
      ? h('p', {}, 'Nesta demonstração, tudo o que você publica fica só neste aparelho.')
      : h('p', {}, 'Os outros usuários veem o local, o horário e o texto que você publica, mas não quem publicou. O administrador do teste consegue ver a autoria.')),
    dados && (dados.demo || conta) && h('div', { class: 'botoes' }, h('button', {
      type: 'button', class: 'perigo',
      onclick: (e) => {
        if (!confirm(dados.demo
          ? 'Apagar o que você publicou e recomeçar a demonstração?'
          : 'Apagar sua conta, informes, votos, denúncias e reputação? Você não poderá entrar de novo. Não dá para desfazer.')) return;
        agir(e.currentTarget, async () => {
          await dados.apagarMeusDados();
          guardarCarro(null);
          $('painel').close();
          await atualizar();
          toast('Seus dados foram apagados.');
        });
      },
    }, 'Apagar meus dados')));
});

// ------------------------------------------------------------------ início

async function iniciar() {
  montarFiltros();
  $('nova-vaga').disabled = true;
  dados = await abrirDados(CONFIG);
  $('nova-vaga').disabled = false;

  mapa.on('moveend', () => {
    const c = mapa.getCenter();
    localStorage.setItem('vaggo-mapa-v2', JSON.stringify({ centro: [c.lat, c.lng], zoom: mapa.getZoom() }));
    atualizar();
  });
  // Consulta periódica em vez de Realtime: gasta menos do plano gratuito e
  // para quando o app está em segundo plano.
  setInterval(() => { if (!document.hidden) atualizar(); }, CONFIG.atualizarACadaMs);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) atualizar(); });
  addEventListener('online', atualizar);
  addEventListener('offline', atualizar);
  await atualizar();
  mostrarCarro();
  if (dados.exigeEntrada && !await dados.conta()) abrirEntrada();
}
iniciar().catch((e) => { console.error(e); aviso(e.message); });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
