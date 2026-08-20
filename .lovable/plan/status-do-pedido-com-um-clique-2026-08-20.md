# Status do pedido com um clique

Hoje, na lista de Pedidos do admin, o status é apenas uma etiqueta visual (`StatusBadge`) e só pode ser alterado abrindo o formulário de edição. A alteração rápida já existe em Operação do Dia (botão de avançar status), mas não na lista de Pedidos.

## O que muda

- A etiqueta de status em cada card de pedido vira um botão clicável.
- Ao clicar, abre um menu compacto (mesmo visual Charcoal Dark) com os cinco status:
  Pendente, Confirmado, Saiu para entrega, Entregue, Cancelado.
- Escolher um status salva na hora, com o status atual marcado e desabilitado.
- Enquanto salva, a etiqueta fica em estado de carregando; se der erro, volta ao valor anterior.
- Nada mais muda: edição completa, exclusão, mensagens de WhatsApp e filtros continuam iguais.

## Onde aparece

- Lista de Pedidos (`/admin/pedidos`) — cards agrupados por semana.
- Painel/Dashboard, onde a mesma etiqueta aparece nos pedidos recentes, ganha o mesmo comportamento.

## Detalhes técnicos

- Criar `OrderStatusPicker` (novo componente em `src/components/admin/`) que envolve `StatusBadge` em um `Popover` com a lista de `STATUSES` (`pending, confirmed, delivering, delivered, cancelled`) e rótulos de `ORDER_STATUS_LABEL`.
- Usar a mutação já existente `useOrderMutations().setStatus` (`updateOrderStatus` em `src/services/db.ts`), que já invalida a query de pedidos — sem mudanças de banco nem de RLS.
- Substituir o uso direto de `StatusBadge` por `OrderStatusPicker` em `OrdersTab.tsx` (card) e `DashboardTab.tsx` (pedidos recentes); o `StatusBadge` permanece como está para usos somente-leitura.
- O clique no seletor não deve expandir/recolher o card (parar a propagação do evento).
