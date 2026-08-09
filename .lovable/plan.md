# Redesign do catálogo — "Apothecary Premium"

Refaz visualmente a página do catálogo (`/`) na direção escolhida: fundo papel off-white, tinta preta rica, azul Auravit como único acento, títulos em Space Grotesk e texto em DM Sans, com filtros na lateral esquerda e grade de produtos.

## O que muda

**Cabeçalho da página**
- Sai o bloco azul em gradiente. Entra um cabeçalho editorial: breadcrumb em maiúsculas finas, título "Catálogo" grande em Space Grotesk, subtítulo curto e, à direita, o contador de resultados e o seletor "Ordenar por" separados por uma linha vertical fina.

**Filtros (lateral esquerda)**
- Sem caixa/cartão: grupos tipográficos ("CATEGORIAS", "MARCAS", "DISPONIBILIDADE") com rótulo em maiúsculas espaçadas.
- Categorias como lista de links com contagem à direita; a ativa fica em azul com sublinhado.
- Marcas e disponibilidade com caixas de seleção quadradas de traço fino.
- Coluna fica fixa (sticky) ao rolar e vira um painel recolhível no mobile.

**Barra de ferramentas**
- Simplificada: intervalo exibido + "Ordenar por" + itens por página, sem cartão, apenas uma linha divisória.

**Seções por categoria**
- Título da seção em Space Grotesk sobre linha divisória, com "Ver mais" em azul à direita.

**Cards de produto**
- Sem borda arredondada nem sombra: imagem em bloco 3:4 sobre tom papel, com leve zoom no hover.
- Selo "Destaque"/desconto em etiqueta branca no canto superior esquerdo; coração de favorito em botão branco no canto superior direito.
- Abaixo da imagem: marca em maiúsculas pequenas, nome do produto, alternador Ampola/Caixa em estilo de "pílula" sobre fundo papel, preço grande em Space Grotesk (preço antigo riscado ao lado), linha "Lote verificado · Lacrado" com ponto verde.
- Botão "Adicionar" em largura total, preto, virando azul no hover; estados indisponível/caixa indisponível mantidos.

**Comportamento preservado**
- Busca, filtros, ordenação, paginação, favoritos, alternância Ampola/Caixa e adicionar ao carrinho continuam funcionando exatamente como hoje.

## Detalhes técnicos

- `src/styles.css`: adicionar tokens da paleta Paper & Ink (`--background` papel #f5f3ee, `--card`/`--muted` #e8e4dd, `--foreground` tinta #2d2d2d, `--primary` azul #0b63d6) em oklch, além de tokens de borda/sombra mais discretos e um raio de canto menor. Trocar `--font-display` para Space Grotesk e `--font-sans` para DM Sans.
- `src/routes/__root.tsx`: carregar Space Grotesk + DM Sans via `<link>` no head (nunca `@import` de URL no CSS).
- `src/routes/index.tsx`: reescrever a apresentação do hero/cabeçalho, sidebar de filtros, toolbar e cabeçalhos de seção mantendo toda a lógica de estado e os parâmetros de URL atuais.
- `src/components/catalog/ProductCard.tsx`: nova composição do card (proporção 3:4, hierarquia de preço, botão preto→azul), mantendo props, `memo` e handlers atuais.
- `src/components/catalog/ProductCardSkeleton.tsx`: ajustar ao novo formato do card.
- Sem uso de cores fixas nos componentes — tudo via tokens semânticos, para não quebrar outras telas.
- Escopo restrito à área do catálogo; admin, checkout e minha-conta não são alterados.

## Verificação

- Typecheck e captura de tela do catálogo em desktop e mobile, comparando com a direção escolhida.
