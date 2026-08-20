# Acesso ao /rotas apenas com telefone

Hoje quem abre `/rotas` sem um link exclusivo é redirecionado para a tela de login (`/auth`) e precisa de e-mail e senha. A proposta é transformar `/rotas` numa área independente, sem login: o entregador informa apenas o telefone cadastrado.

## Como vai funcionar

1. Ao abrir `/rotas` sem link exclusivo, aparece uma tela simples pedindo o telefone (com máscara), no mesmo visual escuro atual.
2. O telefone é validado no servidor:
   - precisa existir em Rotas de Entrega → Gestão de Entregadores;
   - o entregador precisa estar **ativo**.
   Se não bater, mostra mensagem genérica de acesso não autorizado (sem revelar se o telefone existe).
3. Validado, a tela lista **apenas as rotas liberadas atribuídas àquele entregador**, com os mesmos cards, marcação de entrega concluída e alteração de forma de pagamento/parcelas de hoje.
4. O telefone fica guardado no navegador do entregador, então nas próximas visitas ele entra direto (com um botão "Sair" para trocar de telefone).
5. Se o entregador for desativado ou excluído do cadastro, o acesso deixa de funcionar na próxima consulta.
6. O acesso por link exclusivo (`/rotas?id=...&token=...`) continua funcionando exatamente como está.

## Detalhes técnicos

- Novo `src/lib/routes-access.functions.ts` com server functions:
  - `listRoutesByPhone({ phone })` — valida entregador ativo pelo telefone e devolve as rotas liberadas dele com paradas;
  - `setStopDoneByPhone` e `setStopPaymentByPhone` — revalidam o telefone antes de gravar e só permitem alterar paradas de rotas do próprio entregador.
  Todas usam o cliente administrativo carregado dentro do handler, com normalização de dígitos do telefone e validação Zod.
- `src/routes/rotas.tsx`: remover o redirecionamento para `/auth` e o uso de `useAuth`/`useMyDeliverer`; adicionar o formulário de telefone, o estado persistido (`localStorage`) e o botão de sair. Mantém o layout Charcoal Dark atual e o fluxo de token intacto.
- `src/hooks/useRoutes.ts`: hooks novos para consulta e mutações por telefone, reaproveitando o `StopCard` existente.
- `src/lib/deliverer-auth.functions.ts` (login por telefone que criava usuário interno) deixa de ser usado em `/rotas`; será removido se nenhuma outra tela o utilizar.
- Sem mudanças de schema; nenhuma alteração em `/admin`.
