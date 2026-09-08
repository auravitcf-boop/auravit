# Checkout: campos obrigatórios e botão "Finalizar pelo WhatsApp"

## 1. Campos obrigatórios com aviso claro

**Etapa "Seus dados"** — Nome completo, E-mail, Telefone e CPF passam a ser obrigatórios de forma explícita:

- Marca visual de obrigatório no rótulo (asterisco) e "Opcional" apenas em Complemento e Ponto de referência.
- Ao clicar em **Continuar** com algo faltando: o campo fica em vermelho, com mensagem específica ("Informe seu nome completo", "Informe seu e-mail", "Informe seu telefone", "Informe seu CPF") e um aviso no topo do passo: "Preencha os campos obrigatórios para continuar".
- A tela rola até o primeiro campo com problema e o foca.
- Mensagens diferentes para campo vazio e para valor inválido (ex.: e-mail sem @, CPF inválido).

**Etapa "Endereço de entrega"** — CEP, Rua/Logradouro, Número, Bairro, Cidade e Estado obrigatórios, com o mesmo comportamento. Complemento e Ponto de referência continuam opcionais.

## 2. Botão "Finalizar pelo WhatsApp" não funciona

Diagnóstico a partir do código atual do checkout:

1. O WhatsApp é aberto com `window.open` **depois** de várias chamadas ao servidor (salvar cliente e criar o pedido). Nesse ponto o navegador não considera mais um clique do usuário e bloqueia a nova aba — o botão "não faz nada".
2. Quando a validação final falha, a função simplesmente para, sem nenhuma mensagem na tela.
3. As mensagens de erro do checkout usam um sistema de avisos que está oculto na tela, então falhas ao salvar o pedido também ficam invisíveis.

Correções:

- Abrir a aba do WhatsApp no instante do clique e apenas carregar a mensagem nela quando o pedido terminar de ser criado; se a aba for bloqueada, mostrar um botão "Abrir WhatsApp" na própria tela como alternativa.
- Se algo na revisão estiver inválido, voltar automaticamente para a etapa correspondente e mostrar o aviso, em vez de ficar em silêncio.
- Exibir uma mensagem visível quando a criação do pedido falhar, com o motivo resumido, e manter o botão utilizável para nova tentativa.
- Confirmar a causa real com um teste do fluxo completo (login, carrinho, finalização) antes de encerrar; se o erro vier do banco de dados em vez do bloqueio de aba, corrigir esse ponto também.

## Detalhes técnicos

- Arquivo principal: `src/routes/checkout.tsx` (`validateStep`, `submit`, `openWhatsApp`, `Field`, `StepActions`).
- Validação por etapa reescrita para distinguir "vazio" de "inválido", devolvendo o id do primeiro campo com erro para foco/scroll.
- `openWhatsApp`: abrir `window.open("", "_blank")` no handler do clique e depois atribuir `win.location.href = url`; fallback com link visível quando `win` for `null`.
- Erros de `ensureMyClient` / `updateMyClient` / `createOrder` passam a alimentar um estado `submitError` renderizado no passo 4 (além do toast atual).
- Nenhuma mudança em cálculo de frete, parcelas, template de WhatsApp ou schema do banco.
