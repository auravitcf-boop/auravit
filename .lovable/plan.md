## Tela "Pedido confirmado": Azul + Recibo

Nova tela de sucesso da página do pedido por link, aparece depois que o cliente confirma (modelo aprovado).

### O que muda
- **Bloco azul no topo:** pontinhos, círculo branco com o check azul, "Pedido confirmado!" e "O vendedor foi notificado e entrará em contato em breve."
- **Recibo abaixo:** cartão branco com a borda de baixo recortada (zigue-zague). Ele mostra:
  - "Pedido #AV876C6B", com o botão "Copiar";
  - a data e hora da confirmação;
  - a tabela Produto · Qtd. · Valor, com Caixa ou Ampola em cada item;
  - Subtotal, Frete e Total em azul;
  - a forma de pagamento, com as parcelas no cartão.
- **Botão azul "Acompanhar pelo WhatsApp":** abre uma conversa com a loja já citando o código do pedido.
- O código passa a ser o oficial **#AV…**, no lugar de "#876C6BCD".
- Sem sombras ou brilhos.

### Pendente do pedido anterior
- Aplicar o modelo "Seções com ícones" na etapa "Seus dados" do checkout e da página do link, conforme o plano já aprovado.

### Detalhes técnicos
- Arquivo `src/routes/pedido.$token.tsx`: substituir o bloco `step === 'success'`.
- Usar `orderCode` de `@/utils/format`.
- O WhatsApp usa o número já configurado no site, o mesmo do checkout.
- As linhas do recibo vêm do pedido recarregado (`getOrderByToken`).
- A borda recortada é um `mask-image` com `radial-gradient` repetido.
- Usar apenas as cores do tema. Conferir no celular (390px) e no desktop.
