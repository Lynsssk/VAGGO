import test from 'node:test';
import assert from 'node:assert/strict';
import { modoDaConexao } from '../js/conexao.js';
import { CONFIG } from '../js/config.js';

const url = 'https://projeto-teste.supabase.co';
const jwt = (role) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.x`;
const modo = (c) => modoDaConexao({ acesso: 'convite', ...c });

test('o repositório vem sem conexão: abre a demonstração', () => assert.equal(modoDaConexao(CONFIG), 'demo'));
test('configuração completa usa o banco real', () => {
  assert.equal(modo({ supabaseUrl: url, supabaseKey: 'sb_publishable_teste' }), 'real');
  assert.equal(modo({ supabaseUrl: url, supabaseKey: jwt('anon') }), 'real');
});
test('configuração incompleta ou inválida é erro, nunca demonstração', () => {
  for (const c of [{ supabaseUrl: url }, { supabaseKey: 'sb_publishable_teste' }]) assert.throws(() => modo(c), /incompleta/);
  assert.throws(() => modo({ supabaseUrl: 'http://x.supabase.co', supabaseKey: 'sb_publishable_t' }), /URL/);
  assert.throws(() => modo({ supabaseUrl: 'https://supabase.co.golpe.com', supabaseKey: 'sb_publishable_t' }), /URL/);
  assert.throws(() => modo({ supabaseUrl: url, supabaseKey: 'qualquer' }), /Chave/);
});
test('chave privada é recusada', () => {
  assert.throws(() => modo({ supabaseUrl: url, supabaseKey: 'sb_secret_teste' }), /privada/);
  assert.throws(() => modo({ supabaseUrl: url, supabaseKey: jwt('service_role') }), /privada/);
  assert.throws(() => modo({ supabaseKey: 'sb_secret_teste' }), /privada/);
});
