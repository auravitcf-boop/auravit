# Recuperar a senha sem e-mail: o admin libera, o cliente troca

## O que existe hoje
- A entrada é por e-mail e senha; não há "Esqueci minha senha" nem tela de nova senha.
- O WhatsApp informado no cadastro não é verificado.
- Cada cliente do painel já fica ligado à sua conta, o que permite ao admin agir sobre a conta certa.

## Como vai funcionar

### No painel (admin)
- No detalhe do cliente, botão "Gerar código de acesso", visível só para clientes com conta.
- O painel mostra um código de 6 caracteres, válido por 30 minutos e para uma única troca.
- Botões "Copiar" e "Abrir WhatsApp" com a mensagem pronta; quem envia é você, nada sai sozinho e não há custo.
- Gerar um novo código cancela o anterior.

### Na loja (cliente)
- Na tela de entrada, link "Esqueci minha senha".
- Sem código: a tela orienta a pedir o código à Auravit pelo WhatsApp, com botão que abre a conversa.
- Com código: a pessoa informa e-mail, código, CPF (ou o telefone do cadastro, quando não houver CPF) e a nova senha.
- Conferindo tudo, a senha é trocada e a pessoa já entra na conta.

```text
Cliente pede ajuda no WhatsApp -> admin gera o código e envia
Cliente: e-mail + código + CPF/telefone + nova senha -> entra na conta
```

### Por que CPF ou telefone não bastam sozinhos
- São dados que outras pessoas podem conhecer (familiares, quem viu um comprovante), então liberariam a conta para terceiros.
- Por isso eles entram como conferência extra, junto do código que só o admin gera.

### Proteções
- Cinco tentativas erradas cancelam o código; é preciso gerar outro.
- Mensagem de erro sempre igual ("Dados não conferem"), sem revelar se o e-mail tem conta.
- O código fica guardado embaralhado e cada geração fica registrada com data e admin responsável.

## Ordem de construção
1. Guardar os códigos com segurança.
2. Botão "Gerar código de acesso" no detalhe do cliente.
3. Tela "Esqueci minha senha" no mesmo visual da entrada (fundo claro, painel azul, página única).
4. Testes das regras (validade, uso único, bloqueio, conferência de CPF/telefone) e conferência nas telas, computador e celular.

## Detalhes técnicos
- Nova tabela `password_reset_codes` (`user_id`, `code_hash`, `expires_at`, `used_at`, `failed_attempts`, `created_by`, `created_at`), com RLS ligado e sem políticas para visitantes ou clientes; acesso apenas pelo servidor.
- Funções de servidor (`createServerFn`) em `src/lib/password-reset.functions.ts`:
  - `createAdminResetCode` (exige papel `admin`): devolve o código uma única vez e salva só o hash.
  - `resetPasswordWithCode` (pública): valida e-mail, código, validade, uso único, tentativas e CPF/telefone contra `clients`, e troca a senha com o cliente de servidor de `src/integrations/supabase/client.server.ts`.
- `AuthScreen.tsx`: terceiro modo "recuperar" reaproveitando campos, medidor de força da senha e animações atuais.
- Conferência do telefone pelos dígitos normalizados, como já é feito no reaproveitamento de cliente por telefone.

## Ideias opcionais
- Lista "Códigos gerados" no painel, com quem gerou e se foi usado.
