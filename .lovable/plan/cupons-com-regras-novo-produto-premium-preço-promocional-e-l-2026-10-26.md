# Cupons com regras, Novo produto premium, preço promocional e lucro congelado

## 1. Cupons: valor mínimo e tipo de entrega
- Dois campos novos no cupom:
  - **Valor mínimo da compra** (opcional). Exemplo: R$ 500,00. O mínimo conta só os produtos, sem o frete.
  - **Vale para**: Qualquer entrega · Só motoboy · Só transportadora.
- A lista de cupons mostra as regras de cada um (exemplo: "mín. R$ 500 · só transportadora").
- No checkout, o cliente vê uma mensagem clara quando não pode usar o cupom: "Este cupom vale para compras a partir de R$ 500,00" ou "Este cupom vale só para transportadora".
- O cupom é removido sozinho se o carrinho ficar abaixo do mínimo ou se a forma de entrega mudar.
- A mesma regra é conferida de novo quando o pedido é gravado, para não ser burlada.

## 2. Novo produto: visual "3 · Faixa azul" (escolhido)
- Faixa azul no topo, com a foto redonda (clique para adicionar) e o nome do produto.
- Blocos em grade logo abaixo:
  - **Preços**: Custo, Venda e Promocional. Aparece a margem e o lucro ao vivo, além da prévia "De R$ X por R$ Y −%".
  - **Ampola**: liga e desliga, com os próprios preços.
  - **Estoque**: disponibilidade e quantidade.
  - **Categoria e marca**.
  - **Configurações**: Visível na loja, Destaque e Ativo.
- Rodapé fixo com os botões Cancelar e Salvar produto.
- Todos os campos e funções de hoje continuam, inclusive o assistente de custo e a descrição. A mesma tela serve para Editar.
- No celular, os blocos ficam um embaixo do outro.

## 3. Preço promocional e "De X por X" na loja
- Se o produto tiver preço promocional, a loja mostra o preço normal riscado e o promocional em destaque, com o selo de desconto. Isso vale também para ampola.
- O cliente paga o preço promocional.
- Se o campo promocional ficar vazio, a loja mostra o preço normal, como hoje.

## 4. Lucro fixo no momento do pedido
- Hoje o lucro do painel é recalculado com o custo atual do produto. Por isso, mudar um preço muda o lucro de pedidos antigos.
- Passa a valer assim: cada item do pedido guarda o custo e o frete do produto no momento em que o pedido é criado. Depois disso, o lucro desse pedido nunca muda.
- Pedidos antigos recebem o custo atual uma única vez, ficam fixos a partir daí e não mudam mais.

## Detalhes técnicos
- Migração:
  - `coupons.min_subtotal`, `coupons.delivery_scope`, com `validate_coupon` e a validação em `create_order_with_items_impl` atualizadas.
  - `products.promo_price`, `products.ampoule_promo_price`.
  - `order_items.unit_cost`, `order_items.unit_shipping_cost`, preenchidos por trigger BEFORE INSERT a partir do produto/variante e com backfill dos pedidos atuais. No UPDATE, os valores só mudam se o produto ou a variante mudar.
  - `enforce_order_item_price` usa o preço promocional quando houver.
- O campo "preço de lista" já existe hoje, mas nunca era preenchido. A loja passa a usar o promocional como preço ativo e o preço de venda como o valor "De".
- `DashboardTab.profitOf` e o resumo de lucro em Pedidos passam a usar o custo guardado no item.
- Testes em `coupon.test.ts`: abaixo do mínimo, no limite exato, entrega errada, sem regra. Mais um teste de lucro que confirma que mudar o custo do produto não altera o pedido.
