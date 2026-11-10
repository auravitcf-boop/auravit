# Editar pedido "Aguardando cliente" sem cliente escolhido

## Problema
Pedidos criados por link ainda não têm cliente (a cliente preenche os dados no link). Ao abrir **Editar**, o botão Salvar exige um cliente e mostra "Escolha o cliente do pedido".

## O que muda
- Ao editar um pedido com status **Aguardando cliente**, salvar passa a funcionar mesmo sem cliente escolhido.
- Nesse caso, salvamos só produtos, quantidades, desconto, cupom, frete, datas e observações. Nenhum cliente vazio é criado no cadastro.
- O pedido continua "Aguardando cliente" e o link continua válido para a cliente preencher os dados.
- Se você escolher um cliente nessa edição, ele é salvo normalmente, como hoje.
- Os outros pedidos continuam exigindo cliente.

## Detalhes técnicos
- `OrdersTab.tsx` `submit()`: calcular `pendingLink = mode === "edit" && initial?.status === "waiting_client" && !clientId`.
- Pular a validação de cliente quando `pendingLink`; pular `upsertClient` e enviar payload com `clientId: null`, nome/telefone vazios, mantendo `status: "waiting_client"`, `origin` original, `paymentMethod/installments` nulos.
- Verificar no painel: editar um pedido aguardando cliente, mudar quantidade e salvar.
