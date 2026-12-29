import test from 'node:test';
import assert from 'node:assert/strict';
import { CIDADES, cidadeEm, cobrancaAtiva, pascoa } from '../js/zona-azul.js';

const sp = CIDADES[0];
const ativa = (local) => cobrancaAtiva(sp, new Date(`${local}-03:00`));

test('horário geral de São Paulo', () => {
  assert.equal(ativa('2026-12-29T06:59:00'), false); // terça
  assert.equal(ativa('2026-12-29T07:00:00'), true);
  assert.equal(ativa('2026-12-29T18:59:00'), true);
  assert.equal(ativa('2026-12-29T19:00:00'), false);
  assert.equal(ativa('2027-01-02T12:59:00'), true); // sábado
  assert.equal(ativa('2027-01-02T13:00:00'), false);
  assert.equal(ativa('2027-01-03T10:00:00'), false); // domingo
});
test('feriados nacionais não têm cobrança', () => {
  assert.equal(ativa('2026-12-25T10:00:00'), false);
  assert.equal(ativa('2026-04-03T10:00:00'), false); // Sexta-feira Santa
});
test('Páscoa', () => {
  assert.equal(pascoa(2026).toISOString().slice(0, 10), '2026-04-05');
  assert.equal(pascoa(2027).toISOString().slice(0, 10), '2027-03-28');
});
test('cidade pela posição', () => {
  assert.equal(cidadeEm(-23.56, -46.65), sp);
  assert.equal(cidadeEm(-22.9, -43.2), null);
});
