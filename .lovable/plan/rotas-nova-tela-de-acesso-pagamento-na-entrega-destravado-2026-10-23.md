# Rotas: nova tela de acesso + pagamento na entrega destravado

## 1. Tela "Acesso às rotas" — Painel dividido (opção escolhida)
- Cartão largo dividido em duas metades, fundo claro da página mantido.
- Esquerda: painel azul Auravit com pontos sutis, caminhão branco grande, "Área do entregador" e texto curto.
- Direita: fundo branco, título "Acesso às rotas", subtítulo, rótulo "Telefone", campo com ícone e botão azul "Acessar minhas rotas".
- Sem sombras pesadas; no celular as metades ficam empilhadas (azul em cima, mais baixo).
- Botão do tema claro/escuro continua no canto.

## 2. Pix / parcelamento não respondem
A causa ainda não está confirmada: a gravação passa por uma função no servidor e, hoje, qualquer falha é silenciosa (nenhum aviso aparece). Passos:
1. Reproduzir no navegador (acesso por telefone de entregador e pelo painel) e ler a resposta do servidor ao tocar em Pix e em uma parcela.
2. Corrigir a causa encontrada (permissão, validação ou dado do pedido).
3. Seleção instantânea na tela (o botão marca na hora) e volta ao estado anterior se falhar.
4. Mostrar mensagem clara de erro quando não salvar.
5. Confirmar ponta a ponta: escolher Pix, depois Crédito 3x, recarregar e ver o valor mantido também no pedido do cliente.

## Detalhes técnicos
- Layout: `src/routes/rotas.tsx` (bloco de login), apenas tokens do tema.
- Pagamento: `usePhoneRouteMutations`/`useRouteMutations` em `src/hooks/useRoutes.ts` ganham atualização otimista + `onError` com toast; checar `setStopPaymentByPhone` (`src/lib/routes-access.functions.ts`), RPC `stop_payment_by_token` e o gatilho `sync_stop_payment_to_order`.
