# Seletor de produtos: cartões quadrados

## O que está estranho hoje

Na barra de produtos do Novo Pedido, cada produto aparece dentro de um **círculo**.
Como as fotos são embalagens retangulares com fundo branco, o recorte redondo corta
as pontas da caixa e deixa um canto branco sobrando dentro do círculo. Além disso,
quando o nome ocupa duas linhas (ex.: "Veltrane Diamond"), ele empurra a linha de
texto para baixo e a fileira fica desalinhada.

## A nova opção

Trocar os círculos por **cartões quadrados de canto arredondado**:

- A foto aparece num quadrado arredondado, grande, com a embalagem inteira visível —
  sem recorte redondo e sem canto branco cortando.
- Nome do produto com **altura fixa** de duas linhas, então todos os cartões ficam
  alinhados, mesmo quando um nome é maior.
- Marca em texto pequeno embaixo do nome.
- Quando o produto já está no carrinho, um selo azul com a quantidade aparece no
  canto da foto, e o cartão ganha um contorno azul.
- Clicar no cartão abre a mesma escolha de **Caixa** ou **Ampola** com os preços.
- A fileira continua rolando para o lado, com altura fixa, e a busca de produto
  acima permanece igual.

Antes de mexer no site, gero uma **imagem de como vai ficar** para você aprovar.
Se preferir, posso mandar duas variações de posição da foto e do nome.

## Detalhes técnicos

- Arquivo: `src/components/admin/orders/ProductRowList.tsx` (usado em
  `src/components/admin/OrdersTab.tsx`, bloco Produtos do Novo Pedido).
- Substituir o gatilho do popover: `h-20 w-20 rounded-full` vira um cartão
  `w-[150px]` com a foto em `aspect-square rounded-2xl bg-secondary/60 object-contain`
  (sem `overflow-hidden rounded-full`), mantendo `loading="lazy"`.
- Rótulo: `line-clamp-2` recebe altura fixa (`h-8`) para alinhar a base dos cartões;
  adicionar a marca em `text-[11px] text-muted-foreground` abaixo do nome.
- Manter sem alterações: busca, filtro por nome/marca, `counts`, `onPick(id, "box" | "unit")`,
  `hasAmpouleVariant`, popover Caixa/Ampola com `brl(price)` e o contador.
- Nenhuma mudança em banco, rotas ou cálculo de taxas; só apresentação.
- Sem cores fixas: continuar usando os tokens do tema (`bg-secondary`, `bg-card`,
  `border-border`, `text-muted-foreground`, `bg-primary`).
- Verificação: mockup aprovado antes da edição; depois, typecheck e a tela do Novo
  Pedido aberta com seus produtos reais para conferir alinhamento, selo de quantidade
  e o popover Caixa/Ampola.
