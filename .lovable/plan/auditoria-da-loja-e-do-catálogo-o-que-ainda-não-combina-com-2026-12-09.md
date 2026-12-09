# Auditoria da loja e do catálogo — o que ainda não combina com o novo visual

Percorri a página inicial, o catálogo, a página do produto, o carrinho, o login, o rastreio, o checkout e o link do pedido, no computador (1440 px) e no celular (390 px). A página inicial, o login e a Minha conta já estão no visual "Azul marcante". Abaixo está o que encontrei nas demais partes e o que proponho mudar, em ordem de impacto.

## O que encontrei

| Onde | Situação hoje |
|---|---|
| Rastreio | Faixa azul-clara, campo e botão quadrados; não usa a faixa azul nem os cartões arredondados do resto do site. Tela vazia só com uma frase. |
| Página do produto | Sem faixa azul, foto com área vazia embaixo no computador, só duas garantias (a página inicial mostra quatro), nenhum produto relacionado e nenhuma descrição (os 8 produtos estão sem descrição). Os dados "Doses / Intervalo / Caixa" só fazem sentido para medicamentos. |
| Cartão do produto | Ainda tem o coração de favoritos; produtos sem ampola mostram a palavra "Caixa" fixa (errado para perfumes); muitas linhas empilhadas (categoria, nome, caixa/ampola, estoque, De, Por, botão). |
| Filtros do catálogo | Só aparecem "Todos" e "Promoções". Com a chegada de perfumes e outros itens, falta uma navegação por categoria mais visível. |
| Checkout | Continua no visual antigo: cantos quadrados, bordas cinza e botões retangulares, com cores fixas fora da paleta do site. |
| Link do pedido | Também não usa os estilos novos (faixa azul, cartões flutuantes, pílulas). |
| Minha conta | Ainda existe a aba "Favoritos". |
| Carrinho | Já está no padrão novo; precisa só de conferência do aviso "Adicionado ao carrinho" quando o carrinho abre por cima. |

## Mudanças propostas

### Etapa 1 — Catálogo pronto para várias categorias
- Vitrine de categorias logo acima dos produtos (Medicamentos, Perfumes e as próximas), em pílulas com ícone, que continuam fixas ao rolar a página.
- Cartão do produto mais limpo: sem a palavra "Caixa" em itens que não têm ampola, selo de desconto e preço em destaque, menos linhas.
- Produto indisponível com selo "Esgotado" sobre a foto, em vez de só o botão cinza.
- Ordenação simples: "Mais vendidos", "Menor preço", "Maior desconto".
- Tela de "nenhum produto encontrado" com botão para limpar a busca e falar no WhatsApp.

### Etapa 2 — Página do produto
- Faixa azul no topo com o caminho (Início / Categoria / Produto), foto em cartão flutuante.
- As quatro garantias em pílulas, iguais às da página inicial.
- Bloco "Sobre o produto" que só aparece quando houver descrição; ficha técnica que se adapta ao tipo de item (medicamento mostra doses, perfume mostra volume e marca).
- Seção "Você também pode gostar" com produtos da mesma categoria.
- Botão de dúvida pelo WhatsApp sobre aquele produto.

### Etapa 3 — Rastreio
- Faixa azul com campo e botão em pílula, igual à busca da página inicial.
- Tela inicial com explicação curta de onde encontrar o número do pedido.
- Histórico em cartão flutuante com o mesmo estilo dos demais.

### Etapa 4 — Checkout e link do pedido
- Mesma faixa azul, cartões arredondados com sombra suave, campos e botões em pílula.
- Resumo do pedido com as fotos na moldura padrão.
- Somente aparência: nenhuma regra de frete, cupom, CPF obrigatório, Pix ou confirmação é alterada.

### Etapa 5 — Limpeza
- Remover o coração de favoritos dos cartões e a aba "Favoritos" da Minha conta, se você confirmar (você já tinha pedido para tirar Favoritos antes, e eles continuam aparecendo).
- Conferir o aviso "Adicionado ao carrinho" para não ficar por baixo do carrinho aberto.

## O que depende de você
- Descrições dos produtos (todos os 8 estão sem texto).
- Nomes das categorias que vão entrar (perfumes e outras) e, se quiser, um ícone ou foto para cada uma.
- Foto melhor do TG 12,5 mg.
- Texto "Sobre a Auravit" e depoimentos reais (continuam em espera; não invento esse conteúdo).

## Verificação
- Conferir cada tela alterada no computador e no celular (320, 390 e 1440 px), sem rolagem lateral e sem erros.
- Testar no checkout e no link do pedido que frete, cupom, CPF e confirmação continuam funcionando igual.
- Rodar os testes existentes de preço, cupom e rótulo de variação.

## Detalhes técnicos
- Reutilizar `hero-blue`, `card-float`, `card-soft`, `photo-soft` e os tokens `--hero-*`/`--shadow-*` de `src/styles.css`; hoje `checkout.tsx`, `pedido.$token.tsx` e `rastreio.tsx` não usam nenhum deles.
- `checkout.tsx` tem cores fixas (`#f1f6fb`, `#dfe6ee`, `#8fa5bb`, `#eef6fe`, `#cbd5e1`) que passam a usar tokens do tema.
- `ProductCard.tsx` (linha 155) tem "Caixa" fixo para itens sem ampola; trocar por `variantLabel`, que retorna vazio nesses casos.
- Categorias: os chips de `index.tsx` já derivam de `products.category` (a tabela `categories` está vazia); a vitrine usa a mesma fonte, sem mudança no banco.
- Ordenação guardada na URL junto com busca e categoria.
- Ficha técnica em `produto.$id.tsx` passa a ser montada a partir dos campos preenchidos, sem pressupor medicamento.
- Favoritos: remover `useFavorites` de `ProductCard.tsx` e a aba em `minha-conta.tsx`; a tabela pode permanecer.
- Sem alterações em regras de negócio, RPCs ou gatilhos.
