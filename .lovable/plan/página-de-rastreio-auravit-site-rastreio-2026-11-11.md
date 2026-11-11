# Página de rastreio (auravit.site/rastreio)

## O que o cliente vê
- Nova página **/rastreio**, fundo claro, visual Auravit (faixa azul, cartões de vidro).
- Campo único: **número do pedido** (ex.: `#AV876C6B`, aceita com ou sem `#`/`AV`, maiúsculas ou minúsculas).
- O site procura o pedido; se for de transportadora e tiver código de rastreio, o servidor consulta a SPX por trás e mostra:
  - Status atual em destaque
  - Histórico (linha do tempo) com data, hora e cidade
  - Previsão de entrega, quando a SPX informar
- O cliente nunca sai do site e não vê link nem código da SPX.
- Mensagens claras para: pedido não encontrado; pedido por motoboy ("entrega feita pelo nosso entregador"); pedido ainda sem código ("seu pedido ainda não foi despachado"); SPX fora do ar ("tente novamente em alguns minutos" + botão).
- Proteção contra abuso: limite de consultas por minuto.

## No admin
- No pedido (novo/editar e detalhe), campo opcional **Código de rastreio** que só aparece quando a entrega é por **transportadora**. Pedidos por motoboy não mostram o campo.

## No link do pedido
- Pedido por transportadora com código: bloco "Acompanhar entrega" com botão que leva para **/rastreio** já preenchido com o número AV. Nenhum link para o site da SPX.

## Detalhes técnicos
- Migração: `orders.tracking_code text` (nullable).
- RPC `track_order_by_code(code text)` SECURITY DEFINER, GRANT a anon: procura pedido cujo `upper(left(id::text,6))` bate com o código; retorna só `delivery_type`, `status`, `tracking_code` presente (booleano) e o código para uso interno do servidor — sem nome, telefone ou endereço.
- Server function pública `trackOrder` (GET, zod): chama a RPC com cliente publicável; se houver código, faz `fetch` para `spx.com.br/api/v2/fleet_order/tracking/search?sls_tracking_number=…` (timeout 8s), mapeia a resposta para um DTO simples `{ status, events[{date,time,city,description}], eta }`; o código SPX não é devolvido ao navegador. Cache curto (~5 min) por pedido.
- Mapeamento dos campos SPX será confirmado com um código real (a consulta com código inválido retorna `data: {}`); preciso de **um código de rastreio real** para ajustar.
- Rota `src/routes/rastreio.tsx` com `validateSearch` opcional `?pedido=`, head() próprio; link "Rastrear pedido" no rodapé/menu da loja.
- Campo no `OrderFormDialog` (OrdersTab) condicionado a `deliveryType === "standard"`; tipos/serviços atualizados.
- Teste: normalização do número AV e regra "motoboy não tem rastreio".
