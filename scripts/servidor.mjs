// Servidor estático só para desenvolvimento, sem dependências.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = normalize(join(fileURLToPath(import.meta.url), '..', '..'));
const PORTA = Number(process.env.PORT) || 8080;
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};

createServer(async (req, res) => {
  try {
    const caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const arquivo = normalize(join(RAIZ, caminho === '/' ? 'index.html' : caminho));
    if (!arquivo.startsWith(RAIZ.endsWith(sep) ? RAIZ : RAIZ + sep)) throw new Error('fora da raiz');
    const corpo = await readFile(arquivo);
    res.writeHead(200, { 'content-type': TIPOS[extname(arquivo)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(corpo);
  } catch {
    res.writeHead(404).end('Não encontrado');
  }
}).listen(PORTA, '127.0.0.1', () => console.log(`VAGGO em http://localhost:${PORTA}`));
