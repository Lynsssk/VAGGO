// Gera js/contornos.js a partir de um GeoJSON do município e copia o mesmo
// contorno para a migração 0002. Uso: node scripts/atualizar-contorno.mjs arquivo.geojson "origem"
// Só use antes de aplicar a 0002 num banco; depois disso, crie uma nova migração.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [arquivo, origem] = process.argv.slice(2);
const g = JSON.parse(readFileSync(arquivo, 'utf8'));
const geo = g.features?.[0].geometry ?? g.geometry ?? g;
const aneis = geo.type === 'MultiPolygon' ? geo.coordinates.map((p) => p[0]) : [geo.coordinates[0]];
if (aneis.length !== 1) throw new Error(`Esperado 1 polígono, veio ${aneis.length}.`);
const pontos = aneis[0].slice(0, -1).map(([lng, lat]) => [+lat.toFixed(5), +lng.toFixed(5)]);

const caminho = (p) => fileURLToPath(new URL(p, import.meta.url));
const linhas = [];
for (let i = 0; i < pontos.length; i += 6) linhas.push('  ' + pontos.slice(i, i + 6).map((p) => `[${p.join(', ')}]`).join(', ') + ',');
writeFileSync(caminho('../js/contornos.js'),
  `// Limite municipal em [latitude, longitude]. Origem: ${origem}\n// Gerado por scripts/atualizar-contorno.mjs; a cópia do banco está na migração 0002.\nexport const RECIFE = [\n${linhas.join('\n')}\n];\n`);

const sql = caminho('../supabase/migrations/0002_testes_fechados.sql');
const texto = readFileSync(sql, 'utf8');
const novo = `(${pontos.map(([lat, lng]) => `(${lng},${lat})`).join(',')})`;
writeFileSync(sql, texto.replace(/polygon '[^']*'/, () => `polygon '${novo}'`));
console.log(`${pontos.length} vértices gravados.`);
