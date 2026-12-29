// Procura chaves privadas nos arquivos que iriam para o Git e, com --historico,
// em todos os commits. Mostra só o local, nunca o valor encontrado.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const RAIZ = join(fileURLToPath(import.meta.url), '..', '..');
const git = (...args) => execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });

const PADROES = [
  ['chave secreta do Supabase', /sb_secret_[A-Za-z0-9_-]{8,}/],
  ['token de acesso do Supabase', /sbp_[a-f0-9]{20,}/],
  ['senha de banco em URL', /postgres(?:ql)?:\/\/[^\s:/]+:[^\s@[\]<>]+@/],
  ['chave privada', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['token do GitHub', /gh[pousr]_[A-Za-z0-9]{30,}/],
  ['projeto real do Supabase', /https:\/\/[a-z]{20}\.supabase\.co/],
  ['chave publicável (deve ficar em config.local.js)', /sb_publishable_[A-Za-z0-9_-]{8,}/],
];

function papelDoJwt(jwt) {
  try { return JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString()).role; } catch { return undefined; }
}

export function procurar(texto) {
  const achados = PADROES.filter(([, re]) => re.test(texto)).map(([nome]) => nome);
  for (const [jwt] of texto.matchAll(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g)) {
    if (papelDoJwt(jwt)) achados.push(`chave JWT com papel ${papelDoJwt(jwt)}`);
  }
  return achados;
}

export function verificarArquivos() {
  return git('ls-files', '-co', '--exclude-standard', '-z').split('\0').filter(Boolean).flatMap((arquivo) => {
    let texto;
    try { texto = readFileSync(join(RAIZ, arquivo), 'latin1'); } catch { return []; } // removido do disco
    return procurar(texto).map((a) => `${arquivo}: ${a}`);
  });
}

export function verificarHistorico() {
  return git('rev-list', '--all').split('\n').filter(Boolean)
    .flatMap((c) => procurar(git('show', '--format=%B', '--text', c)).map((a) => `commit ${c.slice(0, 7)}: ${a}`));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const achados = [...verificarArquivos(), ...(process.argv.includes('--historico') ? verificarHistorico() : [])];
  console.log(achados.length ? achados.join('\n') : 'Nenhuma chave encontrada.');
  process.exitCode = achados.length ? 1 : 0;
}
