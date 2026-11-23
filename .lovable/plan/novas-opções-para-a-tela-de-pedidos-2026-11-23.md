# Novas opções para a tela de Pedidos

## Objetivo
Criar novas opções visuais da lista de Pedidos (admin) para você escolher, e aplicar só a escolhida.

## Etapas
1. Gerar 3 imagens de opções diferentes da tela de Pedidos, todas no tema do admin (escuro com vidro, azul Auravit, fonte Manrope), mantendo o que já existe: nome, telefone com WhatsApp, cidade, total, status, filtros do mês e botão Novo pedido.
   - **Opção A · Lista compacta:** linhas finas, uma por pedido, status em selo colorido à direita; cabem muitos pedidos na tela.
   - **Opção B · Quadro por status:** colunas (Pendente, Confirmado, Saiu para entrega, Entregue/Despachado), cartões arrastáveis visualmente.
   - **Opção C · Cartões grandes com destaque:** faixa azul no topo com resumo do mês, cartões em grade com valor em destaque e barra de andamento.
2. Você escolhe uma (ou pede combinação/ajustes).
3. Aplicar a opção escolhida na tela de Pedidos, sem mudar regras (status, pagamentos, links, mensagens).
4. Conferir no computador e no celular (360 px) que nada fica cortado nem desliza na horizontal.

## Detalhes técnicos
- Alterações apenas em `OrdersTab.tsx` e `MonthViews.tsx` (apresentação), usando tokens do tema.
- Nada é aplicado antes da sua escolha explícita.
