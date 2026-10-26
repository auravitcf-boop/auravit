# Novo produto: duas colunas encaixadas

Opção escolhida: **2 · Duas colunas encaixadas**.

## O que muda
- **Coluna da esquerda:** Preços e, logo abaixo, Estoque.
- **Coluna da direita:** Ampola, depois Categoria e marca, depois Descrição.
- Cada cartão ocupa só a altura do próprio conteúdo. Ampola desligada fica baixinha, e o cartão de baixo sobe, sem buraco.
- No Estoque, os três campos ficam um embaixo do outro, como na imagem, para preencher a coluna.
- Configurações continua no fim, em largura total.
- No celular continua tudo empilhado numa coluna só.
- Vale para Novo produto e Editar, que usam a mesma tela.
- Nenhum campo, preço ou regra muda.

## Detalhes técnicos
- `ProductsTab.tsx`: trocar a grade única (que estica as linhas) por duas `div` em coluna (`flex flex-col gap-4`) dentro de `lg:grid-cols-[1.4fr_1fr] items-start`. Descrição deixa de usar `lg:col-span-2` e vai para a coluna direita. Configurações fica abaixo, em largura total.
- Estoque: grade interna `grid-cols-1`. Conferir com Playwright em 1280 e 390 px.
