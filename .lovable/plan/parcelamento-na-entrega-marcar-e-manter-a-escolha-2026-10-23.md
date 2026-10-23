# Parcelamento na entrega: marcar e manter a escolha

## O que já foi visto
- A escolha está sendo salva: a entrega do Pedro Henrique já está gravada como Crédito 5x.
- O problema é a tela: o botão escolhido não fica marcado.
- Essa rota ainda está escondida do motoboy. Ela foi reaberta antes da correção de "desfazer entrega", então não voltou a aparecer. Quando a tela recarrega depois de um toque, a rota pode sumir ou mostrar dados antigos.

## Correção
1. Mostrar de novo para o motoboy a rota que foi reaberta e ficou escondida, sem mudar entregas, valores nem pagamentos.
2. Abrir a tela de rotas com o telefone do motoboy, tocar em Crédito e depois em 3x, e ver o que acontece na tela e no que o servidor responde.
3. Corrigir o que esse teste mostrar, para que a parcela escolhida:
   - fique destacada em azul na hora;
   - continue marcada depois que a tela atualiza;
   - apareça no topo do cartão ("Crédito 3x").
4. Deixar a parcela escolhida bem visível também no tema escuro: fundo azul e texto claro.
5. Testar de novo: Pix, depois Crédito 3x, recarregar a página e conferir que continua 3x e que o pedido do cliente mostra 3x.

## Detalhes técnicos
- Dados: `UPDATE delivery_routes SET released = true WHERE id = '125da718-e78d-42f6-9fc8-2f8c85eb159b' AND status = 'active'`.
- Teste com Playwright em `/rotas` usando o telefone do entregador guardado em `auravit:deliverer-phone`.
- `StopCard.tsx`: parcela selecionada com `bg-primary text-primary-foreground`. O estado local só é sincronizado de novo quando a resposta do servidor mudar.
- `usePhoneRouteMutations`: atualizar o cache da lista de rotas na hora (`setQueryData`) antes de recarregar, para a escolha não piscar de volta.
