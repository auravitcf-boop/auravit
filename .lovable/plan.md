# Entregue automático pela transportadora, com uma mensagem só

## O que muda
- Quando o rastreio da transportadora mostrar que o pacote foi **entregue**, o pedido passa sozinho de "Despachado" para **"Entregue"** na tela de Pedidos.
- O cliente recebe **apenas uma** mensagem de entregue: a de "Entregue" do Modelo de Mensagens. A novidade de entrega do rastreio nunca é enviada.
- Pedidos de motoboy não mudam.

## Quando acontece
- Na verificação automática do rastreio (a cada 30 min) e também quando alguém abre a página de rastreio do pedido.
- Passa a verificar todos os pedidos despachados com código de rastreio (não só os com aviso ligado), até 45 dias.

## Detalhes técnicos
- `runTrackingUpdates` (`src/lib/whatsapp.server.ts`): incluir pedidos `status='dispatched'` com `tracking_code`; ao detectar `isDeliveredText`, não enviar a mensagem do rastreio; só gravar `whatsapp_rastreio_ultimo`, desligar o aviso e atualizar `status='delivered'` — o trigger existente envia a mensagem "Entregue" uma única vez (deduplicação por pedido+status).
- Mesma lógica na consulta da página `/rastreio` (`tracking.functions.ts`), via helper compartilhado `markDeliveredFromCarrier(admin, orderId)`.
- Teste em `src/utils/tracking.test.ts`: evento entregue gera status delivered e não gera mensagem de rastreio.
