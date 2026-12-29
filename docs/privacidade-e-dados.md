# Privacidade e dados

Vale para a fase de testes fechada, com as migrações `0001` e `0002`.

## O que cada um consegue ver

| Dado | Outro testador | Administrador (painel do Supabase) |
| --- | --- | --- |
| Local da vaga | Sim, arredondado para cerca de 1 m | Sim |
| Tipo, reserva, "perto de" | Sim | Sim |
| Referência e texto da placa | Sim, até alguém denunciar dado pessoal | Sim, mesmo depois da denúncia |
| Horário do informe | Só o minuto, e só até 24 h após expirar | Exato, por 90 dias |
| Quem publicou, votou ou denunciou | **Não** | **Sim** |
| Total de votos e de denúncias | Sim | Sim |
| Reputação do autor | Só a faixa: baixa, normal ou alta | Acertos e erros exatos |
| E-mail, datas de cadastro e de último acesso | **Não** | **Sim** |
| Endereço IP | **Não** | Pode constar nos registros de acesso do Supabase |
| Posição do GPS | **Não**: nunca é enviada | **Não**: nunca é enviada |
| Área do mapa consultada | **Não** | Não é gravada pelo VAGGO |

**Conte isto aos testadores antes de convidá-los.** O administrador consegue juntar conta, local e horário e, com isso, reconstituir onde uma pessoa estacionou nos últimos 90 dias. Restrinja o acesso ao painel a quem precisa.

A posição do GPS só centraliza o mapa. O que vai para o banco é o ponto escolhido pelo usuário ao publicar.

Serviços externos: o OpenStreetMap recebe a região do mapa e o IP. O Nominatim recebe o texto buscado. Google Maps e Waze recebem o destino só se o usuário tocar no link.

## Riscos que continuam

- **Grupo pequeno.** Com três testadores, dá para deduzir quem publicou por eliminação. Nenhuma medida técnica resolve isso.
- **"Estou saindo" revela que alguém está naquele local naquele momento**, sem dizer quem. Isso é a essência do app.
- **Nomes em textos livres** não são detectáveis. O banco recusa e-mail, link, telefone, CPF, CNPJ e placas sem espaço (`ABC-1234`, `ABC1D23`). O resto depende da denúncia "Dado pessoal no texto", que esconde o texto na hora.
- **Garagem particular** publicada como vaga pode revelar uma residência. O formulário avisa, mas não impede.

## O que acontece ao excluir uma conta

Vale para **Ajuda > Apagar meus dados** e para a exclusão definitiva pelo painel (Authentication > Users). O efeito é imediato e irreversível.

| Dado | O que acontece |
| --- | --- |
| Conta, e-mail e senha | Apagados. O token que ainda estiver válido deixa de funcionar na hora |
| Reputação da pessoa | Apagada |
| Informes que ela publicou | Apagados, com os votos que receberam |
| Votos que ela deu | Apagados |
| Denúncias que ela fez | Apagadas; um texto escondido só por ela volta a aparecer |
| Registro de ações para os limites | Apagado |
| Vagas que ela criou e **ninguém mais informou** | Apagadas, com votos e denúncias de outros sobre elas |
| Vagas que ela criou e **outros também informaram** | Ficam, sem autoria e com os textos em branco |
| Reputação de quem ela avaliou | Recalculada sem os votos dela |
| Informes, votos e vagas de outras pessoas | Não mudam, salvo o que estava ligado aos itens apagados |
| "Meu carro" | Apagado do aparelho em que a exclusão foi feita |

Cópias de segurança e registros mantidos pelo próprio Supabase seguem os prazos dele, fora do controle do app.

**Bloquear** ou desativar uma conta no painel tira o acesso na hora, mas mantém os dados.

## Prazos

| Dado | Prazo |
| --- | --- |
| Validade de um informe | 10 a 60 min; até 4 prazos se for confirmado |
| Informes e votos | 90 dias |
| Denúncias | 90 dias |
| Registro de ações | 1 dia, apagado na limpeza diária |
| Vagas, incluindo local e textos | Sem prazo, até a exclusão da conta ou remoção pelo administrador |

A limpeza diária depende do `pg_cron`, a confirmar no projeto real. A expiração e o prazo das denúncias não dependem dela.
