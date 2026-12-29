// Configuração pública do app. Tudo aqui vai para o navegador: nunca coloque
// a chave "service_role"/"secret" do Supabase neste arquivo.
export const CONFIG = {
  // Vazio = modo demonstração (dados fictícios, só neste aparelho).
  supabaseUrl: '',
  supabaseKey: '', // chave "anon" ou "publishable"

  // Trocar de provedor também exige liberar o domínio na CSP do index.html.
  tiles: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  nominatimUrl: 'https://nominatim.openstreetmap.org/search',

  centroInicial: [-23.5614, -46.6559], // Av. Paulista
  zoomInicial: 16,
  zoomMinimoVagas: 14,
  atualizarACadaMs: 30_000,
};
