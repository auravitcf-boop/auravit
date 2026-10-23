## Faixa azul "Hoje" sem sombra

A faixa azul "Hoje · Resumo das rotas de entrega" em Rotas tem um brilho azul embaixo. Ele vem do estilo azul padrão, que vem com um brilho embutido.

### O que muda
- A faixa "Hoje" fica sem nenhuma sombra ou brilho no fundo, só o azul com os pontinhos.
- A mesma correção vale para as outras faixas e cartões azuis grandes do admin que usam esse estilo (por exemplo, a faixa do mês em Pedidos e o cartão "A receber"), para não precisar pedir de novo em cada um.
- Os botões azuis continuam iguais.

### Detalhes técnicos
- `src/styles.css`: o utilitário `brand-gradient` aplica `box-shadow: var(--brand-glow)` (e uma sombra mais forte no hover). Criar uma variante sem sombra (ou adicionar `shadow-none` / `box-shadow: none`) para as superfícies grandes do admin.
- Aplicar na `<section>` da faixa "Hoje` em `RoutesTab.tsx` e nas outras faixas grandes com `brand-gradient` em `src/components/admin` (encontrar com `rg brand-gradient`), sem mexer nos botões.
- Conferir com Playwright em /admin/rotas que não sobra sombra embaixo da faixa.
