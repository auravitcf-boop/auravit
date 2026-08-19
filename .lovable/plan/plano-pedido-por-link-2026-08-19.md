# Plano — “Pedido por Link”

Implementar uma nova funcionalidade administrativa que permita aos vendedores criar pedidos manualmente e compartilhar um link seguro com o cliente.

O objetivo é atender principalmente clientes que fazem pedidos diretamente pelo WhatsApp.

O vendedor poderá montar o pedido para o cliente, gerar um link e enviar pelo WhatsApp. O cliente acessará o link, visualizará o pedido, fará login caso já tenha conta ou criará uma nova conta caso ainda não seja cliente, preencherá/confirmará seus dados, escolherá a forma de pagamento e confirmará o pedido.

---

# ⚠️ REGRA CRÍTICA — NÃO ALTERAR O FLUXO ATUAL DO SITE

O novo recurso de **Pedido por Link** deve ser totalmente adicional e não pode interferir no funcionamento atual dos pedidos realizados diretamente pelo site/catalogo.

Devem existir dois fluxos independentes:

### Pedido normal

**Cliente → Catálogo → Carrinho → Checkout → Finalização → Pedido**

### Pedido por Link

**Vendedor → Cria pedido → Gera link → Envia pelo WhatsApp → Cliente acessa → Visualiza pedido → Login ou Cadastro → Preenche dados → Escolhe pagamento → Confirma**

O fluxo atual do site deve continuar funcionando exatamente como está.

Não alterar:

- Catálogo
- Carrinho
- Checkout
- Fluxo de compra atual
- Autenticação existente
- Pedidos existentes
- Status existentes
- Histórico de pedidos
- Produtos
- Clientes
- Formas de pagamento já utilizadas no site

---

# Revisão necessária

> **IMPORTANTE**
>
> - O link seguro utilizará um novo campo `secure_token` na tabela `orders`.
> - O cliente NOVO não precisa possuir uma conta para abrir o link.
> - O cliente novo poderá acessar o link, visualizar o pedido e então criar sua conta durante o processo de confirmação.
> - O cliente existente deverá fazer login para confirmar o pedido.
> - O vendedor não precisa cadastrar previamente todos os dados de um cliente novo.
> - O cliente novo preencherá seus próprios dados através do link.
> - Os produtos, quantidades e preços são definidos pelo vendedor e não podem ser alterados pelo cliente.
> - As formas de pagamento disponíveis serão exclusivamente: **Pix, Crédito e Débito**.

---

# 1. Banco de dados e tipos

## Migração SQL

Adicionar `secure_token` (UUID) à tabela `public.orders`.

Esse token será utilizado para criar um link seguro sem expor o ID sequencial do pedido.

Exemplo:

`/pedido/550e8400-e29b-41d4-a716-446655440000`

Adicionar também uma coluna `origin` em `public.orders`.

Valores possíveis:

- `site`
- `link`

Valor padrão:

`site`

Isso permitirá identificar a origem do pedido.

Pedidos realizados normalmente pelo site continuarão com:

`origin = site`

Pedidos criados pelo vendedor através do novo recurso terão:

`origin = link`

Adicionar o status:

`waiting_client`

Esse status representa:

**Aguardando cliente**

---

# 2. Pedidos existentes

Todos os pedidos já existentes devem continuar funcionando normalmente.

Não migrar pedidos antigos.

Não alterar seus status.

Não alterar seus produtos.

Não alterar seus valores.

Não alterar seu histórico.

Caso seja necessário adicionar novas colunas ao banco de dados, garantir compatibilidade com os pedidos existentes.

Pedidos existentes deverão continuar funcionando mesmo sem `secure_token`.

---

# 3. Criação do pedido pelo vendedor

Atualizar o formulário de criação de pedidos para permitir que o vendedor crie um pedido manualmente.

O vendedor deverá conseguir:

- Selecionar um cliente existente.
- Ou selecionar **Novo Cliente**.

## Cliente existente

Se o cliente já estiver cadastrado, o vendedor poderá selecioná-lo normalmente.

## Novo cliente

Se o cliente ainda não existir no sistema, o vendedor NÃO deverá ser obrigado a realizar um cadastro completo.

Ele poderá criar o pedido utilizando informações mínimas disponíveis, como:

- Nome
- Telefone

Os demais dados serão preenchidos pelo próprio cliente posteriormente através do link.

---

# 4. Produtos

O vendedor deverá conseguir:

- Pesquisar produtos.
- Adicionar produtos.
- Alterar quantidade.
- Remover produtos.
- Visualizar preço unitário.
- Visualizar subtotal.

O sistema deverá calcular automaticamente:

**Subtotal**

**Frete**, quando aplicável.

**Total**

---

# 5. Criar pedido por link

Na criação do pedido, disponibilizar a opção:

**Criar Pedido por Link**

Ao salvar, o sistema deverá:

1. Criar o pedido.
2. Definir `origin = link`.
3. Definir o status como `waiting_client`.
4. Gerar um `secure_token` único e seguro.
5. Gerar o link do pedido.

Exemplo:

`/pedido/550e8400-e29b-41d4-a716-446655440000`

O ID sequencial do pedido não deve ser utilizado como identificador público do link.

---

# 6. Link do pedido

Na tela do pedido, disponibilizar:

**Copiar Link**

e

**Enviar via WhatsApp**

O vendedor poderá copiar o link e enviar manualmente pelo WhatsApp.

---

# 7. Acesso do cliente ao link

Esta é uma parte fundamental do fluxo.

### CLIENTE NOVO NÃO PRECISA TER CONTA PARA ABRIR O LINK.

Quando o cliente receber o link, ele poderá acessá-lo imediatamente.

O sistema deverá permitir que o cliente visualize o pedido antes de fazer login ou criar uma conta.

Mostrar:

### Pedido

- Número do pedido
- Produtos
- Quantidades
- Preços
- Subtotal
- Frete
- Total

O cliente não precisa entrar no catálogo.

O cliente não precisa adicionar os produtos novamente.

O pedido já foi criado pelo vendedor.

---

# 8. Cliente existente

Depois de visualizar o pedido, o cliente poderá selecionar:

**Já tenho uma conta**

Nesse caso:

1. Fazer login.
2. Validar a conta.
3. Vincular o pedido à conta correta.
4. Continuar para a confirmação dos dados.

Se o pedido foi criado para um cliente específico, garantir que somente a conta correspondente possa confirmar aquele pedido.

---

# 9. Cliente novo

O cliente que ainda não possui cadastro deverá ter a opção:

**Ainda não tenho uma conta**

Ao selecionar essa opção, abrir o cadastro.

O próprio cliente deverá preencher suas informações.

Solicitar os campos necessários, utilizando a estrutura de cadastro já existente no sistema.

Exemplo:

- Nome completo
- Telefone
- E-mail, caso utilizado pelo sistema
- Senha
- CPF
- CEP
- Estado
- Cidade
- Bairro
- Endereço
- Número
- Complemento

Após concluir o cadastro:

1. Criar a conta do cliente.
2. Criar/vincular o cadastro do cliente.
3. Vincular o pedido à nova conta.
4. Salvar os dados informados.
5. Continuar automaticamente no fluxo de confirmação do pedido.

O cliente não deverá precisar sair da página e entrar novamente.

---

# 10. Dados do cliente

Depois do login ou cadastro, apresentar os dados para confirmação.

Se já existirem dados cadastrados, preencher automaticamente.

Permitir que o cliente revise e atualize os dados necessários.

Os dados confirmados deverão ser associados ao pedido.

---

# 11. Formas de pagamento

As únicas formas de pagamento disponíveis neste fluxo serão:

### Pix

### Crédito

### Débito

Não adicionar outras opções.

O cliente deverá escolher uma dessas formas antes de confirmar o pedido.

A opção escolhida deverá ser salva no pedido.

---

# 12. Resumo antes da confirmação

Antes de finalizar, apresentar ao cliente:

### Pedido

Produtos  
Quantidades  
Preços

**Subtotal**

**Frete**

**Total**

### Dados do cliente

Nome  
Telefone

### Endereço

Endereço completo

### Forma de pagamento

Pix  
Crédito  
Débito

Botão:

**Confirmar pedido**

---

# 13. Confirmação do pedido

Ao clicar em **Confirmar pedido**, o sistema deverá:

1. Validar a autenticação do cliente.
2. Validar o vínculo do cliente com o pedido.
3. Salvar os dados do cliente.
4. Salvar o endereço.
5. Salvar a forma de pagamento.
6. Registrar data e hora da confirmação.
7. Alterar o status de:

`waiting_client`

para:

`confirmed`

8. Manter `origin = link`.
9. Registrar o vendedor responsável pela criação.

---

# 14. Produtos não podem ser alterados

O cliente não poderá alterar:

- Produtos
- Quantidades
- Preços
- Subtotal
- Frete definido pelo sistema/vendedor

O vendedor é responsável pela montagem do pedido.

O cliente apenas:

- Confirma seus dados.
- Confirma o endereço.
- Escolhe a forma de pagamento.
- Confirma o pedido.

---

# 15. Segurança

O `secure_token` deve permitir identificar o pedido sem expor seu ID sequencial.

O acesso inicial ao pedido poderá ser feito sem autenticação, pois o cliente precisa conseguir abrir o link antes de possuir uma conta.

Entretanto, nenhuma confirmação poderá ocorrer sem autenticação.

Portanto:

**Visualizar pedido → pode ser feito pelo link**

**Confirmar pedido → exige login ou criação de conta**

O cliente não poderá alterar os produtos ou preços através do link.

Também não permitir que um cliente autenticado confirme um pedido que esteja associado a outra conta, quando houver um cliente previamente definido pelo vendedor.

---

# 16. Status

Utilizar:

### `waiting_client`

Exibição:

**Aguardando cliente**

Quando o vendedor criou o pedido e ainda está aguardando o cliente.

Depois:

### `confirmed`

Exibição:

**Pedido confirmado**

Depois da confirmação, o pedido deverá continuar normalmente pelo restante do fluxo de pedidos já existente no sistema.

Não criar uma estrutura paralela de pedidos.

---

# 17. Cancelamento

O vendedor poderá cancelar pedidos que estejam em:

**Aguardando cliente**

Após o cancelamento:

- O link não poderá mais confirmar o pedido.
- O cliente deverá visualizar uma mensagem informando que o pedido não está mais disponível.

---

# 18. Área administrativa

Na lista de pedidos, mostrar a origem.

Exemplo:

**Pedido #1250**

Origem: **Pedido por Link**

Status: **Aguardando cliente**

Para pedidos por link, disponibilizar:

- Visualizar
- Copiar Link
- Enviar via WhatsApp
- Cancelar

Depois que o cliente confirmar:

**Origem: Pedido por Link**

**Status: Pedido confirmado**

---

# 19. Origem do pedido

Adicionar identificação clara da origem.

### Pedido realizado pelo site

`origin = site`

### Pedido criado pelo vendedor

`origin = link`

Essa informação poderá ser exibida na área administrativa.

---

# 20. Backend / Serviços

Em `src/services/db.ts`:

Atualizar `createOrder` para aceitar `clientId` opcional.

Quando o pedido for criado como `origin = link`, gerar automaticamente um `secure_token`.

Adicionar:

`getOrderByToken(token)`

Essa função deverá buscar os dados do pedido através do token.

Ela deverá permitir que o pedido seja visualizado através do link antes da autenticação.

Adicionar:

`confirmOrderLink(tokenId, data)`

Essa função deverá:

- Validar o token.
- Validar o cliente autenticado.
- Criar ou vincular o cliente.
- Salvar os dados.
- Salvar a forma de pagamento.
- Confirmar o pedido.
- Alterar o status.

---

# 21. Interface administrativa

Atualizar `OrderForm.tsx`.

Permitir:

- Cliente existente.
- Novo cliente.
- Produtos.
- Quantidades.
- Subtotal.
- Frete.
- Total.
- Criação de Pedido por Link.

Adicionar na listagem:

**Copiar Link**

**Enviar via WhatsApp**

somente para pedidos com:

`origin = link`

---

# 22. Interface do cliente

Criar uma nova rota:

`src/routes/pedido.$token.tsx`

Essa página será responsável pelo fluxo completo.

### Etapa 1

Visualização do pedido.

### Etapa 2

Escolha:

**Já tenho uma conta**

ou

**Ainda não tenho uma conta**

### Etapa 3

Login ou cadastro.

### Etapa 4

Confirmação dos dados.

### Etapa 5

Escolha:

**Pix / Crédito / Débito**

### Etapa 6

Resumo final.

### Etapa 7

**Confirmar pedido**

### Etapa 8

Página de sucesso.

---

# 23. WhatsApp

Criar uma opção para o vendedor compartilhar o link pelo WhatsApp.

O texto poderá conter:

**Seu pedido está pronto!**

**Acesse o link abaixo para conferir os produtos, preencher seus dados e finalizar o pedido:**

`[LINK DO PEDIDO]`

A estrutura deve permitir futuramente personalizar essa mensagem.

---

# 24. RLS / Segurança do banco

Atualizar as políticas de RLS de forma segura.

O acesso anônimo deverá permitir somente a visualização do pedido correspondente ao `secure_token`.

Não permitir:

- Alteração de pedido.
- Alteração de produtos.
- Alteração de preços.
- Alteração de quantidades.
- Exclusão de pedido.

A confirmação deverá acontecer exclusivamente através de uma função segura no backend/server.

---

# 25. Compatibilidade com o sistema atual

Reutilizar a estrutura existente sempre que possível:

- Clientes
- Usuários
- Produtos
- Pedidos
- Itens do pedido
- Endereços
- Pagamentos
- Status
- Autenticação

Não criar estruturas duplicadas sem necessidade.

---

# 26. REGRA FINAL

O sistema deverá permitir que um vendedor receba um pedido pelo WhatsApp e transforme esse pedido em uma solicitação de confirmação através de um link.

### Cliente já cadastrado:

**Vendedor cria pedido → envia link → cliente abre → faz login → confirma dados → escolhe Pix/Crédito/Débito → confirma**

### Cliente novo:

**Vendedor cria pedido → envia link → cliente abre → visualiza pedido → cria conta → preenche seus dados → escolhe Pix/Crédito/Débito → confirma**

O cliente novo **não precisa estar cadastrado antes do vendedor criar o pedido**.

O vendedor pode montar o pedido primeiro e o cliente completa seu próprio cadastro depois.

### E, principalmente:

**O Pedido por Link não pode interferir de nenhuma maneira negativa nos pedidos que já são realizados diretamente pelo site/catalogo.**

O fluxo atual deve permanecer funcionando exatamente como está.

O novo recurso deve ser implementado como uma nova opção, utilizando a estrutura existente de pedidos sempre que possível.