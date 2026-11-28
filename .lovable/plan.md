# Tipo de entrega nos pedidos + rotas só com motoboy

## O que muda para você

1. **Símbolo em cada pedido (Pedidos, grade e lista)**
   - Moto azul pequena = Motoboy.
   - Caminhão = Transportadora.
   - Sem tipo definido = selo discreto "A definir".
   - Fica ao lado do código/status, sem mexer no restante do cartão.

2. **Filtro por tipo de entrega**
   - Botões pequenos acima da lista: **Todos · Motoboy · Transportadora** (com contador).
   - Funciona junto com os filtros de status e a busca que já existem.
   - A escolha fica salva no aparelho.

3. **Rotas de motoboy**
   - Ao montar uma rota, a lista de pedidos para adicionar não mostra mais pedidos de transportadora.
   - Continuam aparecendo pedidos de motoboy e os ainda sem tipo definido (para não sumir pedido que você ainda vai decidir).

## Detalhes técnicos
- `OrdersTab.tsx`: ícone `Bike`/`Truck` (lucide) por `o.deliveryType` nos cartões de grade e lista; novo estado `deliveryFilter` ("all" | "motoboy" | "standard") aplicado no `filtered` useMemo, persistido em `auravit:orders-delivery-filter` com try/catch.
- `RoutesTab.tsx` (linha ~215): adicionar `o.deliveryType !== "standard"` ao filtro de pedidos elegíveis.
- Sem mudança no banco.
- Teste pequeno da regra de elegibilidade de rota (pedido de transportadora nunca entra).
