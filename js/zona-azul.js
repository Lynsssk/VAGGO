// Regras de Zona Azul por cidade. Para incluir uma cidade, acrescente um item
// em CIDADES com a fonte e a data em que a regra foi conferida.

export const CIDADES = [
  {
    nome: 'São Paulo (SP)',
    fuso: 'America/Sao_Paulo',
    // Caixa aproximada: pega partes de municípios vizinhos, daí o aviso na tela.
    limites: { sul: -24.01, norte: -23.35, oeste: -46.83, leste: -46.36 },
    // dia da semana (0 = domingo) -> [hora inicial, hora final)
    horarios: { 1: [7, 19], 2: [7, 19], 3: [7, 19], 4: [7, 19], 5: [7, 19], 6: [7, 13] },
    resumo: 'Em geral, segunda a sexta das 7h às 19h e sábado das 7h às 13h.',
    preco: '1 CAD custava R$ 6,95 no reajuste de 20/01/2026. Confira o valor atual no app oficial.',
    fonte: 'https://diariodotransporte.com.br/2026/01/14/zona-azul-na-cidade-de-sao-paulo-fica-mais-cara-a-partir-de-20-de-janeiro-de-2026/',
    conferidoEm: '29/12/2026',
  },
];

export const cidadeEm = (lat, lng) => CIDADES.find(({ limites: l }) =>
  lat >= l.sul && lat <= l.norte && lng >= l.oeste && lng <= l.leste) ?? null;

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

/** Só feriados nacionais; estaduais e municipais variam. */
export function feriadoNacional(ano, mes, dia) {
  const p = (n) => String(n).padStart(2, '0');
  if (FIXOS.includes(`${p(mes)}-${p(dia)}`)) return true;
  return Date.UTC(ano, mes - 1, dia) === pascoa(ano).getTime() - 2 * 86_400_000; // Sexta-feira Santa
}

function partesLocais(data, fuso) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: fuso, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23',
  }).formatToParts(data).map((x) => [x.type, x.value]));
  const ano = +p.year, mes = +p.month, dia = +p.day;
  return { ano, mes, dia, hora: +p.hour, semana: new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay() };
}

/** O horário geral da cidade está valendo neste momento? */
export function cobrancaAtiva(cidade, data = new Date()) {
  const { ano, mes, dia, hora, semana } = partesLocais(data, cidade.fuso);
  if (feriadoNacional(ano, mes, dia)) return false;
  const h = cidade.horarios[semana];
  return !!h && hora >= h[0] && hora < h[1];
}
