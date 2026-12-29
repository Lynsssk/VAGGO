// Regras de Zona Azul por cidade. Para incluir uma cidade, acrescente um item
// em CIDADES com a fonte e a data da consulta. O que não tiver confirmação
// oficial vai em "pendencias": o app mostra como pendente e não afirma nada.
import { RECIFE } from './contornos.js';

export const CIDADES = [
  {
    nome: 'Recife (PE)',
    fuso: 'America/Recife',
    contorno: RECIFE,
    piloto: true,
    // dia da semana (0 = domingo) -> [hora inicial, hora final)
    horarios: { 1: [8, 18], 2: [8, 18], 3: [8, 18], 4: [8, 18], 5: [8, 18], 6: [8, 12] },
    // Sem regra oficial encontrada para feriados, nacionais ou locais.
    feriadosLivres: false,
    feriadosLocais: ['03-06', '06-24', '07-16', '12-08'],
    regras: [
      'Na maioria das vagas: segunda a sexta das 8h às 18h e sábado das 8h às 12h.',
      'Permanência de até 2 ou 5 horas, conforme a placa, por R$ 3,00.',
      'Ative pelo aplicativo da Zona Azul ou em um ponto de venda autorizado. No ponto de venda, informe a placa e pague com cartão ou dinheiro.',
    ],
    pendencias: [
      'se a fiscalização está suspensa ou já foi retomada',
      'benefícios para pessoas idosas e com deficiência',
      'cobrança em feriados',
    ],
    contato: 'Confirme com a CTTU: 0800 081 1078.',
    fonte: 'https://conecta.recife.pe.gov.br/servico/1242',
    fonteNome: 'Prefeitura do Recife',
    consultadoEm: '29/12/2026',
  },
  {
    nome: 'São Paulo (SP)',
    fuso: 'America/Sao_Paulo',
    // Caixa aproximada: pega partes de municípios vizinhos, daí o aviso na tela.
    limites: { sul: -24.01, norte: -23.35, oeste: -46.83, leste: -46.36 },
    horarios: { 1: [7, 19], 2: [7, 19], 3: [7, 19], 4: [7, 19], 5: [7, 19], 6: [7, 13] },
    feriadosLivres: true,
    feriadosLocais: [],
    regras: [
      'Em geral, segunda a sexta das 7h às 19h e sábado das 7h às 13h.',
      '1 CAD custava R$ 6,95 no reajuste de 20/01/2026. Confira o valor atual no app oficial.',
    ],
    pendencias: [],
    fonte: 'https://diariodotransporte.com.br/2026/01/14/zona-azul-na-cidade-de-sao-paulo-fica-mais-cara-a-partir-de-20-de-janeiro-de-2026/',
    fonteNome: 'Diário do Transporte',
    consultadoEm: '29/12/2026',
  },
];

/** Ponto dentro de um polígono de [lat, lng] (par/ímpar de cruzamentos). */
export function dentroDoContorno(lat, lng, contorno) {
  let dentro = false;
  for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i++) {
    const [y1, x1] = contorno[i], [y2, x2] = contorno[j];
    if ((y1 > lat) !== (y2 > lat) && lng < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) dentro = !dentro;
  }
  return dentro;
}

export const cidadeEm = (lat, lng) => CIDADES.find(({ contorno, limites: l }) => (contorno
  ? dentroDoContorno(lat, lng, contorno)
  : lat >= l.sul && lat <= l.norte && lng >= l.oeste && lng <= l.leste)) ?? null;

/** Domingo de Páscoa (algoritmo gregoriano anônimo), em UTC. */
export function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(ano, mes - 1, dia));
}

const FIXOS = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];

export function feriado(ano, mes, dia, locais = []) {
  const p = (n) => String(n).padStart(2, '0');
  const data = `${p(mes)}-${p(dia)}`;
  if (FIXOS.includes(data) || locais.includes(data)) return true;
  return Date.UTC(ano, mes - 1, dia) === pascoa(ano).getTime() - 2 * 86_400_000; // Sexta-feira Santa
}

function partesLocais(data, fuso) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: fuso, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23',
  }).formatToParts(data).map((x) => [x.type, x.value]));
  const ano = +p.year, mes = +p.month, dia = +p.day;
  return { ano, mes, dia, hora: +p.hour, semana: new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay() };
}

/**
 * Situação pelo horário geral da cidade.
 * @returns {'dentro'|'fora'|'conferir'} 'conferir' = feriado sem regra confirmada.
 */
export function horarioGeral(cidade, data = new Date()) {
  const { ano, mes, dia, hora, semana } = partesLocais(data, cidade.fuso);
  const h = cidade.horarios[semana];
  if (!h || hora < h[0] || hora >= h[1]) return 'fora';
  if (feriado(ano, mes, dia, cidade.feriadosLocais)) return cidade.feriadosLivres ? 'fora' : 'conferir';
  return 'dentro';
}
