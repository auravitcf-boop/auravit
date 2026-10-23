# Entrega desfeita volta a aparecer para o motoboy

## Causa (confirmada)
Quando todas as entregas de uma rota são marcadas como entregues, o sistema conclui a rota e a esconde do motoboy automaticamente. Ao desfazer uma entrega, a rota volta a "ativa", mas continua escondida — por isso o motoboy não a vê.

## Correção
- Ao desfazer uma entrega de uma rota concluída, a rota volta a ficar ativa **e visível** para o motoboy, com a entrega desfeita aberta para ser feita de novo.
- Rotas arquivadas continuam como estão (não reaparecem).

## Verificação
- Concluir todas as entregas de uma rota de teste, desfazer uma no painel e confirmar que a rota volta a aparecer no acesso do motoboy pelo telefone.

## Detalhes técnicos
- Migração alterando `public.sync_route_completion()`: no ramo de "não concluída", trocar `SET status = 'active'` por `SET status = 'active', released = true` quando `status = 'completed'`.
