# Frete da transportadora configurável + Cupons de desconto

## 1. Frete da transportadora vem de Configurações
- O checkout passa a cobrar o valor da transportadora cadastrada em **Transportadoras · Valor fixo**, por exemplo R$ 50,00. O valor fixo de R$ 50,00 que estava no código sai.
- Se houver mais de uma transportadora ativa, vale a de menor valor.
- Se não houver nenhuma cadastrada, a transportadora aparece como "A consultar" e não como "Grátis".

## 2. Segundo valor para cidades com motoboy
- Em **Áreas de entrega — Motoboy**, cada cidade ganha um campo opcional **"Valor transportadora (R$)"**. Exemplo: Armação dos Búzios, motoboy R$ 15,00 e transportadora R$ 20,00.
- Quando o cliente é dessa cidade, o checkout usa esse valor para a transportadora. Se o campo ficar vazio, vale o valor fixo.
- O valor pode ser alterado a qualquer momento na própria lista de áreas.

## 3. Cupons de desconto
**Criar em Configurações:** um novo bloco **Cupons de desconto**. Cada cupom tem:
- **Código**, sem diferenciar maiúsculas de minúsculas.
- **Tipo:** Frete grátis, Desconto em R$ ou Desconto em %, com o valor.
- **Uso:** ilimitado ou uma quantidade, com o contador "12 de 50".
- **Ativo:** liga ou pausa o cupom.

**No checkout:** campo "Cupom de desconto" com o botão Aplicar.
- Com um cupom válido, aparece um selo com X para tirar, e o resumo mostra "Desconto (CÓDIGO) − R$ X" ou "Frete grátis (cupom)".
- Com um cupom inválido ou esgotado, aparece um aviso.
- O total nunca fica negativo, e as parcelas do cartão são calculadas sobre o total já com o desconto.
- O desconto é conferido de novo ao salvar o pedido, e cada pedido gasta um uso.

## 4. Proteção das áreas de entrega
Hoje qualquer cliente com conta consegue alterar as áreas de entrega. Isso passa a ser só do admin; os clientes podem apenas ver.

## Detalhes técnicos
- Migração:
  - `delivery_rules.carrier_fee numeric NULL`.
  - Política de `delivery_rules`: SELECT para `authenticated` e `anon` (o checkout lê) e escrita só com `has_role(admin)`.
  - RPC `get_carrier_fee()` SECURITY DEFINER, que devolve o menor `fee` ativo de `carriers`.
  - Tabela `coupons` (`code` único em minúsculas, `type`, `value`, `max_uses` NULL, `used_count`, `active`) com GRANT, RLS e acesso só do admin.
  - RPC `validate_coupon(_code)`.
  - `orders.coupon_code`.
  - `create_order_with_items_impl`: recalcula o frete (`carrier_fee` da cidade, senão a transportadora, ou a regra do motoboy) e o cupom no servidor, com `FOR UPDATE` e `used_count + 1`.
- `checkout.tsx`: `standardShipping = rule?.carrierFee ?? carrierFee`; sem valor, "A consultar"; campo do cupom.
- `DeliveryAreasSection.tsx`: nova coluna ou campo "Valor transportadora".
- `CouponsSection.tsx` e um bloco novo em `SettingsTab.tsx`.
- Testes de `applyCoupon` e do cálculo do frete (com valor da cidade, sem valor, sem transportadora).
