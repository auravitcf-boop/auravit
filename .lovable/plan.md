# Plan: 2 produtos por linha no catálogo mobile

## Objetivo
Ajustar o grid do catálogo na homepage para exibir 2 produtos por linha em telas mobile, mantendo o layout atual em tablets e desktops.

## Escopo
- Apenas `src/routes/index.tsx`, na seção do catálogo.
- Nenhuma mudança de estado, lógica de negócio ou backend.

## O que será feito
1. Alterar a classe do grid de produtos de:
   ```
   mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4
   ```
   para:
   ```
   mt-6 grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4
   ```
2. Reduzir levemente o espaçamento entre cards no mobile (`gap-3`) para melhor aproveitamento da tela, mantendo `gap-4` a partir de `sm`.

## Validação
- Verificar build após a alteração.
- Confirmar visualmente em viewport mobile (390px) que os cards aparecem em 2 colunas sem overflow horizontal.