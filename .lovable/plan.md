# Plano: Personalizar texto e nome do cliente na mensagem de WhatsApp do Link do Pedido

## Objetivo
Permitir que o operador customize o texto da mensagem de WhatsApp e o nome do cliente usado no cumprimento ao criar um pedido por link.

## Escopo
- `src/components/admin/OrderLinkDialog.tsx`

## Implementação
1. Adicionar um modelo de mensagem editável, persistido em `localStorage` com chave `auravit:order-link-msg-template`.
2. Placeholders suportados: `{nome}` (primeiro nome) e `{link}` (URL do pedido).
3. Exibir campo de texto editável para o modelo e área de pré-visualização ao vivo.
4. Adicionar um campo editável para o nome do cliente, pré-preenchido com o primeiro nome do pedido, permitindo ajuste antes do envio.
5. Atualizar os botões "Enviar via WhatsApp" e "Copiar mensagem" para usar o texto renderizado.
6. Manter o design Charcoal Dark do dialog existente.

## Critérios de aceitação
- [ ] Operador pode editar o modelo da mensagem e salvá-lo.
- [ ] Operador pode alterar o nome usado no cumprimento sem mudar o pedido.
- [ ] Pré-visualização reflete as alterações em tempo real.
- [ ] Envio e cópia usam o texto personalizado.
- [ ] Fallbacks funcionam quando nome ou template estão vazios.
