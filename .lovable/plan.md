# Cupons com valor mínimo e tipo de entrega

## O que muda para você
No cadastro de cupom (Configurações → Cupons), dois campos novos:
- **Valor mínimo da compra** (opcional): ex.: R$ 500,00. Em branco, o cupom vale para qualquer valor.
- **Vale para**: Qualquer entrega · Só motoboy · Só transportadora.

A lista de cupons mostra essas regras ("mín. R$ 500 · só transportadora").

## O que o cliente vê no checkout
- Se o carrinho não atingir o mínimo: "Este cupom vale para compras a partir de R$ 500,00".
- Se o tipo de entrega não bater: "Este cupom vale só para transportadora".
- Se o cliente tirar produtos ou trocar a entrega depois de aplicar o cupom, ele sai e aparece o aviso.
- O valor mínimo conta só os produtos, sem o frete.

## Segurança
A mesma regra é conferida de novo quando o pedido é gravado. Assim, ninguém consegue burlar o mínimo ou o tipo de entrega.

## Detalhes técnicos
- Migração: `coupons.min_subtotal numeric NULL CHECK >= 0` e `coupons.delivery_scope text NOT NULL DEFAULT 'any' CHECK IN ('any','motoboy','carrier')`.
- `validate_coupon` retorna `minSubtotal` e `deliveryScope`. `create_order_with_items_impl` (versão atual no banco) rejeita com 'Cupom exige compra mínima de R$ X' / 'Cupom válido só para …' após somar os itens.
- `src/utils/coupon.ts`: `couponEligibility(subtotal, deliveryType, coupon)`, com testes no `coupon.test.ts` (abaixo do mínimo, no limite exato, entrega errada, sem regra).
- `CouponsSection.tsx`, `db.ts` (tipo Coupon e upsert), `checkout.tsx` (revalida a cada mudança).
