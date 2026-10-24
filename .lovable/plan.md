# Corrigir "Últimos pedidos" cortado no celular

## Problema
No painel (admin), a lista "Últimos pedidos" é uma tabela larga; no celular a coluna de valor (R$) fica cortada à direita.

## Solução
- Celular: trocar a tabela por cartões empilhados, um por pedido:
  - Linha 1: código (#AV…) + valor à direita (nunca encolhe)
  - Linha 2: nome do cliente (cortado com "…" se longo) + status
  - Linha 3: data em texto pequeno
- Tablet/computador: manter a tabela atual.
- Prevenção: o container da tabela ganha rolagem lateral interna como proteção, para nunca cortar caso algo fique largo.
- Rever os KPIs e o gráfico do mesmo painel em 360 px para garantir que nada passe da borda.

## Verificação
Screenshot em 360 e 390 px com sessão admin, conferindo que valores aparecem inteiros.

## Detalhes técnicos
- `DashboardTab.tsx`: `<table>` com `hidden sm:table` dentro de `overflow-x-auto`; lista `sm:hidden` com `grid-cols-[minmax(0,1fr)_auto]`, `min-w-0`, `truncate`, `shrink-0`.
