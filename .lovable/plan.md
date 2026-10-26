# Lápis para editar o cliente rapidamente

## O que muda
- Um lápis pequeno aparece ao lado do nome do cliente, em dois lugares:
  - em cada cartão da busca de cliente (Novo pedido e Editar), como no seu print;
  - no cartão do cliente já selecionado no pedido.
- Tocar no lápis abre uma janela rápida "Editar cliente" com nome, WhatsApp, e-mail, CPF e endereço (CEP, rua, número, complemento, bairro, cidade e estado). A janela não fecha o pedido que está aberto.
- Salvar atualiza o cliente na hora. Os pedidos em aberto dele já recebem os novos dados, como hoje.
- Tocar no lápis não seleciona o cliente. Só o botão "Selecionar", ou o resto do cartão, seleciona.

## Detalhes técnicos
- Tirar o formulário do diálogo de `ClientsTab.tsx` para um componente compartilhado `ClientEditDialog` (mesmos campos e a mesma validação). `ClientsTab` passa a usá-lo, sem mudar o visual.
- `ClientSearchResults` recebe um `onEdit(c)` opcional e mostra o botão `Pencil` (`h-7 w-7`, `aria-label="Editar cliente"`, com `stopPropagation`).
- `OrdersTab` guarda o cliente em edição no estado e renderiza `ClientEditDialog` com `z-index` acima do diálogo do pedido. Depois de salvar, se esse cliente estiver selecionado, os campos do pedido são atualizados.
- Conferir com Playwright em 390px e 1280px.
