# Catálogo da loja no modelo "Vitrine azul"

## O que muda
Os cartões de produto da loja passam a seguir o modelo 1 que você escolheu:
- A foto fica num painel azul claro com pontinhos, e o produto aparece em destaque. O coração continua no canto, num círculo branco.
- Embaixo vêm a marca, em letras pequenas e cinza, e o nome do produto em negrito.
- Caixa e Ampola ficam numa pílula: a opção escolhida fica azul. Ampola só aparece se o produto tiver essa opção.
- O preço fica grande e muda conforme Caixa ou Ampola, com um botão azul redondo "+" ao lado para adicionar ao carrinho.
- O selo "4 disponíveis" ganha um ponto azul.

Os textos e os dados continuam os que já estão cadastrados. Nada é inventado.

## Detalhes técnicos
- Reescrever `src/components/catalog/ProductCard.tsx` usando apenas os tokens do tema (primary, muted, card) e o padrão de pontinhos que já existe.
- Manter o comportamento atual de favoritar, adicionar ao carrinho e abrir o produto.
- Ajustar o selo de contagem na seção do catálogo.
- Conferir o resultado com Playwright no computador e no celular.
