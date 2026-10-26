# Cinco correções e melhorias

## 1. Pagamento dividido: parte no Cartão, parte no Pix
- Em Novo pedido / Editar e na rota do motoboy: opção "Dividir pagamento" com dois valores (Cartão + Pix). O valor do Pix é calculado sozinho (total − cartão).
- No cartão, escolher as parcelas (1x–12x); a taxa é aplicada só sobre a parte do cartão.
- Resumo do pedido, detalhe e rota mostram "R$ X no Cartão (Nx) + R$ Y no Pix". O QR Pix da rota usa só a parte do Pix.

## 2. Clientes não conseguem criar conta
- Os registros não mostram erros de cadastro e houve 4 contas criadas nesta semana, então a causa não está confirmada.
- Primeiro passo: testar o cadastro de ponta a ponta no site publicado (computador e celular, inclusive com armazenamento bloqueado) e reproduzir a falha.
- Corrigir o que aparecer e mostrar mensagens claras na tela (e-mail já usado, senha fraca, etc.) em vez de erro genérico.

## 3. Editar cliente em "Clientes" não atualiza o pedido
- Ao salvar o cliente, nome, WhatsApp, e-mail e endereço passam também para os pedidos dele que ainda não foram entregues nem cancelados. Pedidos entregues mantêm o registro histórico.

## 4. Preço promocional não aparece no catálogo
- Causa confirmada: a lista pública de produtos que a loja usa não inclui os campos de preço promocional. Vamos incluí-los, e o "De / Por" passa a aparecer.

## 5. Link do pedido permite finalizar sem os dados obrigatórios
- Bloquear o avanço e o botão de confirmar até nome, WhatsApp e endereço completo (CEP, rua, número, bairro, cidade e estado) estarem preenchidos, com aviso em cada campo.
- O servidor também passa a recusar a confirmação sem esses dados, para que a regra não possa ser contornada.

## Detalhes técnicos
- Migração: recriar a view `products_public` com `promo_price` e `ampoule_promo_price`; adicionar `orders.payment_method_2`, `amount_2`, `installments_2`, e alinhar `sync_stop_payment_to_order`; validar campos obrigatórios em `confirm_order_by_token`; trigger em `clients` AFTER UPDATE que propaga dados aos pedidos abertos (`client_id`, status fora de delivered/cancelled).
- Frontend: `OrdersTab` (forma dividida), `StopCard`, `OrderSummaryDialog`/`OrderDetailView`, `pedido.$token.tsx` (validação por etapa), `AuthScreen` (testar e tratar erros).
- Testes: valor do Pix = total − cartão; taxa só sobre a parte do cartão; validação de campos obrigatórios.
