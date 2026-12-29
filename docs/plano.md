# Plano do produto

## O maior risco

O problema difícil não é técnico: é **ter informação fresca**. Uma vaga de rua dura minutos, e com poucos usuários o mapa fica vazio ou velho. Por isso a sugestão é:

1. **Lançar em uma área pequena**, como o entorno de uma faculdade ou hospital, e não em uma cidade.
2. **Mirar no aviso de saída.** Quem estaciona pelo app deixa o carro marcado e avisa a saída com um toque. É o dado mais valioso.
3. **Dar utilidade sem comunidade:** regras de Zona Azul, estacionamentos fixos e onde deixei o carro.

Medida de sucesso do piloto: de cada 10 vagas verdes, quantas estavam livres na chegada.

## Etapas

**1. Protótipo (feito)**
Mapa, informes, validade, confiança, votos, denúncias, filtros, chance por região, Zona Azul de São Paulo, navegação e instalação.

**2. Antes de abrir ao público**
- Criar o projeto no Supabase e testar em celulares reais.
- Ativar captcha no login anônimo. O app ainda não envia o token do captcha, então isso exige código. Sem ele, alguém pode criar várias contas e confirmar a si mesmo.
- Exigir proximidade para informar ou votar.
- Publicar política de privacidade e termos de uso, com revisão jurídica (LGPD).
- Moderação: hoje as denúncias só alteram a exibição.
- Conferir as regras de Zona Azul na CET ou na prefeitura; as atuais vêm da imprensa.

**3. Piloto em um bairro**
- Perguntar "a vaga estava livre?" na chegada e calibrar os prazos.
- Considerar dia e hora na chance por região. Hoje ela é uma média de 28 dias.
- Importar estacionamentos do OpenStreetMap, respeitando a licença ODbL.
- Login por e-mail opcional, para não perder a reputação ao trocar de aparelho.

**4. Expansão**
Novas cidades, avisos de vaga por perto e outros tipos de regulamentação.

## Modelo de negócio

| Fonte | Quando faz sentido | Observação |
| --- | --- | --- |
| Estacionamentos parceiros | Primeiro: funciona com poucos usuários | O parceiro atualiza a lotação e aparece com selo |
| Destaque para comércio local | Com público recorrente no bairro | Sempre marcado como anúncio e sem alterar a cor das vagas |
| Premium | Depois de provar a precisão | Alertas e histórico; o básico segue gratuito |
| Zona Azul | Depende de autorização do operador | Começar com link para o app oficial |
| Municípios e empresas | Com volume de dados | Só dados agregados e anônimos |

**Limites a manter:** não vender nem reservar vaga pública, que é um bem de uso comum, e não vender localização individual.
