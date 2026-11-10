# Aviso automático no WhatsApp com chavinha

## O que você vai ter
- Em **Configurações**, um novo bloco "WhatsApp automático" com:
  - **Chavinha Ligado/Desligado** (vale para todos os pedidos). Desligado = tudo continua manual, como hoje.
  - Campo do **endereço da API** da sua extensão e onde vai a chave (a chave fica guardada em segurança, nunca aparece na tela).
  - Um texto editável para cada aviso: **Pedido confirmado**, **Saiu para entrega**, **Entregue** (com {nome}, {codigo}, {total}).
  - Botão **"Enviar teste"** para mandar uma mensagem para um número seu e ver se a API responde.
- Quando a chavinha estiver ligada e o pedido mudar para um desses status, a mensagem sai sozinha para o telefone do cliente.
- **Se a API falhar** (fora do ar, chave errada, número inválido): nada trava. O pedido muda de status normalmente, aparece um aviso "Não foi possível enviar automaticamente" e o botão manual de WhatsApp continua lá como hoje.
- No pedido, um pequeno registro: "Aviso enviado às 14:32" ou "Falhou — enviar manualmente".
- O mesmo aviso nunca é enviado duas vezes para o mesmo pedido e status.

## O que preciso de você
Na hora de construir vou pedir: o nome da extensão, o exemplo de envio da documentação (endereço e formato) e a chave, num formulário seguro.

## Detalhes técnicos
- Tabela `whatsapp_settings` (admin-only RLS): enabled, endpoint, auth header name, templates por status.
- Tabela `whatsapp_notifications` (order_id, status, ok, error, sent_at, unique(order_id,status)) para idempotência e histórico.
- Chave da API como segredo do projeto (`WHATSAPP_EXT_API_KEY`).
- Server function autenticada (admin) `sendStatusWhatsapp({orderId,status})` chamada após a mutação de status em `useOrders`/rotas (confirmed, delivering, delivered); timeout de 8s, erros registrados, nunca bloqueia a mudança de status.
- Server function `sendTestWhatsapp` para o botão de teste.
- Corpo da requisição configurável (template JSON com {phone} e {message}) para encaixar em qualquer extensão.
