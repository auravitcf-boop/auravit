# Tirar o pagamento em 2 formas + remover Dinheiro

## O que muda
- **Pagamento em 2 formas sai de tudo:** o campo "Parte no Pix (opcional)" deixa de aparecer em Novo pedido e Editar.
  - O resumo e o detalhe do pedido não mostram mais "R$ X no Cartão + R$ Y no Pix".
  - A rota do motoboy não mostra mais "Pagamento dividido". O QR Code Pix volta a usar o valor total.
- Cada pedido tem uma só forma de pagamento: **Pix** ou **Cartão**, com as parcelas, como era antes.
- **Dinheiro sai como opção** do painel, do link do pedido, do checkout e das rotas, como você pediu. O único pedido antigo que já está marcado como "dinheiro" continua aparecendo assim no histórico, só para leitura.

## Detalhes técnicos
- Remover o uso de `pixPart` em `OrdersTab.tsx`, `OrderSummaryDialog.tsx`, `OrderDetailView.tsx`, `StopCard.tsx`, `RoutesTab.tsx`, `services/db.ts`, `services/routes.ts` e `types/index.ts`.
- Apagar `src/utils/split-payment.ts` e o teste dele.
- Ao salvar um pedido, `payment_method_2`, `amount_2` e `installments_2` passam a ser gravados como nulos. As colunas ficam no banco, marcadas como "DEPRECATED" num comentário, sem perda de dados.
- Tirar `dinheiro` das opções de escolha (`PaymentMethod`) e manter só o rótulo de leitura.
- Conferir com Playwright o Novo pedido e a rota em 390px.
