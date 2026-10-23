# Dashboard igual à imagem escolhida

## O que muda
1. **Seletor de mês** no alto, à direita do título (ícone de calendário + "Outubro 2026" + seta). Abre a lista de meses que têm pedidos; todos os números, o gráfico e as comparações passam a usar o mês escolhido. Começa no mês atual.
2. **"Precisa da sua atenção" colorido:** cada aviso ganha um quadrado de cor cheia com ícone claro — azul para follow-ups, amarelo para aguardando cliente, vermelho para estoque baixo — como na imagem 1.
3. **Últimos pedidos em tabela:** colunas #Pedido, Cliente, Data, Status (selo verde com pontinho) e Valor, linhas simples sem as bolinhas de iniciais. Mostra os 5 mais recentes do mês escolhido; tocar abre o pedido. "Ver todos" continua.

Os cartões de resumo, o gráfico e o restante ficam como estão.

## Detalhes técnicos
- `DashboardTab.tsx`: estado `selected {y,m}`; trocar `now` por ele; Select do shadcn com meses derivados de `orders`.
- `AttentionCard`: `tone` passa a `bg-primary text-primary-foreground` / `bg-warning text-warning-foreground` / `bg-destructive text-destructive-foreground` (tokens; adicionar `--warning-foreground` se faltar).
- Lista recente vira `<table>` com código `#AV…` (`orderCode`), data `dd/mm/aaaa`, pill com ponto.
