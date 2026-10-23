# Detalhes do pedido: sem checklist e com nome do motoboy

## O que muda
- Remover o bloco "Checklist de separação" da página de detalhes do pedido.
- No cartão Entrega, quando for Motoboy, mostrar ao lado o nome do entregador da rota de entrega que contém o pedido (ex.: "Motoboy · João"). Sem rota, fica só "Motoboy".

## Detalhes técnicos
- `OrderDetailView.tsx`: apagar o Card do checklist (e estado/imports que sobrarem).
- Buscar a parada em `delivery_route_stops` pelo `order_id`, juntando `delivery_routes` → `deliverers.name` (rota mais recente); usar `orders.deliverer_id` como alternativa.
