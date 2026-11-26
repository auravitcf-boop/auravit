# Frete "A combinar" no link do pedido

## Regra
- Frete nunca é grátis (motoboy, transportadora ou retirada), exceto com cupom de frete grátis.
- Se o pedido não tiver tipo de entrega ou valor de frete definidos, o link mostra **"Frete · A combinar"** e um aviso: "O valor da entrega será informado pela Auravit."
- Nesse caso, quando o cliente confirma pelo link, o pedido fica **Pendente** (não vira Confirmado).
- Ele só passa para **Confirmado** quando o admin informar o tipo (motoboy/transportadora) e o valor do frete. Ao salvar isso, o status muda para Confirmado e a mensagem automática de "Confirmado" é enviada uma vez.

## Detalhes técnicos
- `src/routes/pedido.$token.tsx`: trocar "Grátis" por "A combinar" quando `deliveryFee <= 0` sem cupom de frete grátis, ou sem `deliveryType`; aviso abaixo do total.
- Migração: `confirm_order_by_token` grava status `pending` quando falta tipo de entrega ou taxa (sem cupom de frete grátis); trigger em `orders` promove `pending` → `confirmed` quando o admin define tipo e taxa para um pedido já confirmado pelo cliente.
- Painel: selo "Frete a combinar" no cartão do pedido pendente.
- Teste para a regra (sem frete → pendente; com frete → confirmado).

## Frete automático pelo CEP
- Quando o cliente digita o CEP no link, a cidade é buscada nas áreas de entrega cadastradas.
- Se a cidade estiver nas áreas de **motoboy**, o pedido recebe tipo Motoboy e a taxa da cidade automaticamente.
- Se não, e houver taxa de **transportadora** (da cidade ou valor padrão), aplica Transportadora e esse valor.
- Com tipo e valor encontrados, o cliente vê o frete real e o pedido pode ficar **Confirmado** direto.
- Se a cidade não estiver cadastrada, continua "A combinar" e o pedido fica **Pendente**.
- O cálculo é refeito no servidor ao confirmar, para o valor não ser alterado pelo cliente.

### Técnico
- Reaproveitar o cálculo usado no checkout (`delivery_rules`/`delivery_configs` + `get_carrier_fee`).
- `confirm_order_by_token` calcula tipo/taxa pela cidade quando o pedido não tem frete definido e recalcula o total.
