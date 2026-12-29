# Conectar ao Supabase (etapa 4)

**Ainda não execute.** Este roteiro começa só depois da revisão e aprovação das etapas 1 a 3. Os nomes dos menus podem mudar no painel.

1. **Projeto:** crie um projeto no plano Free, na região de São Paulo. Guarde a senha do banco num gerenciador de senhas; o app não a usa.
2. **Fechar o cadastro, antes do SQL:** em Authentication, desligue novos cadastros (*Allow new users to sign up*) e *Anonymous sign-ins*. Mantenha o provedor de e-mail ligado.
3. **Banco:** no SQL Editor, execute `supabase/migrations/0001_inicial.sql` e, em seguida, `0002_testes_fechados.sql`. Pare se houver erro ou o aviso "pg_cron ausente".
4. **Contas:** em Authentication > Users, crie três contas suas de teste, já confirmadas, cada uma com uma senha exclusiva.
5. **Convites:** inclua as três contas na lista. Sem isso, elas não passam do login. No SQL Editor, com os e-mails certos:

   ```sql
   insert into public.convidados (usuario)
   select id from auth.users
   where email in ('teste1@exemplo.com', 'teste2@exemplo.com', 'teste3@exemplo.com')
   returning usuario;
   ```

   O resultado deve ter três linhas.
6. **Conexão:** copie `js/config.local.exemplo.js` para `js/config.local.js` e preencha a URL e a chave **publishable**. Nunca use a chave `secret`.
7. **Conferir:** rode `npm test` e `npm start`, e abra http://localhost:8080. O app deve pedir e-mail e senha.

As três contas devem ser **controladas só por você** nesta etapa. Leia antes os [limites do piloto](piloto.md).

Para voltar à demonstração, apague ou renomeie `js/config.local.js`.

## Verificar no projeto real

- [ ] Sem entrar, o mapa não mostra vagas.
- [ ] Tentativa de cadastro pela API é recusada.
- [ ] Uma quarta conta, criada no painel e **fora** da lista de convidados, é recusada pelo app. Apague-a depois.
- [ ] O Security Advisor só mostra os avisos previstos em [segurança do banco](seguranca-do-banco.md).
- [ ] `select jobname, schedule from cron.job` mostra `vaggo-limpeza`, e no dia seguinte há uma linha em `public.limpezas`.
- [ ] A publica, B confirma, C contesta e denuncia, em três perfis do navegador.
- [ ] Texto denunciado por dado pessoal some e só volta com `revisar_texto`.
- [ ] Informe expira no prazo.
- [ ] Publicar em Olinda é recusado.
- [ ] Bloquear C no painel tira o acesso na hora.
- [ ] B apaga os próprios dados e a conta some do painel.
