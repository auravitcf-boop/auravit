## Carrinho: modelo Lista + total azul

Novo visual do carrinho lateral da loja, conforme a opção 2.

### O que muda
- **Topo:** título "Seu carrinho", um selo azul com a quantidade de itens e o X para fechar.
- **Produtos:** ficam em lista, sem cartões, separados por linhas finas. Cada linha mostra:
  - foto quadrada à esquerda;
  - nome do produto;
  - "Caixa · R$ X cada" ou "Ampola · R$ X cada";
  - botões − / + em pílula;
  - lixeira e valor total do item à direita.
- **Rodapé:** cartão azul com pontinhos e sem sombra, com "Total R$ …" e o botão branco "Finalizar pedido".
- O carrinho vazio, a remoção de itens, a alteração de quantidades e a ida para o checkout continuam funcionando igual.

### Detalhes técnicos
- Só `src/components/catalog/CartDrawer.tsx` muda, e apenas o visual: os dados do carrinho continuam os mesmos.
- O cartão do rodapé usa `brand-gradient` com `shadow-none` e o padrão de pontos já usado no site.
- Tudo com as cores do tema. Conferir no celular (390px) e no desktop.
