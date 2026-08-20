# Contador de itens no ícone do carrinho

Hoje o botão "Carrinho" da página inicial (catálogo) não mostra nenhuma quantidade. Só a página de produto tem um contador, e ele é atualizado por um listener próprio.

## O que será feito

- Adicionar um selo (badge) circular no canto superior direito do ícone do carrinho no cabeçalho do catálogo, mostrando a soma das quantidades de todos os itens.
- O selo aparece apenas quando há itens; acima de 99 mostra "99+".
- Atualização automática e imediata ao adicionar um produto (catálogo ou página do produto), ao alterar quantidade e ao remover itens no carrinho lateral — inclusive quando a mudança vem de outra aba do navegador.
- Selo com leve animação de destaque quando o número muda, para dar retorno visual ao clicar em "Adicionar".
- Acessibilidade: o botão passa a anunciar "Abrir carrinho — N itens".

## Detalhes técnicos

- Usar o hook já existente `useCartCount` (`src/hooks/useCart.ts`), que lê o carrinho via `useSyncExternalStore` e escuta o evento disparado por `cartStorage.set` mais o evento `storage` — isso garante a reatividade sem novos listeners.
- `src/routes/index.tsx`: consumir `useCartCount()` e renderizar o badge no botão do carrinho.
- `src/routes/produto.$id.tsx`: substituir o `useState` + `useEffect` manual pelo mesmo `useCartCount()`, mantendo o badge atual, para que as duas telas usem a mesma fonte de verdade.
- Sem mudanças em armazenamento, lógica de preços ou checkout; nada afeta `/admin` e `/rotas`.
