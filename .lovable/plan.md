# Detalhe do pedido no visual "1 · Perfil + KPIs"

Refazer a tela de detalhe do pedido no admin seguindo o estilo do Perfil do cliente. As informações e as funções continuam as mesmas, só muda o visual.

## Como fica
1. **Faixa azul no topo** (fundo degradê com pontinhos, como no Perfil do cliente):
   - à esquerda: avatar com as iniciais, "Cliente", o nome, o telefone e o e-mail;
   - à direita: "Código do pedido" #AV… com botão de copiar, o selo de status, e os botões **WhatsApp** e **Editar**.
2. **Três cartões de resumo** com ícone redondo: **Total**, **Pagamento** (Pix/Cartão Nx, com "Pago" quando estiver marcado) e **Data** do pedido.
3. **Andamento** num cartão próprio: Aguardando cliente, Confirmado, Saiu para entrega, Entregue, com as datas.
4. **Produtos do pedido**: um cartão por item com nome, Caixa/Ampola, quantidade e valor; embaixo, Subtotal, Frete e Total do pedido em azul.
5. **Cartão verde "Pedido já pago"** com o interruptor, que funciona como hoje.
6. **Celular:** a faixa azul fica empilhada, os três cartões de resumo ficam um embaixo do outro e nada fica cortado.

O menu lateral e o nome "Pharma" que aparecem na imagem são só ilustração e não entram.

## Detalhes técnicos
- Alterar só `src/components/admin/orders/OrderDetailView.tsx`, reaproveitando `brand-gradient`, os tokens do tema e as ações já existentes (copiar código, WhatsApp, editar, alternar pago).
- Sem mudanças no banco nem nas regras.
- Conferir com Playwright em 1280 px e 360 px.
