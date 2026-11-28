# Filtro de entrega na barra de status (só símbolos)

## O que muda
- Os símbolos de moto e caminhão (e o selo "A definir") saem dos pedidos.
- A segunda linha de filtros (Todos · Motoboy · Transportadora) sai.
- No fim da barra de status, depois de um divisor fino, entram dois botões só com símbolo e contador: moto (Motoboy) e caminhão (Transportadora). Passando o mouse aparece o nome.
- Clicar ativa o filtro (fica azul). Clicar de novo volta para todos. Funciona junto com o status e a busca, e a escolha continua salva no aparelho.
- A regra das rotas não muda: pedidos de transportadora continuam fora das rotas de motoboy.

## Detalhes técnicos
- `OrdersTab.tsx`: remover o `DeliveryIcon` dos dois cartões e o `DeliveryFilterBar`. Em `StatusFilterMain`, adicionar um separador e dois botões de ícone (`Bike`/`Truck`) com `title`/`aria-label`, `CountBadge` e toggle do estado `delivery` atual, passado por props.
