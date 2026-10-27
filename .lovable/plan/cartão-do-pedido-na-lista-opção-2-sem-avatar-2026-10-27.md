## Cartão do pedido na lista (opção 2, sem avatar)

**O que muda em cada cartão da lista de Pedidos:**
- Abaixo do nome aparecem dois selos:
  - **Selo verde com ícone do WhatsApp + telefone**: tocar nele abre a conversa da cliente no WhatsApp.
  - **Selo com alfinete + cidade** (só a cidade, sem bairro nem rua). Se o pedido não tiver cidade, o selo não aparece.
- Sem avatar de iniciais.
- **Ícones de baixo:** o ícone de mensagem vira o ícone do WhatsApp e passa a abrir o menu de mensagens prontas (que hoje fica nos 3 pontinhos). O botão de 3 pontinhos sai.
- Link, olho, lápis e lixeira continuam iguais.
- No celular, os selos quebram de linha se não couberem, sem cortar.

## Detalhes técnicos
- Editar o cartão da lista em `OrdersTab.tsx` (ou componente de cartão usado pela lista): selos com tokens de tema, telefone vindo de `clientWhatsapp`, cidade de `city` do pedido.
- Link WhatsApp via helper existente (wa.me com telefone normalizado), `stopPropagation` para não abrir o detalhe.
- Mover o conteúdo do menu de 3 pontinhos para o gatilho do ícone WhatsApp; remover o botão antigo de mensagem/3 pontinhos.
