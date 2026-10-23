# Loja: cabeçalho em pílula + cartões de produto

## 1. Cabeçalho "Pílula flutuante" (escolhido)
- Barra branca arredondada, centralizada e "flutuando" no topo, com borda fina e sem sombra.
- Esquerda: logo atual da Auravit + nome.
- Centro: links "Loja" e "Minha conta" separados por divisórias finas (a área do admin continua no ícone de escudo, só para admin).
- Direita: botão azul "Carrinho · N", mostrando a quantidade de itens.
- No celular: a pílula ocupa quase toda a largura; os links viram ícones e o botão fica "Carrinho · N" compacto.
- Continua fixa no topo ao rolar.

## 2. Cartões de produto (já aprovado)
- Remover o pontilhado atrás da foto; cartão inteiro branco sólido.
- Tocar no cartão adiciona a variação escolhida (Caixa/Ampola) ao carrinho e abre o carrinho, em vez de abrir a página do produto. Coração e seletor Caixa/Ampola não adicionam.

## Detalhes técnicos
- `src/routes/index.tsx`: trocar o `<header>` com glass por um wrapper `sticky top-3` contendo uma `nav` `rounded-full border bg-card mx-auto max-w-4xl`; contador lido do `cartStorage` e atualizado pelo evento de carrinho existente.
- `src/components/catalog/ProductCard.tsx`: remover `style` radial-gradient; trocar `Link` por `div role="button"` com `onClick={add}` e Enter/Espaço.
