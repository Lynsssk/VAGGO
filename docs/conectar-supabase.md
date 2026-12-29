# Conectar ao Supabase (etapa 4)

Teste fechado, com três contas **controladas só por você**, no seu computador. Leia antes os [limites do piloto](piloto.md). Precisa do Node 20 ou mais novo. Os nomes dos menus podem mudar no painel.

**Nunca envie a ninguém, nem cole em conversas:** a senha do banco, a chave `secret` ou as senhas das contas.

1. **Projeto:** crie um projeto no plano Free, na região *South America (São Paulo)*. A região não pode ser trocada depois. Guarde a senha do banco num gerenciador de senhas; o app não a usa. Nas opções de segurança:
   - *Data API*: **ligada**. O app depende dela.
   - *Automatically expose new tables*: **desligada**.
   - *RLS automático*: pode ligar.
2. **Fechar o cadastro, antes do SQL:** em Authentication > Sign In / Providers, desligue *Allow new users to sign up* e *Allow anonymous sign-ins*. Mantenha o provedor de e-mail ligado. Salve.
3. **Banco:** no SQL Editor, execute o conteúdo inteiro de `supabase/migrations/0001_inicial.sql` e, em seguida, o de `0002_testes_fechados.sql`, uma única vez cada. O painel pode avisar que há comandos destrutivos: é esperado, pois a 0002 substitui partes da 0001. Pare se houver erro ou o aviso "pg_cron ausente".
4. **Contas:** em Authentication > Users, crie três contas de teste com e-mails seus, já confirmadas (*Auto Confirm User*), cada uma com uma senha exclusiva.
5. **Convites:** inclua as três contas na lista. Sem isso, elas não passam do login. No SQL Editor, com os e-mails certos:

   ```sql
   insert into public.convidados (usuario)
   select id from auth.users
   where email in ('teste1@exemplo.com', 'teste2@exemplo.com', 'teste3@exemplo.com')
   returning usuario;
   ```

   O resultado deve ter três linhas.
6. **Conferir o banco:** no SQL Editor, execute `supabase/conferir.sql`. Ele só lê. As 11 linhas devem dar `ok`.
7. **Conexão:** copie `js/config.local.exemplo.js` para `js/config.local.js` e preencha a URL e a chave **publishable**, que aparecem no botão *Connect* e em Settings > API Keys. Nunca use a chave `secret`.
8. **Conferir a conexão:** rode `npm run conferir`. Ele testa o projeto como um visitante, sem criar conta. As 8 linhas devem dar `ok`.
9. **Abrir:** rode `npm start` e abra http://localhost:8080. O app deve pedir e-mail e senha.

Para voltar à demonstração, apague ou renomeie `js/config.local.js`.

## Verificar no projeto real

Resultado de 29/12/2026, relatado pelo responsável, que executou os testes no próprio computador. Itens desmarcados ainda não foram verificados.

- [x] `supabase/conferir.sql` e `npm run conferir` dão tudo `ok`.
- [x] Sem entrar, o mapa não mostra vagas.
- [x] Uma quarta conta, criada no painel e **fora** da lista de convidados, é recusada pelo app. Apague-a depois.
- [x] O Security Advisor só mostra os avisos previstos em [segurança do banco](seguranca-do-banco.md).
- [ ] `select jobname, schedule from cron.job` mostra `vaggo-limpeza`, e no dia seguinte há uma linha em `public.limpezas`.
- [x] A publica, B confirma, C contesta e denuncia, em três perfis do navegador.
- [x] Texto denunciado por dado pessoal some e só volta com `revisar_texto`.
- [x] Informe expira no prazo.
- [x] Publicar em Olinda é recusado.
- [x] Retirar C da lista de convidados tira o acesso.
- [ ] Bloquear uma conta em Authentication tira o acesso. Só testado no banco simulado.
- [x] B apaga os próprios dados e a conta some do painel.
