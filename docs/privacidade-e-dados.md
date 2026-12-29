# Privacidade e dados

Vale para a fase de testes fechada, com as migrações `0001` e `0002`.

## O que cada um consegue ver

| Dado | Outro testador | Administrador (painel do Supabase) |
| --- | --- | --- |
| Local da vaga | Sim, arredondado para cerca de 1 m | Sim |
| Tipo, reserva, "perto de" | Sim | Sim |
| Referência e texto da placa | Sim, até alguém denunciar dado pessoal | Sim, mesmo depois da denúncia, até decidir apagar |
| Horário do informe | Só o minuto, e só até 24 h após expirar | Exato, por 90 dias |
| Quem criou a vaga e a que horas | **Não**; a lista não segue a ordem de criação | **Sim**, por 90 dias; depois resta só o dia, sem autor |
| Quem informou, votou ou denunciou | **Não** | **Sim**, por 90 dias |
| Total de votos e de denúncias | Sim | Sim |
| Reputação do autor | Só a faixa: baixa, normal ou alta | Acertos e erros exatos |
| E-mail, datas de cadastro e de último acesso | **Não** | **Sim** |
| Endereço IP | **Não** | Sim: fica na sessão (`auth.sessions`) e pode constar nos registros do Supabase |
| Posição do GPS | **Não**: nunca é enviada | **Não**: nunca é enviada |
| Área do mapa consultada | **Não** | Não é gravada pelo VAGGO |

O administrador acessa tudo isso pelo painel do Supabase (Table Editor, SQL Editor, Authentication e Logs). Quem tiver a senha do banco ou a chave secreta tem o mesmo poder.

**Conte isto aos testadores antes de convidá-los.** O administrador consegue juntar conta, local e horário e, com isso, reconstituir onde uma pessoa estacionou nos últimos 90 dias. Restrinja o acesso ao painel a quem precisa.

O arredondamento tem 5 casas decimais, um desvio de até 0,55 m em cada direção. Ele retira a precisão inútil do GPS, mas **não torna o local anônimo**. Quem publica a menos de 8 m de uma vaga do mesmo tipo e reserva usa a posição já gravada.

A posição do GPS só centraliza o mapa. O que vai para o banco é o ponto escolhido pelo usuário ao publicar.

Serviços externos: o OpenStreetMap recebe a região do mapa e o IP. O Nominatim recebe o texto buscado. Google Maps e Waze recebem o destino só se o usuário tocar no link.

## Riscos que continuam

- **Grupo pequeno.** Com três testadores, só restam dois possíveis autores para cada um. Nenhuma medida técnica resolve isso. Ver [limites do piloto](piloto.md).
- **"Estou saindo" revela que alguém está naquele local naquele momento**, sem dizer quem. Isso é a essência do app.
- **Nomes em textos livres** não são detectáveis. O banco recusa e-mail, link, telefone, CPF, CNPJ e placas de veículos, com ou sem espaços, hífens, pontos, acentos ou caracteres especiais. O resto depende da denúncia "Dado pessoal no texto", que esconde o texto na hora.
- **O filtro de placas tem exceções.** Para aceitar "Rua 1234" e "sex 08-18", ele ignora placas que comecem por palavras comuns (`RUA`, `VIA`, `SEX`, `DOM`, `BOX`...) separadas dos números por espaço ou dois-pontos. Também não reconhece placa por extenso, com letra no lugar de número (`ABC I234`), colada a outra palavra ou dividida entre os dois campos. E pode recusar um texto inocente parecido com placa.
- **Garagem particular** publicada como vaga pode revelar uma residência. O formulário avisa, mas não impede.

## O que acontece ao excluir uma conta

Vale para **Ajuda > Apagar meus dados** e para a exclusão definitiva pelo painel (Authentication > Users). O efeito é imediato e irreversível.

| Dado | O que acontece |
| --- | --- |
| Conta, e-mail e senha | Apagados. O token que ainda estiver válido deixa de funcionar na hora |
| Reputação da pessoa | Apagada |
| Informes que ela publicou | Apagados, com os votos que receberam |
| Votos que ela deu | Apagados |
| Denúncias que ela fez | Apagadas. **Texto escondido por dado pessoal continua escondido** |
| Convite | Apagado |
| Registro de ações para os limites | Apagado |
| Vagas que ela criou e **ninguém mais informou** | Apagadas, com votos e denúncias de outros sobre elas |
| Vagas que ela criou e **outros também informaram** | Ficam, sem autoria e com os textos em branco |
| Vagas que ela criou **há mais de 90 dias** | Ficam, com o texto: a autoria já foi apagada e não há como ligá-las a ela |
| Reputação de quem ela avaliou | Recalculada sem os votos dela |
| Informes, votos e vagas de outras pessoas | Não mudam, salvo o que estava ligado aos itens apagados |
| "Meu carro" | Apagado do aparelho em que a exclusão foi feita |

Cópias de segurança e registros mantidos pelo próprio Supabase seguem os prazos dele, fora do controle do app.

**Bloquear** a conta no painel ou retirá-la da lista de convidados tira o acesso na hora, mas mantém os dados. Nesse caso, a pessoa não consegue mais usar "Apagar meus dados": o administrador precisa excluir a conta pelo painel, se ela pedir.

## Prazos

| Dado | Prazo |
| --- | --- |
| Validade de um informe | 10 a 60 min; até 4 prazos se for confirmado |
| Informes e votos | 90 dias |
| Autoria e hora de criação das vagas | 90 dias |
| Denúncias | 90 dias |
| Texto oculto por dado pessoal | Oculto sem prazo, até o administrador decidir |
| Registro de ações para os limites | De 1 a 2 dias |
| Comprovantes de limpeza (só totais) | 90 dias |
| Local, tipo e textos das vagas | Sem prazo, até a remoção pelo administrador ou, nos primeiros 90 dias, a exclusão da conta |
| E-mail, reputação e convite | Até a exclusão da conta |
| Registros de acesso do Supabase | 1 dia no plano gratuito, segundo a [documentação](https://supabase.com/docs/guides/observability/logs) |

### Como os 90 dias são cumpridos

O `pg_cron` executa `limpar_antigos()` todo dia às 6h17 UTC (3h17 no Recife). Por isso, um dado pode durar até um dia a mais. Cada execução deixa uma linha em `limpezas`, só com totais:

```sql
select * from public.limpezas order by feita_em desc limit 5;
```

**Se o projeto gratuito pausar por falta de uso, a limpeza também para** e só volta com ele. Depois de reativar, ou se não houver linha recente em `limpezas`, execute no SQL Editor:

```sql
select public.limpar_antigos();
```

A validade dos informes não depende da limpeza.
