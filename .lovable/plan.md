# Pedido "some" ao marcar como pago

## O que já foi conferido
- O pedido não é apagado nem muda de status: no banco, os pedidos marcados como pagos continuam "Confirmado", só com "pago" ligado.
- Ao recarregar a página Pedidos, todos os 67 pedidos voltam a aparecer, inclusive os pagos.
- Ou seja, o problema está só na tela: logo depois de salvar, a lista é recarregada e fica vazia ("0 no total" e "Pedido não encontrado") até a página ser recarregada.
- A causa exata dessa lista vazia ainda não foi confirmada; o primeiro passo é reproduzir.

## O que vou fazer
1. **Reproduzir** no painel conectado, ligando e desligando "Pedido já pago" num pedido de teste, e ver o que a recarga da lista recebe.
2. **Atualizar o pedido na hora, sem esvaziar a lista**: ao ligar/desligar o "pago", só aquele pedido muda na tela (selo PAGO aparece/some). Os demais pedidos continuam visíveis.
3. **Nunca trocar uma lista cheia por vazia durante a recarga**: se a recarga falhar ou voltar vazia por um instante, a tela mantém os pedidos que já estavam ali e tenta de novo.
4. **Detalhe do pedido**: enquanto a lista recarrega, mostrar o carregamento em vez de "Pedido não encontrado".
5. **Pago não é entregue**: confirmar que marcar como pago não muda o status, não move o pedido para "Entregues" e não o arquiva. O pedido continua no mesmo grupo do mês.
6. Testar ligar e desligar o "pago" e conferir que o pedido continua na lista e no detalhe.

## Detalhes técnicos
- `markPayment` em `useOrderOperationMutations` passa a fazer atualização otimista em `["orders"]` (setQueryData no item) com rollback em erro, e invalidação depois.
- `useOrders` mantém dados anteriores (`placeholderData: keepPreviousData`); se a recarga retornar `[]` com cache não vazio logo após mutação, investigar sessão/token no passo 1 e corrigir na origem.
- `OrdersTab`/`OrderDetailView`: mostrar "não encontrado" apenas quando a consulta terminou com sucesso e o id realmente não existe.
