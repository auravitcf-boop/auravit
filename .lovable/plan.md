# Entregue automático pela transportadora, com uma mensagem só

## O que muda
- Quando o rastreio da transportadora mostrar que o pacote foi **entregue**, o pedido passa sozinho de "Despachado" para **"Entregue"** na tela de Pedidos.
- O cliente recebe **apenas uma** mensagem de entregue:
  - Se o aviso do rastreio estiver ligado no pedido, vai só a mensagem do rastreio ("Pedido entregue…"); a mensagem automática de status "Entregue" não é enviada.
  - Se o aviso do rastreio estiver desligado, vai só a mensagem de status "Entregue" (a do Modelo de Mensagens).
- Pedidos de motoboy não mudam.

## Quando acontece
- Na verificação automática do rastreio (a cada 30 min) e também quando alguém abre a página de rastreio do pedido.
- Passa a verificar todos os pedidos despachados com código de rastreio (não só os com aviso ligado), até 45 dias.

## Detalhes técnicos
- `runTrackingUpdates` (`src/lib/whatsapp.server.ts`): incluir pedidos `status='dispatched'` com `tracking_code`; ao detectar `isDeliveredText`, se o aviso do rastreio foi enviado, registrar antes a linha de deduplicação em `whatsapp_notifications` (order_id, status `delivered`) e depois atualizar `status='delivered'` — o trigger/webhook vê a linha existente e não envia de novo.
- Mesma lógica na consulta da página `/rastreio` (`tracking.functions.ts`), via helper compartilhado `markDeliveredFromCarrier(admin, orderId, skipStatusMsg)`.
- Teste em `src/utils/tracking.test.ts`: evento entregue gera status delivered e marca para pular a 2ª mensagem.
