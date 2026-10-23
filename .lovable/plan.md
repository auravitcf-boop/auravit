# Banner da loja no estilo do painel "Olá!"

## O que muda
- O banner azul da página inicial passa a seguir o painel do login: textura de pontinhos, quadrado de vidro decorativo, traço curvo branco sob o título, texto alinhado à esquerda.
- No computador: texto à esquerda, boneca nova à direita. No celular: texto em cima, boneca menor embaixo.
- Mesmos textos e botão "Ver catálogo" (nada de informação nova).

## Nova pose da boneca
- Mesma menina (cabelo castanho com mechas caramelo, pele morena dourada, brincos de argola, colar de moeda, top creme, jeans, tênis branco e azul).
- Nova posição: em pé, de meio corpo, segurando o celular e apontando/sorrindo, com fundo transparente.
- Criada a partir da imagem atual para manter as mesmas características.

## Detalhes técnicos
- Gerar `src/assets/hero-girl-standing.png` via edição da imagem `login-hero-girl.png` (transparente).
- Editar o banner em `src/routes/index.tsx` reutilizando as classes `brand-gradient`, `promo-grain` e o SVG do traço do `AuthPromo`.
- Imagem com `loading="eager"` e tamanho definido para não atrasar o carregamento.
