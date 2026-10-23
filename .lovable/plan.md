# Produtos em Novo pedido: fotos redondas lado a lado

Veja a imagem de referência antes de aprovar.

## O que muda
- A lista de produtos vira uma única linha horizontal de fotos redondas, com o nome embaixo. Se houver muitos produtos, a linha rola para o lado.
- Somem os botões Caixa/Ampola que ficavam em cada linha.
- Ao clicar numa foto, ela ganha um anel azul e abre um pequeno balão com:
  - Caixa + preço + botão "+"
  - Ampola + preço + botão "+" (só aparece se o produto vende ampola)
- Cada "+" adiciona ao pedido, como hoje (as quantidades se somam).
- Produto já no carrinho mostra um pequeno número sobre a foto.

## Detalhes técnicos
- Alterar somente `src/components/admin/orders/ProductCatalog.tsx`: grade horizontal com `overflow-x-auto`, botão circular com `Popover` contendo as opções Caixa/Ampola, reaproveitando a função de adicionar existente.
- Usar apenas tokens de tema; nenhum outro comportamento muda.
