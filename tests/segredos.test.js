import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { procurar, verificarArquivos } from '../scripts/verificar-segredos.mjs';

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('nenhuma chave nos arquivos do projeto', () => assert.deepEqual(verificarArquivos(), []));
test('o verificador reconhece chaves', () => {
  // Montadas em partes para este arquivo não ser apontado.
  assert.equal(procurar('sb_' + 'secret_abcdefghijkl').length, 1);
  assert.equal(procurar('postgresql' + '://postgres:senha123@db.exemplo.co:5432/x').length, 1);
  const corpo = Buffer.from('{"role":"service_role"}').toString('base64url');
  assert.equal(procurar(`eyJhbGciOiJIUzI1NiJ9.${corpo}.abc`).length, 1);
  assert.deepEqual(procurar('texto comum'), []);
});
test('js/config.local.js é ignorado pelo Git', () => {
  assert.match(execFileSync('git', ['check-ignore', 'js/config.local.js'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }), /config\.local/);
});
test('o app não usa funções administrativas', () => {
  for (const p of ['js/app.js', 'js/conexao.js', 'js/dados-supabase.js']) assert.doesNotMatch(ler(p), /auth\.admin|signUp\(/);
});
