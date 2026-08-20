# Rota finalizada automaticamente e arquivamento

Hoje a rota tem apenas "Liberada / Bloqueada" e um campo de status que fica sempre em `pending`. Quando o entregador marca todas as paradas como entregues, nada muda na rota.

## Comportamento novo

- Quando **todas as paradas** de uma rota ficarem marcadas como entregues:
  - a rota passa para o status **Finalizada**;
  - o acesso é **bloqueado** automaticamente (o link do entregador deixa de abrir a rota);
  - aparece o botão **Arquivar** no card da rota no admin.
- Se alguma parada for desmarcada, a rota volta para **Em andamento** (e continua bloqueada até o admin liberar de novo).
- Isso vale para as três formas de marcar entrega: pelo admin, pelo link exclusivo da rota e pelo acesso do entregador por telefone.

## Interface (/admin → Rotas de Entrega)

- Novo selo de status no card: `Bloqueada` / `Liberada` / `Finalizada` (verde) / `Arquivada` (cinza).
- Botão **Arquivar** (e **Desarquivar**) disponível nas rotas finalizadas.
- As rotas arquivadas saem da lista principal e ficam em uma seção recolhível **Arquivadas** no final, mostrando nome, data, entregas e total.
- Em rotas finalizadas/arquivadas o botão de liberar fica desabilitado; para reabrir, o admin desarquiva e libera manualmente.

## Detalhes técnicos

- Migração: gatilho em `public.delivery_route_stops` (AFTER INSERT/UPDATE/DELETE) que recalcula a rota — se existir pelo menos uma parada e todas com `done = true`, define `delivery_routes.status = 'completed'` e `released = false`; caso contrário volta para `status = 'active'` quando o status atual não for `archived`. Rotas arquivadas não são alteradas pelo gatilho.
- O gatilho garante o mesmo comportamento nas RPCs já existentes (`stop_done_by_token`) e no fluxo por telefone, sem duplicar lógica no cliente.
- `src/services/routes.ts`: `saveRoute` deixa de sobrescrever `status` em edições (hoje envia sempre `pending`); adicionar `setRouteArchived(id, archived)` alternando `status` entre `archived` e `completed`.
- `src/hooks/useRoutes.ts`: nova mutação `archive` com invalidação da query `delivery-routes`.
- `src/components/admin/RoutesTab.tsx`: selo de status derivado de `status` + `released`, botão Arquivar/Desarquivar, separação da lista em ativas e seção recolhível de arquivadas.
- `src/routes/rotas.tsx`: rotas finalizadas/arquivadas já ficam fora do acesso do entregador por conta de `released = false`; mostrar mensagem "Rota finalizada" em vez de lista vazia.
- Nenhuma alteração no tema público; tudo dentro do padrão Charcoal Dark do admin.
