# Pagamento dividido discreto + remover Dinheiro

## Como fica (igual à prévia)
- Normalmente aparece só uma forma de pagamento: **Pix** ou **Cartão**, como hoje.
- Abaixo dela, um link discreto "+ Dividir em 2 formas". Só quem tocar nele vê a divisão.
- No cartão "Pagamento dividido", com um X para desfazer:
  - Se você digita a parte do **Pix**, o cartão é calculado sozinho: o restante + a taxa, nas parcelas escolhidas.
  - Se você digita a parte do **Cartão**, o Pix é calculado sozinho com o restante.
  - O campo calculado leva o selo "automático". Editar o outro campo inverte o cálculo.
- Total da compra sempre visível.

## Onde vale
- **Painel (Novo pedido e Editar):** troca o campo atual "Parte no Pix (opcional)" por este visual.
- **Rotas (motoboy):** no cartão da parada, o mesmo link "Dividir em 2 formas", para quando o cliente decide na hora. O QR Code Pix mostra só a parte do Pix, e o parcelamento escolhido vale para a parte do Cartão. O que o motoboy salvar volta para o pedido.
- O checkout e o link do pedido continuam com uma única forma de pagamento, para não confundir o cliente.

## Remover Dinheiro
- Some de todas as telas: painel, resumo e detalhe do pedido, link do pedido, checkout e rotas.
- 1 pedido antigo está marcado como "dinheiro". Ele continua aparecendo como "Dinheiro" no histórico, só para leitura, mas não pode mais ser escolhido.
- O servidor passa a recusar novos pedidos em dinheiro.

## Detalhes técnicos
- Componente compartilhado `SplitPaymentEditor` com o modo "último campo editado manda" (`pix` | `card`), usando `splitCardPix` e `calculateCreditCharge`. Novas funções em `src/utils/split-payment.ts`: `cardFromPix(total, pix)` e `pixFromCard(total, card)`, com testes, incluindo taxa só sobre o cartão e limite 0…total.
- O valor salvo continua em `orders.payment_method_2` / `amount_2` / `installments_2`; a parada da rota grava os mesmos campos em `delivery_route_stops`, e o gatilho de sincronização existente leva tudo para o pedido. Se faltar alguma coluna em `delivery_route_stops`, ela é criada numa migração aditiva.
- `PaymentMethod`: tirar `dinheiro` das opções selecionáveis e manter só o rótulo de leitura. Gatilho/validação no servidor rejeita `dinheiro` em INSERT.
- Arquivos: `OrdersTab.tsx`, `StopCard.tsx`, `pedido.$token.tsx`, `checkout.tsx`, `OrderSummaryDialog.tsx`, `OrderDetailView.tsx`, `types/index.ts`.
- Conferir com Playwright em 390px e rodar os testes.
