# Plano: 2 produtos por linha no catálogo mobile

## Objetivo
Alterar o grid do catálogo na homepage para exibir **2 produtos por linha em telas mobile**, mantendo a responsividade e a estética atual.

## Alterações previstas

1. **Grid do catálogo (`src/routes/index.tsx`)**
   - Mudar o grid de `grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4` para `grid grid-cols-2 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4` (ou similar).
   - Reduzir levemente o gap no mobile (`gap-3`) para otimizar o espaço.

2. **Ajustes no card de produto (`src/components/catalog/ProductCard.tsx`)**
   - Reduzir padding interno no mobile (`p-2` vs `sm:p-3.5`).
   - Ajustar tamanhos de fonte e espaçamentos para cards mais estreitos:
     - título: `text-[13px]` no mobile, mantendo `sm:text-[15px]`.
     - preço: `text-[15px]` no mobile, mantendo `sm:text-[20px]`.
     - botão CTA: altura `h-9` no mobile, texto `text-[11px]`.
   - Garantir que o botão de favorito e as badges não quebrem o layout em larguras pequenas.

3. **Skeleton de carregamento (`src/components/catalog/ProductCardSkeleton.tsx`)**
   - Verificar se o skeleton reflete o novo grid de 2 colunas e ajustar se necessário.

## Critérios de aceitação
- Em viewports ≤ 640px, o catálogo mostra exatamente 2 cards por linha.
- Os cards permanecem legíveis e bem alinhados.
- Nenhum estouro horizontal ou quebra de layout.
- Temas claro/escuro e identidade visual preservados.
