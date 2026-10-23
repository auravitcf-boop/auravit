# Cartões de produto: fundo branco e clique adiciona ao carrinho

## O que muda
- **Fundo:** remover o pontilhado que aparece atrás da foto e garantir que todo o cartão do produto seja branco sólido, sem mostrar o fundo da página.
- **Clique no produto:** tocar em qualquer parte do cartão adiciona a variação selecionada (Caixa ou Ampola) ao carrinho e abre o carrinho, igual ao botão "+". O cartão deixa de abrir a página do produto.
- Coração (favorito) e o seletor Caixa/Ampola continuam funcionando sem adicionar ao carrinho.
- Produto indisponível: o clique não faz nada (mostra aviso "Indisponível").

## Detalhes técnicos
- `src/components/catalog/ProductCard.tsx`: remover o `style` com `radial-gradient` da área da imagem; trocar o `<Link to="/produto/$id">` por um `div role="button"` com `onClick={add}` e suporte a teclado (Enter/Espaço); garantir fundo opaco (`bg-card` sem efeito de vidro).
- A página `/produto/$id` continua existindo para links diretos.
