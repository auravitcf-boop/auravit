# Frete sem valor no link do pedido

## Como está hoje
Quando o pedido é criado sem taxa de entrega (motoboy ou transportadora), o link do pedido mostra a linha de frete como **"Grátis"** e o total sem frete. O cliente entende que não paga entrega e não tem nada para consultar.

## Proposta
- Se a taxa estiver vazia (zero) e não for retirada no ponto, a linha mostra **"A combinar"** em vez de "Grátis".
- Abaixo do total, um aviso curto: "O valor da entrega será informado pela Auravit."
- Retirada no ponto continua sem custo, como hoje.
- Se você quiser frete grátis de verdade, continua possível: ficaria "Grátis" apenas quando houver cupom/regra de frete grátis.

## Detalhes técnicos
- `src/routes/pedido.$token.tsx`: ajustar o valor da linha de frete (`deliveryFee <= 0 && !pickupChosen` → "A combinar") e adicionar o aviso.
- Nenhuma mudança no banco.
