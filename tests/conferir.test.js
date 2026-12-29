import test from 'node:test';
import assert from 'node:assert/strict';
import { conferir } from '../scripts/conferir-conexao.mjs';

const config = { supabaseUrl: 'https://projeto-teste.supabase.co/', supabaseKey: 'sb_publishable_teste' };
const servidor = ({ auth, erro = { code: '42501' }, status = 401 }) => async (url) => (url.includes('/auth/')
  ? new Response(JSON.stringify(auth)) : new Response(JSON.stringify(erro), { status }));
const fechado = { disable_signup: true, external: { anonymous_users: false, email: true } };
const falhas = async (s) => (await conferir(config, s)).filter((i) => !i.certo).length;

test('projeto fechado passa em tudo', async () => assert.equal(await falhas(servidor({ auth: fechado })), 0));
test('cadastro aberto e entrada anônima são apontados', async () => {
  assert.equal(await falhas(servidor({ auth: { disable_signup: false, external: { anonymous_users: true, email: true } } })), 2);
});
test('dados legíveis, migração ausente, resposta estranha ou sem rede nunca contam como fechado', async () => {
  assert.equal(await falhas(servidor({ auth: fechado, erro: [], status: 200 })), 5);
  assert.equal(await falhas(servidor({ auth: fechado, erro: { code: 'PGRST202' }, status: 404 })), 5);
  assert.equal(await falhas(servidor({ auth: {} })), 3);
  assert.equal(await falhas(async () => { throw new Error('rede'); }), 8);
});
