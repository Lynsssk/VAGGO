# VAGGO

Mapa colaborativo de vagas de estacionamento: rua, Zona Azul, estacionamentos particulares e pátios de estabelecimentos. É um PWA em HTML, CSS e JavaScript puros, sem etapa de build.

## Rodar

Requer Node 20 ou mais novo, só para o servidor local e os testes.

```bash
npm start
```

Abra http://localhost:8080. Sem configuração, o app abre em **modo demonstração**, com vagas fictícias guardadas no próprio navegador.

## Modos

| Situação | O que o app faz |
| --- | --- |
| Sem `js/config.local.js` | Abre a demonstração, com aviso na tela |
| Com URL e chave publicável válidas | Usa o banco real e pede e-mail e senha |
| Configuração incompleta, inválida ou com chave privada | Mostra o erro e não carrega vagas |
| Supabase fora do ar | Mostra o erro; nunca troca para a demonstração |

O projeto está em **testes fechados**: não publique o app. O passo a passo da conexão está em [docs/conectar-supabase.md](docs/conectar-supabase.md).

## Testar

```bash
npm test
```

```bash
npm run test:db
```

```bash
npm run test:navegador
```

O segundo e o terceiro sobem um PostgreSQL temporário e precisam dos binários do Postgres, em Linux ou WSL. O terceiro abre o app no Chromium, ligado a esse banco, e precisa também do Playwright. Só o primeiro roda com apenas o Node.

Para procurar chaves privadas nos arquivos e no histórico do Git:

```bash
npm run segredos
```

## Como a confiabilidade funciona

O cálculo fica em `js/confianca.js`:

- **Validade:** vaga livre na rua ou Zona Azul, 15 min; em pátio, 60 min; "estou saindo", 10 min após a saída; ocupada, 60 min.
- **Reputação do autor:** `(acertos + 2) / (acertos + erros + 4)`. Todos começam em 50%.
- **Faixas:** para os outros usuários, a reputação vira baixa (30%), normal (50%) ou alta (75%, a partir de 3 acertos sem erros).
- **Votos:** confirmações e contestações pesam conforme a faixa de quem vota. Confirmar renova a validade, até 4 prazos após a publicação.
- **Confiança:** credibilidade × frescor. A partir de 60%, a vaga livre fica verde.
- **Contestação:** com 2 contestações a mais que confirmações, o informe deixa de valer.
- **Denúncia do local:** 1 impede o verde; 3 deixam o local cinza. Vale por 90 dias.

Um usuário novo publica em amarelo, e uma confirmação deixa a vaga verde. Os números são um ponto de partida, a calibrar com uso real.

## Estrutura

| Caminho | Conteúdo |
| --- | --- |
| `js/app.js` | Mapa e telas |
| `js/confianca.js` | Validade, reputação e cores |
| `js/conexao.js` | Escolha entre demonstração e banco real |
| `js/zona-azul.js`, `js/contornos.js` | Regras de Zona Azul por cidade e limite do Recife |
| `js/dados-demo.js`, `js/dados-supabase.js` | Fontes de dados com a mesma interface |
| `supabase/` | Esquema do banco e testes |
| `docs/` | [Conexão](docs/conectar-supabase.md), [segurança](docs/seguranca-do-banco.md), [privacidade](docs/privacidade-e-dados.md), [piloto e testes](docs/piloto.md), [serviços gratuitos](docs/servicos-gratuitos.md) e [plano](docs/plano.md) |
