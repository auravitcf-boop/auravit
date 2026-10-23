# Tirar a sombra azul embaixo do Resumo do pedido

- No Novo pedido, o cartão azul "Resumo do pedido" perde a sombra/brilho azul embaixo. O resto fica igual.

## Detalhe técnico
- `src/components/admin/OrdersTab.tsx` linha 1225: remover a classe `shadow-[0_20px_50px_-20px_var(--primary)]`.
