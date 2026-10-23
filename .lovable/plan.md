# Cupons de desconto no Checkout

## Criar cupons em Configurações
Novo bloco **Cupons de desconto** na grade de Configurações, com o botão "Abrir". Ali você vê a lista de cupons e pode criar, editar, pausar ou excluir. Cada cupom tem:
- **Código**, por exemplo BEMVINDO10. A loja não diferencia maiúsculas de minúsculas.
- **Tipo:** Frete grátis, Desconto em R$ ou Desconto em %.
- **Valor:** só para R$ ou %.
- **Quantidade de uso:** ilimitado ou um número de usos, como 50. A lista mostra quantos já foram usados, por exemplo "12 de 50".
- **Ativo:** liga ou desliga o cupom.

## Usar no Checkout
- No resumo do pedido aparece um campo **"Cupom de desconto"** com o botão **Aplicar**.
- Com um cupom válido, aparece um selo com o código e um X para tirar. O resumo mostra a linha "Desconto (CÓDIGO) − R$ X", ou o frete como "Grátis (cupom)".
- Com um cupom inválido, esgotado ou pausado, aparece um aviso claro e nada muda.
- O desconto nunca deixa o total abaixo de zero. Nos cupons em R$ e em %, o desconto vale sobre os produtos.
- As parcelas do cartão são calculadas sobre o total já com o desconto.
- O cupom aparece no pedido, no admin e na mensagem do WhatsApp.

## Segurança
O valor do desconto é conferido de novo na hora de salvar o pedido, então ninguém consegue inventar um cupom ou um desconto. Cada pedido gasta um uso. Quando acabam os usos, o cupom para de funcionar.

## Detalhes técnicos
- Migração: tabela `coupons` com `code` único sem diferenciar maiúsculas, `type` (`free_shipping` | `amount` | `percent`), `value`, `max_uses` (null = ilimitado), `used_count`, `active` e as datas. Também a coluna `orders.coupon_code`. Leva GRANT para authenticated e service_role e RLS: só o admin gerencia (`has_role`). Clientes não leem a tabela diretamente.
- RPC `validate_coupon(_code)` como SECURITY DEFINER, que devolve tipo e valor ou um erro, para o checkout mostrar o desconto antes de fechar o pedido.
- `create_order_with_items`: aceita `coupon_code`, trava a linha do cupom (`FOR UPDATE`), confere se está ativo e com usos, recalcula o desconto e o frete no servidor, grava `discount_*` e `coupon_code` e soma 1 em `used_count`.
- UI: `CouponsSection.tsx`, um novo bloco no `SettingsTab.tsx` e o campo e as contas em `checkout.tsx`; `{cupom}` disponível na mensagem.
- Testes: uma função pura `applyCoupon(subtotal, frete, cupom)` com testes para frete grátis, R$, % e o limite de zero.
