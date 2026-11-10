# Enviar follow-ups, link do pedido e mensagens do pedido pela API do WhatsApp

## O que muda

**Follow-ups (recompra)**
- Botão **"Enviar agora"** em cada follow-up: envia pela API (Wascript) com um clique e marca como enviado.
- **Envio automático**: todo dia às 10h (Brasília), os follow-ups que vencem são enviados sozinhos e marcados como enviados.
- Nova chavinha em Configurações → WhatsApp automático: "Follow-ups automáticos".
- Cada follow-up sai uma vez só; se falhar, fica pendente com aviso "falhou".

**Link do pedido**
- Na janela do link, botão **"Enviar pela API"** ao lado de "Copiar". Sem telefone no pedido, pede o número na hora.

**Menu de mensagens do pedido** (ícone de WhatsApp no cartão do pedido)
- Hoje cada modelo ("Confirmação de Pedido", "Saiu para entrega" e os que você criar) abre o WhatsApp para enviar na mão.
- Passa a enviar direto pela API ao clicar no modelo, com aviso "Mensagem enviada".
- Os modelos passam a ficar salvos no sistema (hoje ficam só no navegador), valendo em qualquer computador ou celular.
- Opcional por modelo: escolher um status (Confirmado, Saiu para entrega, Entregue) para ele sair sozinho quando o pedido mudar, no lugar do texto padrão do WhatsApp automático.

**Se a API falhar** (ou a chavinha principal estiver desligada): aparece um aviso e o WhatsApp abre com a mensagem pronta, como hoje.

## Detalhes técnicos
- Server fn autenticada (admin) `sendWhatsappMessage({ phone, message, kind, refId })` reutilizando `sendViaExtension`; retorna `{ ok, error }`; cliente faz fallback para `whatsappLink()`.
- Tabela `whatsapp_messages_log` para histórico de envios manuais/automáticos.
- `whatsapp_settings.followups_auto` (padrão falso).
- Tabela `message_templates` (admin-only) com `name`, `content`, `auto_status` opcional; migra os modelos do navegador na primeira abertura. `whatsapp-notify` usa o modelo do status quando existir.
- Rota pública `/api/public/whatsapp-followups` protegida pelo `hook_token`, chamada por agendamento diário; reserva cada follow-up antes de enviar (sem duplicar).
- UI: `OrderMessageDropdown.tsx`, `FollowUpsTab.tsx`, `OrderLinkDialog.tsx`, `WhatsappAutoSection.tsx`.
- Envio automático funciona apenas no site publicado.
