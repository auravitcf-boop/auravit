# Novo pedido — layout Catálogo

Uma única página rolável, sem etapas, no tema escuro do admin com o azul Auravit. O menu pílula e todos os campos atuais continuam iguais.

## Ordem da página

1. **Cliente**
   - Chave "Pedido por link" no topo do bloco. Quando está ligada, o cliente preenche os próprios dados pelo link, então os campos de cliente, entrega e pagamento ficam escondidos.
   - Busca por nome ou WhatsApp. Ao escolher um cliente, aparece um cartão com as iniciais, nome, CPF e WhatsApp, e um botão "Alterar cliente".
   - "Novo cadastro" abre os campos Nome, WhatsApp, CPF e E-mail. O aviso de telefone repetido continua funcionando.
2. **Produtos**
   - Grade de blocos, cada um com a foto, o nome e o botão +. O bloco não mostra caixa nem ampola.
   - Ao tocar num produto, abre uma pequena escolha **Caixa** ou **Ampola**, com o preço e o estoque de cada uma, e o controle de quantidade. Só aparece a opção que o produto tem.
   - Os itens escolhidos ganham um selo com a quantidade e entram na lista do pedido.
3. **Entrega** — cartões grandes para Motoboy e Transportadora. Escolhida a transportadora, aparecem as empresas. Abaixo ficam o endereço do cliente já preenchido e o ponto de referência.
4. **Pagamento** — cartões para Pix, Crédito (com as parcelas de 1x a 12x, usando as mesmas taxas da Configuração de Taxas) e Dinheiro. Também ficam aqui a data e as observações.

## Barra fixa embaixo

Mostra a quantidade de itens e o link "Ver itens", que abre a lista para editar ou remover, além do total e do botão azul "Salvar pedido". Se faltar algo, a página rola até o primeiro campo com erro.

## Detalhes técnicos

- Refazer a apresentação do formulário de novo pedido em `OrdersTab.tsx` (ou extrair `NewOrderForm`), reaproveitando o estado, as validações, `upsertClient`, `fillFromClient`, `calculateCreditCharge` e o salvamento que já existem.
- Escolha de Caixa/Ampola num Popover (desktop) ou Drawer (celular), mantendo a lógica de estoque misto.
- Só tokens do tema; nenhuma mudança nas regras de negócio ou no banco.
- Conferir no navegador: criar um pedido normal, um com crédito parcelado e um por link.
