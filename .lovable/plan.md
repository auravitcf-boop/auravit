# Enviar follow-ups e link do pedido pela API do WhatsApp

Sobre sua pergunta: "mensagens do menu do pedido" são os textos prontos do ícone de WhatsApp no cartão do pedido (ex.: confirmação, cobrança, aviso de entrega), que hoje abrem o WhatsApp para você enviar na mão. Ficaram fora deste plano; dá para incluir depois.

## O que muda

**Follow-ups (recompra)**
- Botão **"Enviar agora"** em cada follow-up: envia a mensagem pela API (Wascript) com um clique e marca como enviado.
- **Envio automático**: todo dia, às 10h (Brasília), os follow-ups que vencem hoje são enviados sozinhos e marcados como enviados.
- Nova chavinha em Configurações → WhatsApp automático: "Follow-ups automáticos" (liga/desliga só o envio automático diário). O texto usado é o mesmo que já existe no follow-up.
- Cada follow-up é enviado uma vez só pelo automático; se falhar, fica pendente com aviso "falhou" para você enviar.

**Link do pedido**
- Na janela do link do pedido, novo botão **"Enviar pela API"** ao lado de "Copiar", enviando o texto para o telefone do cliente.
- Se o pedido ainda não tem cliente/telefone, pede o número na hora.

**Se a API falhar** (ou a chave principal estiver desligada): aparece um aviso e o WhatsApp abre com a mensagem pronta, como hoje.

## Detalhes técnicos
- Função de servidor autenticada (admin) `sendWhatsappMessage({ phone, message, kind, refId })` reutilizando `sendViaExtension`; retorna `{ ok, error }`. O cliente faz fallback para `whatsappLink()` quando `ok=false`.
- Registro em `whatsapp_notifications` ampliado (coluna `kind`/`ref_id` opcionais) ou nova tabela `whatsapp_messages_log` para histórico de envios manuais/automáticos.
- `whatsapp_settings.followups_auto` (boolean, padrão falso) + `followup_hour`.
- Rota pública `/api/public/whatsapp-followups` protegida pelo `hook_token`, chamada por agendamento diário (pg_cron via callback gerenciado); seleciona follow-ups devidos ainda não enviados, reserva cada um antes do envio (sem duplicar), atualiza status.
- UI: `FollowUpsTab.tsx` (botão e selo de falha), `OrderLinkDialog.tsx` (botão), `WhatsappAutoSection.tsx` (nova chavinha).
- Funciona apenas no site publicado (o agendamento chama o endereço publicado).
