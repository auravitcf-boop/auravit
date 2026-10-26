# Lápis do cliente sem perder o pedido em andamento

## O que eu já conferi
- Salvar pelo lápis só troca os dados do cliente no pedido: nome, WhatsApp, e-mail, CPF e endereço.
- Produtos, quantidades, forma de pagamento, parcelas, desconto e frete não são tocados nesse momento.
- Quando o painel recarrega a lista de pedidos após salvar, o pedido em edição não é preenchido de novo, porque isso só acontece quando ele é aberto.

## Risco que falta fechar
A janela do lápis abre por cima da janela do pedido. Alguns gestos podem fechar as duas juntas: apertar Esc, clicar fora ou tocar no X. Se isso acontecer em um **Novo pedido**, ele é apagado, com produtos e pagamento.

## O que vou fazer
1. **Proteger a janela do pedido:** enquanto a janela do lápis estiver aberta, a do pedido ignora Esc, clique fora e fechamento.
   - Fechar ou cancelar a edição do cliente volta para o pedido exatamente como estava.
2. **Atualizar só o cliente:** depois de salvar, só os campos do cliente são atualizados no pedido. Se outro cliente estiver selecionado, nada muda.
3. **Testar de verdade, no painel conectado:**
   - montar um Novo pedido com 2 produtos, quantidades diferentes, Cartão e 3x;
   - abrir o lápis, mudar o nome e salvar;
   - conferir que os produtos, as quantidades, o Cartão e o 3x continuam iguais e que o nome mudou;
   - repetir cancelando a edição e apertando Esc;
   - repetir em Editar pedido;
   - desfazer a mudança de nome no cliente de teste no final.

## Detalhes técnicos
- `OrderFormDialog` (em `OrdersTab.tsx`): no `onOpenChange`, sair sem fazer nada quando `quickEdit` estiver aberto. Também `onEscapeKeyDown` / `onInteractOutside` com `preventDefault()` nesse caso.
- `onSaved` passa a chamar `applyClientFields(c)`, que só faz os sets de contato e endereço (sem `setItems`, `setPaymentMethod` ou `setInstallments`).
- Teste feito com Playwright, entrando no painel com uma sessão de administrador.
