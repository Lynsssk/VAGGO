# Segurança do banco

As tabelas têm RLS ligado, **nenhuma política e nenhum privilégio** para os papéis do app. Tudo passa por funções `SECURITY DEFINER`, que rodam como dono do banco e por isso precisam se proteger sozinhas:

- `search_path` vazio e nomes completos (`public.vagas`);
- nenhum SQL dinâmico;
- primeira ação: `exigir_conta()`, que consulta `auth.users` e recusa conta anônima, bloqueada, desativada ou apagada, e depois exige que ela esteja em `convidados`;
- `EXECUTE` concedido por lista explícita.

| Função | Quem executa | O que faz |
| --- | --- | --- |
| `vagas_na_area`, `chance_por_regiao`, `minha_reputacao` | Conta autenticada | Leitura |
| `criar_vaga`, `informar`, `votar`, `denunciar_vaga` | Conta autenticada | Escrita com limites |
| `apagar_meus_dados` | Conta autenticada | Apaga a própria conta |
| `revisar_texto`, `limpar_antigos` | Só o administrador, no SQL Editor | Decidir sobre texto oculto; limpeza |
| As demais | Só o próprio banco | Auxiliares |

## Lista de convidados

Criar uma conta no Supabase **não** dá acesso ao app: ela precisa estar em `convidados`. Se o cadastro público ficar aberto por engano, a conta criada por fora entra no login, mas é recusada nas oito funções.

A lista usa o identificador da conta, não o e-mail. Assim, cadastrar-se com o e-mail de um convidado não adianta. Só o administrador a altera. Para retirar alguém na hora:

```sql
delete from public.convidados
where usuario = (select id from auth.users where email = 'pessoa@exemplo.com');
```

O painel do Supabase deve apontar "RLS sem políticas" e "função SECURITY DEFINER executável por authenticated" para as oito funções. **Esses avisos são esperados.** Qualquer aviso sobre `anon` ou outra função não é.

## Privilégios futuros

A `0002` muda o padrão do PostgreSQL: funções, tabelas e sequências criadas depois pelo mesmo usuário nascem fechadas. Uma nova função do app precisa de `grant execute ... to authenticated` e de entrar na lista de `supabase/tests/seguranca.sql`. O padrão vale para o usuário que executa as migrações (`postgres`); objetos criados por outro papel interno do Supabase não são afetados. Também não impede uma liberação manual, e a RLS não é ligada sozinha em tabelas novas.

## Limites e concorrência

| Ação | Limite por conta |
| --- | --- |
| Informar | 30 por hora |
| Votar ou trocar o voto | 60 por hora |
| Vagas novas | 20 por dia |
| Denunciar | 20 por dia |

A contagem, a trava e a gravação ocorrem na mesma transação. Todas as funções travam na mesma ordem, o que evita deadlock: perfis (por id), publicação, vagas, informes. Publicações passam uma de cada vez, o que basta para o piloto e deve ser revisto com volume alto. Tentativas recusadas não são contadas.

## Área do piloto

`areas_piloto` guarda o contorno do município, e `criar_vaga` recusa pontos fora dele. Para abrir outra cidade, crie uma migração que inclua uma linha na tabela. O app usa o mesmo contorno em `js/contornos.js`, e um teste garante que os dois são iguais.

A verificação é sobre o **local da vaga**. Ela não prova que o usuário está perto dela.

## Consultas do administrador

Denúncias ativas, no SQL Editor:

```sql
select a.vaga_id, a.motivo, count(*), v.referencia, v.placa, v.lat, v.lng
from public.alertas a join public.vagas v on v.id = a.vaga_id
where a.criado_em > now() - interval '90 days'
group by 1, 2, 4, 5, 6, 7 order by 3 desc;
```

Para retirar denúncias indevidas do local, apague as linhas em `alertas`. Isso **não** reexibe um texto oculto.

Textos ocultos aguardando decisão:

```sql
select id, referencia, placa from public.vagas where texto_oculto;
```

Depois de ler, decida por um dos dois:

```sql
select public.revisar_texto('ID-DA-VAGA', 'apagar');
```

```sql
select public.revisar_texto('ID-DA-VAGA', 'reexibir');
```

Um texto reexibido volta a ser oculto se alguém o denunciar de novo. Prefira apagar: enquanto não houver decisão, o dado pessoal continua guardado no banco.
