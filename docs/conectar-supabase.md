# Conectar ao Supabase (etapa 4)

**Ainda não execute.** Este roteiro começa só depois da revisão e aprovação das etapas 1 a 3. Os nomes dos menus podem mudar no painel.

1. **Projeto:** crie um projeto no plano Free, na região de São Paulo. Guarde a senha do banco num gerenciador de senhas; o app não a usa.
2. **Fechar o cadastro, antes do SQL:** em Authentication, desligue novos cadastros (*Allow new users to sign up*) e *Anonymous sign-ins*. Mantenha o provedor de e-mail ligado.
3. **Banco:** no SQL Editor, execute `supabase/migrations/0001_inicial.sql` e, em seguida, `0002_testes_fechados.sql`. Pare se houver erro.
4. **Contas:** em Authentication > Users, crie três contas suas de teste, já confirmadas, cada uma com uma senha exclusiva.
5. **Conexão:** copie `js/config.local.exemplo.js` para `js/config.local.js` e preencha a URL e a chave **publishable**. Nunca use a chave `secret`.
6. **Conferir:** rode `npm test` e `npm start`, e abra http://localhost:8080. O app deve pedir e-mail e senha.

Para voltar à demonstração, apague ou renomeie `js/config.local.js`.

## Verificar no projeto real

- [ ] Sem entrar, o mapa não mostra vagas.
- [ ] Tentativa de cadastro pela API é recusada.
- [ ] O Security Advisor só mostra os avisos previstos em [segurança do banco](seguranca-do-banco.md).
- [ ] `select jobname, schedule from cron.job` mostra `vaggo-limpeza`.
- [ ] A publica, B confirma, C contesta e denuncia, em três perfis do navegador.
- [ ] Informe expira no prazo.
- [ ] Publicar em Olinda é recusado.
- [ ] Bloquear C no painel tira o acesso na hora.
- [ ] B apaga os próprios dados e a conta some do painel.
