# Corrigir "Grátis" na transportadora + Minha conta

## 1. Transportadora aparecendo como Grátis (checkout)
**Causa:** quando a cidade do cliente tem entrega por motoboy (Cabo Frio, por exemplo), o checkout zera o frete da transportadora de propósito. Por isso aparece "Grátis".

**Correção:**
- O frete da transportadora passa a ser sempre o valor padrão da loja, hoje R$ 50,00, em qualquer cidade.
- O motoboy continua com o valor da área de entrega (R$ 15,00 em Cabo Frio).
- O total do pedido e a mensagem do WhatsApp passam a somar esse frete.

## 2. Minha conta: modelo Faixa azul + abas (já aprovado)
- Faixa azul com pontinhos no topo, com a inicial, "Olá, Nome", o e-mail e os cartões Pedidos e Favoritos.
- Pílulas para "Meus pedidos", "Favoritos" e "Dados pessoais". A coluna "Navegação" sai.
- Um cartão branco largo com o conteúdo da aba e, no rodapé, a faixa "Precisa de ajuda?" com o botão do WhatsApp.

## Detalhes técnicos
- `src/routes/checkout.tsx` linha 240: `const standardShipping = SHIPPING_STANDARD;` e ajustar o comentário.
- `src/routes/minha-conta.tsx`: coluna única com as abas usando o `activeTab` atual, só com tokens.
- Conferir o checkout com uma cidade com motoboy e outra sem.
