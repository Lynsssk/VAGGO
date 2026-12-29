import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RECIFE } from '../js/contornos.js';
import { cidadeEm } from '../js/zona-azul.js';

test('o contorno do app e o do banco são iguais', () => {
  const sql = readFileSync(new URL('../supabase/migrations/0002_testes_fechados.sql', import.meta.url), 'utf8');
  const pontos = [...sql.match(/polygon '\((.*)\)'/)[1].matchAll(/\(([-\d.]+),([-\d.]+)\)/g)].map((m) => [+m[2], +m[1]]);
  assert.deepEqual(pontos, RECIFE);
});
test('pontos conhecidos', () => {
  const nome = (lat, lng) => cidadeEm(lat, lng)?.nome ?? null;
  for (const p of [[-8.0631, -34.8711], [-8.1326, -34.9010], [-8.0520, -34.9510], [-8.0260, -34.9180], [-8.1265, -34.9230]]) assert.equal(nome(...p), 'Recife (PE)');
  for (const p of [[-8.0170, -34.8500], [-8.1750, -34.9170], [-8.0230, -34.9790], [-22.9, -43.2]]) assert.equal(nome(...p), null);
  assert.equal(nome(-23.56, -46.65), 'São Paulo (SP)');
});
test('a cerca de 100 m das divisas', () => {
  for (const p of [[-8.02112, -34.8747], [-8.00135, -34.90217], [-8.0794, -34.97117], [-8.13389, -34.9553], [-7.96145, -34.99066], [-8.01424, -34.9623]]) assert.equal(cidadeEm(...p)?.nome, 'Recife (PE)');
  for (const p of [[-8.02169, -34.8728], [-7.99995, -34.90081], [-8.07986, -34.97311], [-8.13249, -34.95666], [-7.96333, -34.99084], [-8.01459, -34.96425]]) assert.equal(cidadeEm(...p), null);
});
