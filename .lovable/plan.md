# Novo pedido: fotos em quadros brancos + faixas azuis sem sombra

## 1. Produtos no modelo "Fotos em quadros brancos"
- Cada produto vira um quadrado com fundo **branco** de ponta a ponta. A foto fica inteira dentro dele, sem nome e sem fornecedor embaixo.
- Os quadrados ficam um ao lado do outro, do mesmo tamanho e alinhados, com rolagem para o lado quando houver muitos.
- O produto selecionado ganha borda azul e um selo azul com a quantidade no canto.
- Ao clicar na foto, abre o balão com nome, fornecedor e as opções Caixa e Ampola com o preço, como já funciona hoje.

## 2. Sem sombra nas faixas azuis
Tirar a sombra/brilho azul que aparece embaixo das faixas azuis do admin: a faixa do mês em Pedidos (a do seu print), a faixa "Hoje" e o cartão de resumo em Rotas de Entrega, e o ícone azul do caminhão. Fica só a faixa azul, limpa.

## Detalhes técnicos
- `ProductRowList.tsx`: o gatilho passa a ser `aspect-square w-[150px] rounded-2xl bg-card-foreground/0` com uma camada interna branca (novo token `--tile` em `styles.css`, branco, para não usar cor fixa no componente), imagem `object-contain p-2`, borda `border-2` (`border-primary` quando selecionado, `border-transparent` nos outros) e o selo de contagem mantido.
- Remover `shadow-*`/`shadow-primary/*` dos elementos `brand-gradient` em `MonthViews.tsx` (linha 18) e `RoutesTab.tsx` (linhas 276, 300 e 393).
