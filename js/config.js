// Configuração pública e versionada. A conexão com o Supabase NÃO fica aqui:
// copie js/config.local.exemplo.js para js/config.local.js, que o Git ignora.
export const CONFIG = {
  // Vazio = modo demonstração (dados fictícios, só neste aparelho).
  supabaseUrl: '',
  supabaseKey: '',
  // 'convite': e-mail e senha, contas criadas pelo administrador.
  // 'anonimo': conta automática. O banco recusa contas anônimas nesta fase.
  acesso: 'convite',

  // Trocar de provedor também exige liberar o domínio na CSP do index.html.
  tiles: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  nominatimUrl: 'https://nominatim.openstreetmap.org/search',

  centroInicial: [-8.0595, -34.8885], // Recife, Boa Vista
  zoomInicial: 16,
  zoomMinimoVagas: 14,
  atualizarACadaMs: 30_000,
};
