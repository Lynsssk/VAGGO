// Dados fictícios guardados só neste aparelho, para experimentar o app sem servidor.
import { prazoMinutos } from './confianca.js';

const CHAVE = 'vaggo-demo-v2';
const MIN = 60_000;
const id = () => crypto.randomUUID();
const iso = (t) => new Date(t).toISOString();

function novoInforme(vaga, situacao, { minutos = 0, idade = 0, rep = 0.5, meu = false, confirma = 0, contesta = 0 } = {}) {
  const criado = Date.now() - idade * MIN;
  const livre = criado + minutos * MIN;
  return {
    id: id(), situacao, criado_em: iso(criado), renovado_em: iso(criado), disponivel_em: iso(livre),
    expira_em: iso(livre + prazoMinutos(vaga.tipo, situacao) * MIN), autor_rep: rep,
    confirmacoes: confirma, contestacoes: contesta, peso_confirma: confirma, peso_contesta: contesta,
    meu, meu_voto: null,
  };
}

function semear([lat, lng]) {
  const v = (dy, dx, tipo, referencia, informe, extra = {}) => {
    const vaga = {
      id: id(), tipo, lat: lat + dy, lng: lng + dx, reserva: 'nenhuma', perto: 'nenhum',
      referencia, placa: '', alertas: 0, info: null, ...extra,
    };
    if (informe) vaga.info = novoInforme(vaga, ...informe);
    return vaga;
  };
  return [
    v(0.0008, 0.0006, 'rua', 'Exemplo: em frente à padaria', ['livre', { idade: 2, rep: 0.8, confirma: 1 }], { perto: 'comercio' }),
    v(-0.0007, 0.0014, 'zona_azul', 'Exemplo: lado par da rua', ['livre', { idade: 3, rep: 0.7, confirma: 2 }], { placa: 'Seg a sex, 8h às 18h. Máximo 2 h.' }),
    v(0.0014, -0.0012, 'zona_azul', 'Exemplo: perto da esquina', ['livre', { idade: 9 }]),
    v(-0.0015, -0.0008, 'rua', 'Exemplo: ao lado do hospital', ['ocupada', { idade: 12, rep: 0.7 }], { perto: 'hospital' }),
    v(0.0004, -0.0021, 'particular', 'Exemplo: estacionamento 24 h', ['livre', { idade: 15, rep: 0.8, confirma: 3 }], { placa: 'Preço na entrada.' }),
    v(-0.0021, 0.0004, 'estabelecimento', 'Exemplo: pátio da faculdade', ['livre', { idade: 40 }], { perto: 'faculdade' }),
    v(0.0019, 0.0013, 'zona_azul', 'Exemplo: vaga para pessoa com deficiência', ['livre', { idade: 1, rep: 0.8, confirma: 1 }], { reserva: 'pcd', perto: 'hospital' }),
    v(-0.0003, -0.0010, 'rua', 'Exemplo: motorista de saída', ['saindo', { minutos: 5 }], { perto: 'comercio' }),
    v(0.0021, -0.0002, 'rua', 'Exemplo: informação antiga', ['livre', { idade: 50 }]),
  ];
}

export function criarDadosDemo(centro) {
  // A v1 era ambientada em São Paulo, e o carro salvo apontava para ela.
  for (const antiga of ['vaggo-demo-v1', 'vaggo-carro', 'vaggo-mapa']) localStorage.removeItem(antiga);
  let estado;
  try { estado = JSON.parse(localStorage.getItem(CHAVE)); } catch { /* recria abaixo */ }
  if (!estado?.vagas) estado = { vagas: semear(centro), centro };
  const salvar = () => localStorage.setItem(CHAVE, JSON.stringify(estado));
  salvar();

  const achar = (vagaId) => {
    const v = estado.vagas.find((x) => x.id === vagaId);
    if (!v) throw new Error('Vaga não encontrada.');
    return v;
  };
  const dentro = (v, l) => v.lat >= l.sul && v.lat <= l.norte && v.lng >= l.oeste && v.lng <= l.leste;

  const dados = {
    demo: true,
    exigeEntrada: false,
    conta: async () => ({ email: null }),
    vagas: async (l) => ({
      agora: iso(Date.now()),
      vagas: structuredClone(estado.vagas.filter((v) => dentro(v, l))).map((v) => (
        v.textoOculto ? { ...v, referencia: '', placa: '' } : v)),
    }),
    async regioes(l) {
      const passo = 0.0025, [la, ln] = estado.centro, saida = [];
      const y0 = Math.floor(la / passo), x0 = Math.floor(ln / passo);
      const chances = [0.2, 0.35, 0.7, 0.45, 0.15, 0.6, 0.8, 0.5, 0.3];
      chances.forEach((chance, n) => saida.push({
        lat: (y0 - 1 + Math.floor(n / 3)) * passo, lng: (x0 - 1 + (n % 3)) * passo, chance, total: 8 + n * 3,
      }));
      return saida.filter((r) => dentro(r, { ...l, sul: l.sul - passo, oeste: l.oeste - passo }));
    },
    async informar(vagaId, situacao, minutos = 0) {
      const v = achar(vagaId);
      v.info = novoInforme(v, situacao, { minutos, meu: true });
      salvar();
      return v.info.id;
    },
    async criar({ situacao, minutos, ...dadosVaga }) {
      const v = { id: id(), alertas: 0, info: null, ...dadosVaga };
      estado.vagas.push(v);
      await dados.informar(v.id, situacao, minutos);
      return v.id;
    },
    async votar(informeId, confirma) {
      const v = estado.vagas.find((x) => x.info?.id === informeId);
      const i = v?.info;
      if (!i || Date.parse(i.expira_em) <= Date.now()) throw new Error('Esta informação já expirou.');
      if (i.meu_voto === confirma) return;
      const somar = (c, d) => {
        i[c ? 'confirmacoes' : 'contestacoes'] += d;
        i[c ? 'peso_confirma' : 'peso_contesta'] += d;
      };
      if (i.meu_voto !== null) somar(i.meu_voto, -1);
      somar(confirma, 1);
      i.meu_voto = confirma;
      if (confirma && Date.parse(i.disponivel_em) <= Date.now()) {
        const prazo = prazoMinutos(v.tipo, i.situacao) * MIN;
        i.renovado_em = iso(Date.now());
        i.expira_em = iso(Math.max(Date.parse(i.expira_em),
          Math.min(Date.now() + prazo, Date.parse(i.disponivel_em) + 4 * prazo)));
      }
      salvar();
    },
    async denunciar(vagaId, motivo) {
      const v = achar(vagaId);
      if (motivo === 'dados_pessoais') { v.textoOculto = true; salvar(); return; }
      if (!v.denunciei) { v.denunciei = true; v.alertas += 1; salvar(); }
    },
    reputacao: async () => ({ acertos: 0, erros: 0 }),
    async apagarMeusDados() {
      estado = { vagas: semear(centro), centro };
      salvar();
    },
  };
  return dados;
}
