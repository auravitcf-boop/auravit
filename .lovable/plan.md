# Pagamento online com InfinitePay

## Taxas e prazos (segundo o site da InfinitePay)
- Pix: sem taxa, recebimento na hora.
- Cartão: crédito em até 12x, recebimento na hora ou em 1 dia útil. A taxa depende do seu plano no app; os juros do parcelamento podem ser repassados ao cliente.
- Sem mensalidade e sem aprovação manual. Basta ativar o "Checkout Integrado" no app.

## Regras de pagamento
- **Transportadora:** o pagamento é obrigatório no site. O cliente é levado ao checkout da InfinitePay (Pix ou cartão) e o pedido só é confirmado depois que o pagamento é aprovado.
- **Motoboy:** o cliente escolhe entre "Pagar agora" (checkout da InfinitePay) e "Pagar na Entrega" (como funciona hoje, com QR Code Pix ou maquininha na rota).

## O que muda
- Checkout do site e página do link do pedido: na etapa de pagamento aparecem as opções conforme o tipo de entrega. "Pagar agora" gera o link da InfinitePay e leva o cliente até ele.
- Após o pagamento, o cliente volta para uma página "Pagamento confirmado" com o resumo do pedido.
- Confirmação automática: a InfinitePay avisa o sistema quando o pagamento é aprovado. O pedido é marcado como pago e confirmado.
- Admin, nos Pedidos: novo selo "Pago online" e "Pagar na entrega". Pedidos de transportadora ainda não pagos ficam como "Aguardando pagamento".
- Rotas: entregas já pagas online aparecem como "Pago" e não mostram o QR Code nem a escolha de pagamento.
- Configurações: novo campo para a sua InfiniteTag (seu usuário no app, sem o $).

## O que vou precisar de você
- Sua InfiniteTag.
- Ativar o "Checkout Integrado" no app InfinitePay (Vendas > Checkout > Configurações). A chave de API é opcional; se você criar uma, eu peço que você a cadastre de forma segura.

## Detalhes técnicos
- Uma função no servidor cria o link via `POST https://api.checkout.infinitepay.io/links` com o handle, os itens, `order_nsu` = id do pedido, `redirect_url` e `webhook_url`. Os valores são recalculados no servidor a partir do pedido, nunca a partir do navegador.
- Rota pública `/api/public/infinitepay/webhook`: valida o pagamento consultando a InfinitePay antes de marcar o pedido como pago, porque a rota é pública. É idempotente.
- Migração: colunas `payment_mode` (online/na entrega), `payment_status`, `payment_link`, `paid_at` e `transaction_nsu` em orders, e `infinitepay_handle` em app_settings.
- Regra testada: transportadora exige pagamento online, e motoboy aceita os dois modos.
