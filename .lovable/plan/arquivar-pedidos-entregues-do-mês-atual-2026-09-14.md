# Arquivar pedidos entregues do mês atual

## Objetivo
Organizar a lista de Pedidos para que os pedidos já entregues no mês atual não ocupem a área principal de trabalho.

## Alterações
- Manter os pedidos do mês atual que ainda estão em andamento na seção aberta **“Mês atual”**.
- Criar, logo abaixo, uma seção recolhida com seta chamada **“Entregues · mês atual”** para os pedidos do mês atual com status **Entregue**.
- Manter os meses anteriores nas seções recolhidas **“Arquivo · mês/ano”**, como já funciona hoje.
- Exibir em cada seção sua própria quantidade de pedidos e o valor total correspondente.
- Respeitar normalmente a busca e os filtros de status; ao selecionar **Entregue**, a seção de entregues continuará disponível.

## Regra funcional
O arquivamento será apenas visual e automático: o status e os dados do pedido não serão alterados no banco. Se um pedido deixar de estar como **Entregue**, ele volta para a área principal do mês atual.

## Validação
- Conferir a visualização com pedidos atuais entregues e em andamento.
- Conferir busca e filtro **Entregue**.
- Conferir que os arquivos dos meses anteriores continuam recolhidos e sem mudanças.
