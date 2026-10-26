# Marcar pedido como já pago (só no admin)

## Como fica (igual à prévia)
- **Admin, no detalhe e na edição do pedido:** um botão "Pedido já pago", com a frase "O entregador não verá o valor nem a cobrança".
  - Ligado, o pedido ganha o selo verde **PAGO**, também na lista de pedidos.
  - Só o admin pode ligar ou desligar.
- **Rotas (entregador):** na parada de um pedido pago, no lugar do valor, do Pix/Cartão, das parcelas e do QR Code, aparece só a faixa verde "Pedido já pago — não cobrar".
  - O entregador continua com WhatsApp, Maps e "Marcar como entregue".
  - O valor não é enviado para o celular do entregador, então não dá para vê-lo nem por fora da tela.
  - O total "A receber" da rota não soma os pedidos pagos.
- Se o admin marcar como pago depois que a rota já foi criada, a parada se atualiza sozinha.

## Detalhes técnicos
- Usar a coluna existente `orders.payment_received` como "já pago" (com `paid_at = now()` ao ligar).
- Migração:
  - `delivery_route_stops.prepaid boolean default false`;
  - gatilho em `orders` que copia `payment_received` para as paradas do pedido;
  - gatilho que impede quem não é admin de mudar `payment_received`;
  - `get_route_by_token` (e a leitura de rotas do entregador) devolve `amount = null` e sem pagamento quando `prepaid`;
  - `stop_payment_by_token` recusa mudanças em parada paga.
- Frontend:
  - interruptor em `OrderDetailView.tsx` e em `OrdersTab.tsx` (formulário), selo na lista;
  - `RouteStop.prepaid` em `services/routes.ts`;
  - `StopCard.tsx` com a faixa verde e sem valores;
  - total "A receber" em `rotas.tsx` sem as paradas pagas;
  - `RoutesTab` copia `prepaid` ao criar paradas.
- Conferir com Playwright o admin e uma rota em 390px.
