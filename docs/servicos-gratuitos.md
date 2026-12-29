# Serviços gratuitos: limites e condições

Consulta feita em 29/12/2026 por busca na web, sem abrir as páginas oficiais na íntegra. **Releia os termos nos links antes do lançamento.**

## Decisão

| Necessidade | Agora | Quando crescer |
| --- | --- | --- |
| Mapa | Tiles do OpenStreetMap | OpenFreeMap ou tiles próprios |
| Busca de endereço | Nominatim público | Nominatim próprio ou provedor contratado |
| Banco e usuários | Supabase Free | Supabase Pro |
| Hospedagem | Cloudflare Pages | O mesmo |
| Rotas | Links para Google Maps, Waze e OSM | O mesmo |

## Mapa

O Leaflet é livre. **Os dados do OSM são livres, mas o servidor de imagens não é um serviço ilimitado.** A [política de tiles](https://operations.osmfoundation.org/policies/tiles/):

- exige atribuição visível e o cabeçalho Referer;
- proíbe download em massa e uso offline;
- permite bloqueio sem aviso, e não há garantia de disponibilidade.

Por isso o app não guarda o mapa para uso offline. Serve para protótipo e piloto, não como base de uma empresa.

O [OpenFreeMap](https://openfreemap.org/) informa não ter limite de visualizações nem exigir chave, mas também [não dá garantias](https://openfreemap.org/tos/). Ele usa tiles vetoriais, então a troca exige integrar o MapLibre ao Leaflet.

## Busca de endereço

A [política do Nominatim](https://operations.osmfoundation.org/policies/nominatim/) limita a **1 requisição por segundo somando todos os usuários do app** e proíbe autocompletar. O app só busca ao enviar, guarda resultados e espaça as buscas em cada aparelho. Isso não garante o limite global: com muitos usuários simultâneos, será preciso trocar o serviço.

## Banco de dados

| | [Supabase Free](https://supabase.com/pricing) | [Neon Free](https://neon.com/pricing) |
| --- | --- | --- |
| Armazenamento | 500 MB por projeto | 1 GB por projeto |
| Tráfego | 5 GB + 5 GB em cache por mês | 5 GB por mês |
| Inatividade | Pausa após 1 semana sem uso | Suspende após 5 min e volta sob demanda |
| Computação | Inclusa | 100 CU-horas por mês |
| Usuários | 50 mil ativos por mês | Avaliar à parte |

**Escolha: Supabase.** Ele junta login anônimo e API que o navegador chama direto, sem servidor nosso.

O tráfego deve ser o primeiro limite. Supondo 10 KB por consulta e uma a cada 30 s, 5 GB dão cerca de 4 mil horas de uso por mês. É uma estimativa a medir no piloto. O app não usa Realtime, que no plano gratuito aceita 200 conexões simultâneas.

## Hospedagem

| Serviço | Uso comercial no plano gratuito |
| --- | --- |
| [Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/) | Não encontramos proibição; relatos da [comunidade](https://community.cloudflare.com/t/is-cloudflare-pages-workers-free-plan-free-for-commercial-use/291741) dizem que é aceito. Confirmar no contrato. 500 builds por mês, tráfego sem limite declarado |
| [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) | Proibido como hospedagem de negócio online ou SaaS |
| [Vercel Hobby](https://vercel.com/legal/terms) | Só uso pessoal ou não comercial |

**Escolha: Cloudflare Pages**, porque o projeto pretende virar empresa.

## Custos que podem aparecer

Domínio próprio, publicação nas lojas de aplicativos (o PWA dispensa), mapa e busca contratados e o plano pago do banco.
