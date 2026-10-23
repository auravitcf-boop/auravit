# Novo pedido igual à imagem 1

Change only how the "Novo pedido" (and "Editar pedido") form looks. Fields, rules and saving stay the same.

## What changes

```text
+-----------------------------------------------------------------+
| Novo pedido                                              [X]    |
| Selecione os produtos, informe o cliente e finalize o pedido    |
|                                                                 |
| 1. Produtos                                  [Buscar produto]   |
| [tile][tile][tile][tile][tile][tile]  (one row, side scroll)    |
|                                                                 |
| 2. Cliente                                                      |
| [JS  Nome / CPF / Cliente desde | WhatsApp | Alterar cliente >] |
|                                                                 |
| 3. Entrega                     | 4. Pagamento                   |
| [Motoboy ✓][Transportadora]    | [Pix ✓][Cartão][Dinheiro]      |
| (fee + address below)          | (installments for card)        |
|                                                                 |
| [cart 3] 3 itens / Ver itens        Total R$ 42,70 [Salvar]     |
+-----------------------------------------------------------------+
```

- **No big boxes around each section.** Plain headings "1. Produtos", "2. Cliente"… directly on the page background, like the reference.
- **Product tiles:** compact cards with photo, small "Caixa"/"Ampola" badge in the corner, name, brand/code line, price and a round + button. Tiles in one horizontal row with sideways scroll on desktop (grid on mobile). Search moves to a small field at the right of the heading.
- **Cliente:** before choosing, a single search bar plus a small "+ Novo cadastro" link (form opens below only when tapped). After choosing, one wide card: initials, name, CPF, "Cliente desde mês/ano", WhatsApp with icon, and "Alterar cliente >".
- **Pedido por Link:** becomes a small toggle line under the client card instead of a full-width block.
- **Entrega and Pagamento side by side** on desktop (stacked on mobile). Smaller cards with icon, title, subtitle, blue border + check when chosen; "Mais rápido" tag on Motoboy, "Aprovação imediata" under Pix, "Até 12x" under Cartão, "Pagamento na entrega" under Dinheiro.
- Shipping fee, carrier, delivery address and installments appear right below their column, in compact inputs.
- **Window:** larger, almost full-screen, with the header and bottom bar kept; bottom bar keeps cart badge, "Ver itens", total and blue "Salvar pedido".

## Technical details
- Edit `src/components/admin/OrdersTab.tsx` (form dialog markup only, `Section` helper restyled to a heading) and `src/components/admin/orders/ProductCatalog.tsx` (tile style, horizontal row, badge).
- Keep all state, validation and save logic untouched; theme tokens only, no hex colors.
- Verify with Playwright on /admin/pedidos → Novo pedido at desktop and mobile widths, and create one test order end-to-end then delete it.
