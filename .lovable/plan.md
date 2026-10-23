# Pedidos — layout "Pastas do mês"

Vamos refazer a tela de Pedidos no /admin. O menu pílula e o tema escuro com o azul Auravit continuam como estão, assim como todas as ações dos pedidos (abrir, editar, link, resumo, status e excluir). Os avisos no modelo pílula ficam para depois.

## Topo
- Título "Pedidos", busca e o botão azul "Novo pedido".
- **Faixa azul do mês atual**: o valor total do mês em destaque, o selo "Mês atual" e números rápidos: pedidos, produtos (caixas e ampolas), clientes e a comparação com o mês anterior em %.

## Filtros
- Botões de status em fila: Todos, Aguardando cliente, Em andamento, Saiu para entrega, Entregue e Cancelado.
- Eles substituem a caixa "Todos os status".

## Meses em pastas
- Cada mês vira uma linha com:
  - uma pequena barra de pedidos por dia;
  - o número de pedidos;
  - o total do mês;
  - um círculo com a porcentagem de pedidos entregues.
- O mês atual já abre expandido e mostra os pedidos em cartões, em 3 colunas no computador e 1 no celular. Cada cartão mostra o código, a data, o cliente, os produtos, o valor, o status e o menu de 3 pontos.
- Os meses anteriores ficam fechados e abrem com a seta.
- Ao tocar num cartão, abre o detalhe do pedido, como hoje.

## Detalhes técnicos
- Refazer a lista em `OrdersTab.tsx`, com componentes novos em `src/components/admin/orders/` (`MonthHero`, `MonthFolder`, `OrderCard`). Reaproveitar o agrupamento por mês, os filtros, as `Actions` e a navegação que já existem.
- As barras por dia e o círculo usam SVG simples e são calculados a partir dos pedidos que já estão carregados, sem buscar mais dados.
- Usar apenas tokens do tema (`brand-gradient`, `glass-surface`), sem mudanças no banco.
- Verificar no navegador: filtrar, abrir e fechar meses, abrir um pedido e conferir a tela no celular.
