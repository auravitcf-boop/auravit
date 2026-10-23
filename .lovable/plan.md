# Entrega do motoboy (Cabeçalho azul) + fotos dos produtos

## 1. Nova tela da rota (/rotas) — modelo "Cabeçalho azul"
- Faixa azul no topo: nome da rota, "0/1 concluídas", total a cobrar e barra de progresso (sem sombra).
- Cada entrega começa **sempre minimizada**: número, nome do cliente, valor e forma de pagamento numa linha só. Toque abre os detalhes; só uma aberta por vez.
- Aberta mostra: endereço, valor a cobrar, forma de pagamento **Pix | Crédito** (sem Dinheiro).
- Se Crédito: grade 1x–12x com valor de cada parcela (mesmas taxas da calculadora). A escolha é obrigatória para confirmar a entrega.
- Rodapé: botões redondos WhatsApp e Maps + botão largo "Marcar como entregue" com espaço confortável (corrige o botão apertado).

## 2. Parcelamento atualiza o pedido do cliente
- Ao escolher Crédito e as parcelas, além da parada, o pedido ligado a ela passa a ter forma de pagamento = Crédito e o número de parcelas escolhido.

## 3. Fotos dos produtos na loja
- O fundo do cartão aparece transparente (pontilhado da página passa por trás da foto). Os cartões e a área da foto passam a ter fundo branco sólido, sem pontos aparecendo.

## Detalhes técnicos
- `src/components/routes/StopCard.tsx` e `src/routes/rotas.tsx`: novo layout colapsável (estado aberto por id, padrão fechado), remover opção cash do seletor.
- Migração: `private.stop_payment_by_token_impl` também faz `UPDATE orders SET payment_method, installments WHERE id = stop.order_id`; mesmo para o caminho de admin se existir. Grants mantidos.
- Cartão de produto da loja: trocar classe glass/translúcida por `bg-card` opaco na área da imagem.
