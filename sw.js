// Guarda só os arquivos do próprio app. Mapas (a política do OSM proíbe uso
// offline) e vagas (perdem a validade em minutos) nunca são guardados aqui.
const CACHE = 'vaggo-v2';
const ARQUIVOS = [
  './', 'css/app.css', 'manifest.webmanifest', 'icons/icone.svg',
  'js/app.js', 'js/config.js', 'js/conexao.js', 'js/confianca.js', 'js/zona-azul.js', 'js/contornos.js', 'js/dados-demo.js', 'js/dados-supabase.js',
  'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css', 'vendor/supabase/supabase.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('vaggo-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Rede primeiro, para nunca misturar versões; o cache entra quando não há conexão.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copia))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true }))
    ?? (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
