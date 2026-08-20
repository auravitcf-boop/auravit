# Plano: Copiar link do pedido pendente no admin

## Problema
Hoje, quando um pedido por link é criado no admin, o link só aparece uma vez no modal `OrderLinkDialog`. Se o usuário fechar essa tela, não há outra forma de recuperar o link depois — ele fica "perdido".

## Solução
Adicionar uma ação permanente de "Copiar link" nos cards de pedidos que:
- Tenham `secureToken` preenchido (pedidos criados via "Pedido por Link");
- Estejam com status **Pendente**.

Assim o usuário pode reabrir a lista de pedidos, localizar o pedido pendente e copiar o link novamente.

## O que será alterado

### 1. `src/components/admin/OrdersTab.tsx`
- No card de cada pedido, ao lado dos botões de ação (WhatsApp, mensagem, editar, excluir), incluir um botão com ícone `Link` ou `Copy` quando `o.status === 'pending' && o.secureToken`.
- Ao clicar, montar a URL `${window.location.origin}/pedido/${o.secureToken}`, copiar para a área de transferência via `navigator.clipboard.writeText` e exibir `toast.success("Link copiado!")`.
- O botão deve seguir o mesmo estilo dos demais botões de ação do card (fundo `bg-[#202428]`, borda `border-[#292e33]`, texto `text-[#8d99a6]`, hover destacado).

### 2. (Opcional) `src/components/admin/OrderLinkDialog.tsx`
- Manter o modal existente intacto; ele continua sendo o primeiro ponto de cópia logo após a criação do pedido.

## Critérios de aceitação
- Pedidos pendentes criados por link exibem o botão de copiar link na lista.
- Pedidos sem `secureToken` ou com status diferente de "Pendente" não mostram o botão.
- Ao clicar, o link é copiado e uma confirmação aparece.
- Build passa sem erros.
