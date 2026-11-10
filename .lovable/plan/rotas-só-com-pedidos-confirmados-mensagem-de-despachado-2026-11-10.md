# Rotas só com pedidos confirmados + mensagem de "Despachado"

## O que muda

**Montar rota**
- Ao montar uma rota, a lista mostra só os pedidos já confirmados ou que já saíram para entrega.
- Ficam de fora: pendentes, aguardando cliente, entregues, despachados e cancelados.

**Mensagem automática de "Despachado"**
- Quando um pedido passar para "Despachado", o cliente recebe uma mensagem automática pelo WhatsApp, se a chavinha estiver ligada.
- Texto editável em Configurações → WhatsApp automático, com o nome, o código e o total do pedido. Texto inicial: "Olá {nome}! Seu pedido {codigo} foi despachado pela transportadora. Assim que tivermos novidades, avisaremos. 💙"
- Também dá para escolher "Despachado" nos modelos do menu do pedido, para um modelo seu sair no lugar do texto padrão.
- Cada pedido recebe essa mensagem uma vez só.

## Detalhes técnicos
- `RoutesTab.tsx`: `candidateOrders` filtra por `status in (confirmed, delivering)`.
- Migração: `whatsapp_settings.msg_dispatched` com padrão; recriar `notify_whatsapp_status()` incluindo `dispatched`; ampliar o check de `order_message_templates.auto_status`.
- `whatsapp-notify.ts`, `whatsapp-message.ts` (WaStatus), `OrderMessageDropdown.tsx` (AutoStatus/rótulo) e `WhatsappAutoSection.tsx` (novo campo) com `dispatched`.
