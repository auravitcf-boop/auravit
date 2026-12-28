# Recuperar a senha sem e-mail, sem custo e sem envio automático

## O que existe hoje
- A entrada é por e-mail e senha; não há "Esqueci minha senha" nem tela de nova senha.
- O WhatsApp informado no cadastro não é verificado, por isso não pode liberar a troca de senha sozinho.
- Cada cliente do painel já fica ligado à sua conta, o que permite ao admin agir sobre a conta certa.

## Como vai funcionar

### 1. A própria pessoa resolve: chave de recuperação
- Ao criar a conta, a pessoa recebe uma chave única (ex.: `AV-7K2P-9QXM`) com botões "Copiar" e "Já guardei".
- Quem já tem conta vê em Minha conta o cartão "Chave de recuperação", com "Gerar chave" e "Gerar nova chave" (a anterior deixa de valer).
- A chave aparece uma única vez; depois só é possível gerar outra.
- Na tela de entrada, o link "Esqueci minha senha" abre: e-mail, chave ou código, nova senha.
- Após trocar, a pessoa já entra e recebe uma chave nova, pois a usada é descartada.

### 2. O admin resolve: código de uso único
- No detalhe do cliente (painel), botão "Gerar código de acesso", visível só para clientes com conta.
- O painel mostra um código de 6 caracteres, válido por 30 minutos e para uma única troca.
- Botões "Copiar" e "Abrir WhatsApp" com a mensagem pronta; quem envia é você, nada sai sozinho.
- O cliente usa o código na mesma tela "Esqueci minha senha".
- O código só deve ser entregue depois de você confirmar quem é a pessoa (ex.: pelo WhatsApp que já conversa com ela).

```text
Esqueci minha senha
  e-mail + (chave pessoal  OU  código do admin) + nova senha
        -> confere -> troca a senha -> entra na conta
```

### Proteções
- Cinco tentativas erradas bloqueiam a chave ou o código; a partir daí só um novo código do admin libera.
- Mensagem de erro sempre igual ("Dados não conferem"), sem revelar se o e-mail tem conta.
- Chaves e códigos ficam guardados embaralhados; nem o admin consegue ler a chave pessoal de alguém.
- Cada código gerado fica registrado com data e admin responsável.

## Ordem de construção
1. Guardar chaves e códigos com segurança.
2. Tela "Esqueci minha senha" no mesmo visual da entrada (fundo claro, painel azul, página única).
3. Chave de recuperação no cadastro e em Minha conta.
4. Botão "Gerar código de acesso" no detalhe do cliente.
5. Testes das regras (validade, uso único, bloqueio) e conferência nas telas, computador e celular.

## Detalhes técnicos
- Nova tabela `account_recovery` (`user_id`, `kind` = `personal` | `admin`, `secret_hash`, `expires_at`, `used_at`, `failed_attempts`, `created_by`, `created_at`), com RLS ligado e sem políticas de acesso para visitantes ou clientes; leitura e escrita apenas pelo servidor.
- Funções de servidor (`createServerFn`) em `src/lib/account-recovery.functions.ts`:
  - `createPersonalRecoveryKey` (usuário conectado) e `createAdminResetCode` (exige papel `admin`), ambas devolvendo o segredo uma única vez e salvando só o hash.
  - `resetPasswordWithSecret` (pública): valida e-mail + segredo, validade, uso único e tentativas, e troca a senha com o cliente de servidor já existente em `src/integrations/supabase/client.server.ts`.
- `AuthScreen.tsx`: terceiro modo "recuperar" reaproveitando campos, medidor de força da senha e animações atuais.
- `minha-conta.tsx`: cartão "Chave de recuperação"; detalhe do cliente no admin: botão e janela com o código.
- Testes unitários para geração/normalização do segredo e para as regras de validade e bloqueio.

## Ideias opcionais
- Lista "Códigos gerados" no painel, com quem gerou e se foi usado.
- Lembrete discreto em Minha conta para quem ainda não gerou a chave.
