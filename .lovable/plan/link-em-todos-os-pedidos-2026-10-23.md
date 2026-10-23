# Link em todos os pedidos

Hoje o símbolo de link só aparece em pedidos criados "por link". Pedidos feitos no admin ou pelo site ficam com um espaço vazio no lugar.

## O que muda
- O símbolo de link aparece em **todos** os pedidos da lista (computador e celular) e no detalhe do pedido.
- Tocar no símbolo copia o link público do pedido, como já acontece hoje.
- Pedidos antigos que ainda não têm link ganham um automaticamente; pedidos novos já nascem com link.

## Detalhes técnicos
- Migração: garantir default `gen_random_uuid()` no token de pedido e preencher os pedidos sem token.
- `OrdersTab.tsx` (`Actions`): remover a condição `o.origin === "link"`, mostrando o botão sempre que houver token.
- `OrderDetailView.tsx`: exibir "Copiar link" para qualquer pedido.
- O link continua lido via `get_order_by_token`, sem acesso público direto.
