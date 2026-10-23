# Dashboard "Central de atenção"

Rebuild the admin Dashboard on the chosen layout, with only real data (no invented metrics such as conversion rate). Current month only; dark admin theme and blue accent are kept.

## Layout (desktop)

```text
+---------------------------------------------+----------------------------+
| Olá · Dashboard · subtitle    [Mês atual]   | Central de atenção         |
| [Receita bruta] [Lucro entregue] [Pedidos]  |  Precisa da sua atenção    |
|  each with trend vs. previous month + mini  |   - Follow-ups pendentes   |
|  line chart                                 |   - Aguardando cliente     |
| Receita diária (area chart, days of month)  |   - Estoque baixo          |
| [Ticket médio][Clientes únicos][Produtos    |  Últimos pedidos (5)       |
|  vendidos][Novos clientes]                  |   cliente, data, status,   |
|                                             |   valor · Ver todos        |
+---------------------------------------------+----------------------------+
```

Mobile: one column; attention list appears right after the KPIs.

## Content
- KPIs: gross revenue, delivered profit, orders of the month; trend in % against the previous month (hidden when last month is zero) and a small daily line.
- Daily revenue chart for the current month (cancelled orders excluded).
- Bottom stats: average ticket, unique clients who bought, products sold (units), new clients.
- Attention cards, each clickable to its page: follow-ups due/overdue → Follow-ups; orders "Aguardando cliente" → Pedidos; products with low stock → Produtos. When nothing is pending, show an "Tudo em dia" card.
- Latest orders: 5 most recent, initials, name, date, green/colored status pill, value; "Ver todos" → Pedidos. Clicking a row opens the order detail.
- Removed from the dashboard: the separate "Produtos ativos / Resultado" strip, Categorias block, and Total de clientes block (their info lives in the new stats).

## Technical details
- Rewrite `src/components/admin/DashboardTab.tsx`; reuse `useProducts/useClients/useOrders`, `followUpStatus`, `brl`, `formatDate`.
- Charts with lightweight inline SVG (no new dependency) to keep the page fast.
- Replace hardcoded hex colors with `success`/`warning`/`destructive` theme tokens.
- Low stock threshold: existing product stock field, ≤ 3 units (shown as hint on the card).
- Verify with Playwright on /admin (desktop and mobile widths).
