# Piloto com três contas e testes

## O que o piloto consegue mostrar

Se login, publicação, votos, denúncias, validade e exclusão funcionam no Supabase real, sem vazar dados entre contas. **Não** mostra se o VAGGO ajuda a achar vaga: isso exige muita gente na mesma área.

## Limites de ter só três contas

| Situação | Efeito com três contas |
| --- | --- |
| Descobrir quem publicou | Fácil: para cada pessoa, só restam duas possibilidades |
| Derrubar um informe | Exige as outras **duas** contas; uma sozinha nunca consegue |
| Deixar um local cinza por denúncia | Exige as **três**, inclusive quem publicou |
| Impedir o verde por denúncia | Basta **uma** |
| Esconder um texto por dado pessoal | Basta **uma**; só o administrador reexibe |
| "Chance por região" | Só aparece se as **três** informarem na mesma quadra, com 5 informes ou mais. O resultado reflete a rotina delas |
| Reputação alta | Exige 3 acertos sem erros. Duas contas combinadas conseguem isso uma para a outra |
| Limites por conta | Não protegem contra combinação entre contas |

Por isso, reputação e "chance por região" não devem ser avaliadas nesta fase.

## Outros limites

- **Aparelhos:** o servidor local só atende o próprio computador. Três contas são três perfis de navegador na mesma máquina. Três pessoas em aparelhos próprios dependem de uma hospedagem protegida, ainda não autorizada.
- **Celular:** a localização exige HTTPS ou `localhost`. No Android, dá para usar o cabo USB com o redirecionamento de portas do Chrome. No iPhone, só com hospedagem.
- **Proximidade:** o app confere se a vaga está no Recife, não se a pessoa está perto dela.
- **Administrador:** vê autoria, locais e horários por 90 dias. Ver [privacidade](privacidade-e-dados.md).
- **Plano gratuito:** o projeto pausa após uma semana sem uso, o que também interrompe a limpeza, e [não tem backup automático](https://supabase.com/kb/faqs/platform/free-plan-backups).
- **Zona Azul:** fiscalização, benefícios e cobrança em feriados seguem sem confirmação oficial.

## Testes automáticos

| Comando | O que cobre |
| --- | --- |
| `npm test` | Validade e confiança, Zona Azul, limite do Recife, escolha do modo, chaves privadas |
| `npm run test:db` | Banco: funcionais (inclui exclusão e retenção), segurança e concorrência |
| `PADRAO=novo npm run test:db` | O mesmo, imitando projetos criados desde 2026, que não expõem tabelas novas |
| `npm run test:navegador` | O app no Chromium: demonstração, configurações com erro e várias contas |

Os testes do banco passaram no Postgres 16 e no 17. Para o projeto real há `supabase/conferir.sql` e `npm run conferir`, que só leem.

Contas simuladas nos testes do banco: visitante sem conta, 60 convidadas, uma que se cadastrou por fora do convite, uma anônima, uma bloqueada, uma desativada e uma apagada com token ainda válido.

**Simulado, e não testado de verdade:** o servidor de login e a API do Supabase, os mapas e a busca do OpenStreetMap. O agendamento da limpeza é testado com o `pg_cron` real, se ele estiver instalado; sem ele, o teste avisa que pulou essa parte.
