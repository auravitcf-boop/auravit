# Plano: Mensagem de WhatsApp ao criar pedido por link

## Objetivo
Ao finalizar a criação de um pedido por link no admin, apresentar uma mensagem pronta para envio pelo WhatsApp no formato solicitado:

```text
Seu pedido está quase finalizado, acesse o link e preencha as suas informações: <link-do-pedido>
```

## Escopo
- Alterar o texto da mensagem enviada pelo botão **"Enviar via WhatsApp"** no dialog de link do pedido (`src/components/admin/OrderLinkDialog.tsx`).
- Manter a funcionalidade atual de copiar apenas o link.
- Garantir que a mensagem use o primeiro nome do cliente, quando disponível, e o link gerado a partir de `order.secureToken`.
- Preservar o tema visual Charcoal Dark do admin e o estilo do dialog existente.

## Implementação
1. Atualizar a função `sendWhatsApp` em `OrderLinkDialog.tsx` para montar o texto exato solicitado.
2. Adicionar uma área de pré-visualização da mensagem no dialog, com botão para copiar o texto completo (mensagem + link), sem remover o botão de envio direto.
3. Manter o fallback para "cliente" quando o nome não estiver preenchido.

## Critérios de aceitação
- [ ] Botão "Enviar via WhatsApp" abre o WhatsApp com a mensagem solicitada.
- [ ] Cliente pode copiar o texto completo da mensagem.
- [ ] Link continua sendo copiado individualmente pelo botão ao lado do input.
- [ ] Nenhuma regressão no fluxo de criação de pedido por link.
