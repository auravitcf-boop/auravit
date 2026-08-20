# Remover a taxa do cartão da linha de pagamento

## O que muda
Na etapa "Entrega e pagamento" do checkout, a opção **Cartão de crédito** deixa de exibir o valor "+ R$ 64,40" ao lado direito. A linha fica só com o título e "Parcele em até 12x".

O acréscimo continua aparecendo normalmente no **resumo do pedido na lateral** (e no total), sem qualquer mudança de cálculo.

## Detalhe técnico
- `src/routes/checkout.tsx`: remover a prop `right` do `OptionRow` do cartão de crédito (linha ~699). Nenhuma alteração em `creditSurcharge`, parcelas ou totais.
