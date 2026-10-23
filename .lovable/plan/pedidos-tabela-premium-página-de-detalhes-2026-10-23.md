# Pedidos: tabela premium + página de detalhes

## 1. Tela principal (modelo Tabela)
- Topo: indicadores do mês (total de pedidos, entregues, em andamento, aguardando cliente) em cartões de vidro.
- Barra com busca, filtro de status e seletor de mês (mantém o agrupamento atual: mês atual, entregues do mês e arquivo por mês).
- Tabela: Código, Cliente, Status (pílula colorida), Valor, Data e ações rápidas à direita (WhatsApp, menu de 3 pontos, link, ver, editar, excluir). Mantém todas as ações que existem hoje.
- No celular, cada linha vira um cartão compacto com as mesmas informações.
- Clicar na linha (fora dos ícones) abre a página de detalhes.

## 2. Página de detalhes (modelo Lista + detalhe)
- No computador: lista compacta de pedidos à esquerda (com o pedido aberto destacado em azul) e o pedido à direita. No celular: só o detalhe, com botão Voltar.
- Detalhe:
  - Cabeçalho: nome do cliente, código (com copiar), status e valor total em destaque.
  - Linha do tempo do status: Aguardando cliente, Confirmado, Saiu para entrega, Entregue.
  - Dados do cliente: nome, WhatsApp, e-mail, CPF.
  - Entrega: endereço completo, motoboy ou transportadora.
  - Produtos: quantidade, nome, caixa/ampola e valores.
  - Valores e pagamento: subtotal, desconto, frete, total, Pix/Cartão/Dinheiro e parcelas.
  - Checklist de separação (o mesmo de hoje).
  - Ações: Falar com o cliente, Copiar link, Editar, Excluir.
- O endereço de cada pedido muda de acordo com o pedido (ex.: /admin/pedidos/código).

Nada muda nos dados, nas regras ou no que é salvo; só a forma de exibir.

## Detalhes técnicos
- Nova rota `src/routes/admin.pedidos.$orderId.tsx`; `admin.pedidos.tsx` passa a ser layout com `<Outlet />` e a tabela vai para `admin.pedidos.index.tsx` (ou detalhe renderizado no lugar quando há id).
- Extrair a tabela e o detalhe de `OrdersTab.tsx` (1.584 linhas) para `orders/OrdersTable.tsx` e `orders/OrderDetail.tsx`, reaproveitando os diálogos atuais de edição, exclusão, link e Google Contatos.
- Dados vêm das mesmas consultas em cache (`useOrders`), sem novas chamadas ao banco.
- Só tokens do tema escuro do painel; conferir no computador e no celular.
