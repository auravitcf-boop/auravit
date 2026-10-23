# Novo pedido: modelo "Resumo azul lateral"

## O que muda
Janela de Novo pedido em duas colunas (no celular, uma embaixo da outra):

**Esquerda (rolável)**
- **Produtos:** busca no topo e lista em linhas — foto pequena, nome, marca, preço, escolha Caixa/Ampola e botões − / + de quantidade. Some a fileira de blocos grandes.
- **Cliente:** busca + botão "Novo cliente"; o cliente escolhido vira um cartão com iniciais, telefone, CPF e um X para trocar. "Pedido por link" continua aqui.
- **Entrega:** dois botões grandes Motoboy / Transportadora, taxa de entrega e endereço em campos compactos.
- Observações, status e data do pedido no fim.

**Direita (fixa) — cartão azul "Resumo do pedido"**
- Itens adicionados com foto, quantidade × preço e valor; "Limpar tudo".
- Subtotal, frete, desconto e **Total do pedido** em destaque.
- Forma de pagamento: Pix / Cartão / Dinheiro (parcelas 1x–12x quando Cartão).
- Botão branco grande **Salvar pedido**.

Remove a barra fixa de baixo (o total e o salvar passam para o cartão azul). Regras de cálculo, salvamento e pedido por link não mudam.

## Detalhes técnicos
- `OrdersTab.tsx` (formulário): grid `lg:grid-cols-[minmax(0,1fr)_400px]`, aside `sticky top-0` com `bg-gradient` de tokens primary.
- Nova lista de produtos em linhas (substitui `ProductCatalog` em grade) reaproveitando `addProduct` e steppers existentes.
- Só tokens de tema; nada de cores fixas.
