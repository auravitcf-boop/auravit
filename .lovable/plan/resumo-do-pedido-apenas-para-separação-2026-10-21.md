# Resumo do pedido apenas para separação

## Resultado
O resumo do pedido (ícone de olho e card expandido) passa a mostrar somente o necessário para separar e despachar:

```text
Pedido #AV1A2B3C · Ana Freitas
--------------------------------
2x  Produto X        CAIXA
1x  Produto Y        AMPOLA
--------------------------------
Entrega:   Motoboy  (ou Transportadora)
Pagamento: Pix      (ou Cartão 3x)
```

- Saem do resumo: preços, subtotal, desconto, frete, total, valor a cobrar, endereço, status, datas, observações e as caixinhas de marcar.
- Caixa ou ampola aparece em destaque ao lado de cada produto.
- "Copiar resumo" copia exatamente esse mesmo texto.
- O bloco do card expandido segue o mesmo formato, sem valores.

## Detalhes técnicos
- `OrderSummaryDialog.tsx`: substituir o conteúdo por uma lista de itens (quantidade, nome, variante) e duas linhas (entrega e pagamento); remover o checklist e os blocos de valores, endereço e observações; ajustar `asText`.
- `OrdersTab.tsx`: o bloco "Separação" do card expandido mantém só itens, entrega e pagamento (já sem preços).
