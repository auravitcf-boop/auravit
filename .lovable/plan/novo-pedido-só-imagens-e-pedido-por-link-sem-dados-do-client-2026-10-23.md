# Novo pedido: só imagens e pedido por link sem dados do cliente

## 1. Produtos só com as imagens
- Na fileira de produtos do Novo pedido saem o nome e o fornecedor que ficam embaixo de cada foto. Ficam só os quadrados com a imagem.
- O nome e o fornecedor aparecem quando você clica na foto: no balão que abre, aparecem o nome, o fornecedor e as opções Caixa e Ampola com o preço.
- O contador azul e a borda azul do produto selecionado continuam.

## 2. Remover "Novo Cadastro"
- O bloco "Novo Cadastro" já foi retirado do formulário de Novo pedido. Ele ainda aparece no seu print porque o site publicado está numa versão anterior; publicar de novo resolve.
- Também sai do outro formulário de pedido do admin, que ainda tem esse bloco.

## 3. Pedido por link sem nome e WhatsApp
- Com "Pedido por link" ligado, a busca de cliente some e o pedido é salvo sem nome e sem WhatsApp.
- Na lista de pedidos, no detalhe e no resumo, esse pedido aparece como **"Pedido #ABC123 · aguardando cliente"** até a pessoa abrir o link.
- Quem abre o link preenche nome e WhatsApp (obrigatórios), além do endereço. Ao confirmar, o pedido passa a mostrar o nome da pessoa.

## Detalhes técnicos
- `ProductRowList.tsx`: remover os spans de nome e marca do gatilho; mudar `alt` e `aria-label` para o nome do produto, por acessibilidade; no `PopoverContent`, mostrar o nome e a marca no topo.
- `OrderForm.tsx`: remover o `<details>` "Novo Cadastro" e o caminho que lê `new-client-name`/`new-client-phone`; no modo link, enviar `clientName: ""` e `clientPhone: ""` sem validação.
- Criar o helper `orderDisplayName(order)`, que devolve o nome ou `Pedido #<id curto>`, e usar na lista e nos cartões de `OrdersTab.tsx`, no `OrderDetailView.tsx`, no `OrderSummaryDialog.tsx` e no Dashboard (últimos pedidos).
- Conferir que `pedido.$token.tsx` exige nome e WhatsApp, o que já existe, e que a confirmação grava os dois no pedido.
