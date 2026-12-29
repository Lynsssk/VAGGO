import test from 'node:test';
import assert from 'node:assert/strict';
import { CIDADES, horarioGeral, pascoa } from '../js/zona-azul.js';

const [recife, sp] = CIDADES;
const em = (cidade, local) => horarioGeral(cidade, new Date(`${local}-03:00`));

test('Recife é a cidade padrão e São Paulo, a segunda', () => {
  assert.deepEqual(CIDADES.map((c) => c.nome), ['Recife (PE)', 'São Paulo (SP)']);
});
test('horário geral do Recife', () => {
  assert.equal(em(recife, '2026-12-29T07:59:00'), 'fora'); // terça
  assert.equal(em(recife, '2026-12-29T08:00:00'), 'dentro');
  assert.equal(em(recife, '2026-12-29T17:59:00'), 'dentro');
  assert.equal(em(recife, '2026-12-29T18:00:00'), 'fora');
  assert.equal(em(recife, '2027-01-02T11:59:00'), 'dentro'); // sábado
  assert.equal(em(recife, '2027-01-02T12:00:00'), 'fora');
  assert.equal(em(recife, '2027-01-03T10:00:00'), 'fora'); // domingo
});
test('feriado no Recife manda conferir a placa, sem afirmar nada', () => {
  assert.equal(em(recife, '2026-12-25T10:00:00'), 'conferir');
  assert.equal(em(recife, '2027-06-24T10:00:00'), 'conferir'); // São João
  assert.equal(em(recife, '2027-07-16T10:00:00'), 'conferir'); // N. Sra. do Carmo
});
test('Recife: informa os dois meios de ativação e mantém as pendências', () => {
  const regras = recife.regras.join(' ');
  assert.match(regras, /aplicativo/); assert.match(regras, /ponto de venda autorizado/);
  assert.equal(recife.pendencias.length, 3);
  assert.doesNotMatch(regras, /suspens|idos|defici|gratuit/i);
});
test('horário geral de São Paulo', () => {
  assert.equal(em(sp, '2026-12-29T06:59:00'), 'fora');
  assert.equal(em(sp, '2026-12-29T07:00:00'), 'dentro');
  assert.equal(em(sp, '2026-12-29T18:59:00'), 'dentro');
  assert.equal(em(sp, '2026-12-29T19:00:00'), 'fora');
  assert.equal(em(sp, '2027-01-02T12:59:00'), 'dentro');
  assert.equal(em(sp, '2027-01-02T13:00:00'), 'fora');
  assert.equal(em(sp, '2026-12-25T10:00:00'), 'fora');
  assert.equal(em(sp, '2026-04-03T10:00:00'), 'fora'); // Sexta-feira Santa
});
test('Páscoa', () => {
  assert.equal(pascoa(2026).toISOString().slice(0, 10), '2026-04-05');
  assert.equal(pascoa(2027).toISOString().slice(0, 10), '2027-03-28');
});
