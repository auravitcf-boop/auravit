# Pedidos: corrigir erro ao abrir pedido e organizar a tabela

## 1. Erro ao clicar no pedido
- A causa ainda não foi confirmada: o código da página de detalhes não mostra um erro óbvio, e não consegui entrar no painel aqui.
- Primeiro passo: entrar no preview com uma conta de administrador (vou pedir sua aprovação para usar uma das contas do site), clicar num pedido e ler o erro real.
- Corrigir a causa encontrada e conferir abrindo vários pedidos: entregues, por link, sem endereço e com cartão.
- Também proteger a página para que, se um dado estiver faltando, ela mostre "—" em vez de quebrar.

## 2. Espaçamentos da tabela
- **Ações sempre alinhadas:** cada ícone fica numa posição fixa (mensagem, menu, link, ver, editar, excluir). Quando o pedido não tem link, o espaço do ícone fica vazio, então as colunas não "pulam".
- Ícones com o mesmo tamanho e espaçamento entre eles; coluna de ações com largura fixa e alinhada à direita.
- Colunas com larguras definidas: código, cliente (nome cortado com "..." se for longo), status, valor alinhado à direita, data com mais espaço depois do valor.
- Linhas com a mesma altura e espaçamento interno nas laterais igual ao cabeçalho do grupo.
- No celular, os cartões compactos continuam como estão.

## Detalhes técnicos
- `OrdersTab.tsx`: `colgroup`/larguras fixas na tabela, `actions()` renderiza um espaço reservado (`invisible`) quando não há `secureToken`.
- `OrderDetailView.tsx` / rota `admin.pedidos_.$orderId.tsx`: corrigir o erro reproduzido; adicionar valores padrão para campos opcionais.
- Validar com Playwright logado.
