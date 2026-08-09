# Caixa como padrão, ampola como opcional

Hoje o produto é cadastrado com o preço da **ampola** como valor principal e a **caixa** como extra opcional. Isso não bate com a operação real: tudo é vendido por caixa, e a ampola só existe quando abrimos uma caixa.

Confirmado no banco: dos 9 produtos, apenas 2 (T.G 15mg e Tirzec 15mg) têm variação de caixa cadastrada. Nos outros 7 (Botox Dysport, peptídeos, retatrutidas, Lipoless), o valor gravado no campo "principal" já é o valor de caixa — ou seja, hoje esses produtos aparecem no site rotulados como "Ampola" com preço de caixa.

## O que muda

1. **Caixa passa a ser o valor principal e obrigatório** de todo produto (venda, promocional, custo, frete, margem).
2. **Ampola passa a ser a variação opcional**, ativada por um botão no formulário, só para produtos que realmente fracionamos.
3. **No site** (catálogo, página do produto, carrinho, checkout, pedidos no admin) a opção padrão selecionada passa a ser **Caixa**; "Ampola" só aparece quando cadastrada, sem mais o rótulo "Ampola" em produto que só tem caixa.
4. **Correção dos dados existentes**: nos 2 produtos com caixa cadastrada, os valores de caixa (R$ 990 venda / custo 620 e 650) viram os valores principais, e os valores atuais de ampola (R$ 300 / custo 155 e 162,50) passam para a variação ampola. Os outros 7 produtos ficam como estão, já corretos como caixa.

## Formulário de novo produto refeito

Layout em passos, mais limpo e prático:

```text
01  Identificação      nome, categoria, subcategoria, marca, descrição, imagem
02  Preço da caixa     custo · frete · venda · promocional  → lucro e margem ao vivo
                       (assistente de custos por encomenda ou por caixa)
03  Ampola (opcional)  [alternador]  ampolas por caixa
                       custo/frete calculados automaticamente a partir da caixa
                       venda por ampola (sugestão automática, editável) · promocional
                       → lucro e margem da ampola
04  Estoque            pronta entrega / encomenda · quantidade
05  Visibilidade       disponível · destaque · público
```

Melhorias práticas: resumo fixo no rodapé do formulário com preço de caixa, margem e status; campos de dinheiro com máscara em R$; validação impedindo salvar sem preço de caixa; ao ativar a ampola, custo e frete por ampola já vêm rateados pela quantidade de ampolas por caixa.

## Detalhes técnicos

- Migração no banco: renomear `box_price`, `box_cost_price`, `box_shipping_cost`, `box_list_price` para `ampoule_*`; `units_per_box` continua sendo "ampolas por caixa". Troca de valores apenas nos 2 produtos que hoje têm caixa, para que `price` passe a ser o preço da caixa.
- Atualizar a função `enforce_order_item_price`: variação `unit` (ampola) usa `ampoule_price`, variação `box` (padrão) usa `price`. Os 2 itens de pedido históricos com variação `unit` continuam corretos (eram ampolas de fato).
- `src/types/index.ts`: campos renomeados (`ampoulePrice`, `ampouleCostPrice`, ...), `hasBoxVariant` vira `hasAmpouleVariant`, lucro/margem base calculados sobre a caixa.
- `src/services/db.ts`: mapeamento das novas colunas.
- Variação padrão `"box"` em `ProductCard.tsx`, `produto.$id.tsx`, `CartDrawer.tsx`, `checkout.tsx`, `OrdersTab.tsx`; ampola aparece só quando existir.
- `ProductsTab.tsx` reescrito no novo layout, com `CostAssistant` ajustado para partir do custo da caixa.
