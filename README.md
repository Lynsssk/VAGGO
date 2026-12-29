# VAGGO

Mapa colaborativo de vagas de estacionamento: rua, Zona Azul, estacionamentos particulares e pátios de estabelecimentos. É um PWA em HTML, CSS e JavaScript puros, sem etapa de build.

## Rodar

Requer Node 20 ou mais novo, só para o servidor local e os testes.

```bash
npm start
```

Abra http://localhost:8080. Sem configuração, o app abre em **modo demonstração**, com vagas fictícias guardadas no próprio navegador.

## Ligar o banco de dados

1. Crie um projeto gratuito no [Supabase](https://supabase.com), de preferência na região de São Paulo.
2. No SQL Editor, execute `supabase/migrations/0001_inicial.sql`.
3. Em Authentication, ative **Anonymous sign-ins**.
4. Copie a URL e a chave **anon/publishable** para `js/config.js`. Essa chave é pública. A `service_role` nunca pode ir para o app.

## Publicar

Conecte o repositório ao Cloudflare Pages, sem comando de build e com a raiz como diretório de saída. HTTPS é obrigatório para localização e instalação. Veja [a comparação dos serviços](docs/servicos-gratuitos.md).

## Testar

```bash
npm test
```

```bash
npm run test:db
```

O segundo sobe um PostgreSQL temporário e precisa dos binários do Postgres instalados.

## Como a confiabilidade funciona

O cálculo fica em `js/confianca.js`:

- **Validade:** vaga livre na rua ou Zona Azul, 15 min; em pátio, 60 min; "estou saindo", 10 min após a saída; ocupada, 60 min.
- **Reputação do autor:** `(acertos + 2) / (acertos + erros + 4)`. Todos começam em 50%.
- **Votos:** confirmações e contestações pesam conforme a reputação de quem vota. Confirmar renova a validade, até 4 prazos após a publicação.
- **Confiança:** credibilidade × frescor. A partir de 60%, a vaga livre fica verde.
- **Contestação:** com 2 contestações a mais que confirmações, o informe deixa de valer.
- **Denúncia do local:** 1 impede o verde; 3 deixam o local cinza.

Um usuário novo publica em amarelo, e uma confirmação deixa a vaga verde. Os números são um ponto de partida, a calibrar com uso real.

## Estrutura

| Caminho | Conteúdo |
| --- | --- |
| `js/app.js` | Mapa e telas |
| `js/confianca.js` | Validade, reputação e cores |
| `js/zona-azul.js` | Regras de Zona Azul por cidade |
| `js/dados-demo.js`, `js/dados-supabase.js` | Fontes de dados com a mesma interface |
| `supabase/` | Esquema do banco e testes |
| `docs/` | [Serviços gratuitos](docs/servicos-gratuitos.md) e [plano do produto](docs/plano.md) |
