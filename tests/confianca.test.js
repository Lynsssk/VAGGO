import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliar, credibilidade, reputacao, tempoRelativo } from '../js/confianca.js';

const T = Date.parse('2026-12-29T12:00:00Z');
const em = (min) => new Date(T + min * 60_000).toISOString();
const vaga = (info = {}, resto = {}) => ({
  alertas: 0, ...resto,
  info: {
    situacao: 'livre', criado_em: em(0), renovado_em: em(0), disponivel_em: em(0), expira_em: em(15),
    autor_rep: 0.5, peso_confirma: 0, peso_contesta: 0, ...info,
  },
});
const cor = (v, min = 1) => avaliar(v, T + min * 60_000).cor;

test('usuário novo começa amarelo e fica verde com uma confirmação', () => {
  assert.equal(cor(vaga()), 'amarelo');
  assert.equal(cor(vaga({ peso_confirma: 1 })), 'verde');
});
test('autor com bom histórico fica verde sozinho', () => {
  assert.equal(cor(vaga({ autor_rep: reputacao(8, 0) })), 'verde');
  assert.equal(cor(vaga({ autor_rep: reputacao(1, 0) })), 'amarelo');
});
test('envelhece de verde para amarelo e expira em cinza', () => {
  const v = vaga({ peso_confirma: 1 });
  assert.deepEqual([1, 10, 14, 15, 99].map((m) => cor(v, m)), ['verde', 'amarelo', 'amarelo', 'cinza', 'cinza']);
});
test('ocupada é vermelha; contestada perde a cor', () => {
  assert.equal(cor(vaga({ situacao: 'ocupada' })), 'vermelho');
  assert.equal(cor(vaga({ situacao: 'ocupada', peso_contesta: 1 })), 'amarelo');
  assert.equal(cor(vaga({ peso_contesta: 1.5 })), 'cinza');
});
test('quem está de saída aparece em amarelo até a hora prevista', () => {
  const v = vaga({ situacao: 'saindo', peso_confirma: 1, disponivel_em: em(5), expira_em: em(15) });
  assert.equal(avaliar(v, T + 60_000).rotulo, 'Deve vagar em 4 min');
  assert.equal(cor(v, 6), 'verde');
});
test('denúncias do local impedem o verde e depois ocultam', () => {
  assert.equal(cor(vaga({ peso_confirma: 3 }, { alertas: 1 })), 'amarelo');
  assert.equal(cor(vaga({ peso_confirma: 3 }, { alertas: 3 })), 'cinza');
});
test('sem informação é cinza', () => assert.equal(avaliar({ alertas: 0, info: null }).cor, 'cinza'));
test('credibilidade é finita nos extremos', () => {
  for (const r of [0, 1]) assert.ok(Number.isFinite(credibilidade({ autor_rep: r, peso_confirma: 0, peso_contesta: 0 })));
});
test('tempo relativo', () => {
  assert.equal(tempoRelativo(em(0), T + 30_000), 'agora mesmo');
  assert.equal(tempoRelativo(em(0), T + 5 * 60_000), 'há 5 min');
  assert.equal(tempoRelativo(em(0), T + 26 * 3_600_000), 'há 1 dia');
});
