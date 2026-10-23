## Nome de pedidos por link sem cliente

Hoje aparece "Pedido #876C6BCD · aguardando cliente", com um código diferente do código oficial do pedido (#AV876C6B).

### O que muda
- Enquanto o cliente não preenche os dados, o nome exibido passa a ser apenas **"Aguardando cliente"**, sem repetir código — o código oficial #AV876C6B já aparece ao lado/abaixo em todas as listas.
- Vale para Pedidos, detalhe do pedido, Rotas, resumo do pedido e Dashboard (todos usam o mesmo ajuste).

### Detalhes técnicos
- `src/utils/format.ts` `orderDisplayName`: fallback vira `"Aguardando cliente"`.
- Mover o `orderCode` (`#AV` + 6 primeiros caracteres) para `format.ts` e reutilizar em `OrderDetailView.tsx` e `OrderSummaryDialog.tsx`, garantindo um único formato de código.
