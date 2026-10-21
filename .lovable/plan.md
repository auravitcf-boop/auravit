# Separação visível só ao expandir o card

## Resultado
- O card do pedido volta a ficar compacto: cliente, status, total e data, sem a lista de produtos.
- Ao clicar na seta, o card expande e mostra primeiro o bloco **Separação** (produtos com quantidade e caixa/ampola, total de unidades, entrega e pagamento) e, abaixo, os detalhes que já existiam (descontos etc.).
- Clicar na seta de novo recolhe tudo.

## Detalhes técnicos
- `src/components/admin/OrdersTab.tsx`: mover o bloco "Separação" (hoje sempre renderizado no card) para dentro da condição `open`, logo antes de `OrderExpanded`.
