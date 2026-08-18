
-- Atualizando o modelo padrão de mensagem do WhatsApp nas configurações globais
UPDATE public.app_settings 
SET whatsapp_template = 'Quero finalizar meu pedido! 🛍️

📦 *Pedido #{numero_do_pedido}*

*Itens:*
{lista_de_itens}

💰 *Subtotal:* R$ {subtotal}
🚚 *Frete:* R$ {frete}
💳 *Total:* R$ {total}

*Forma de pagamento:* {forma_de_pagamento}'
WHERE id = 1;

-- Garantindo que a permissão de atualização exista (caso tenha sido perdida)
GRANT UPDATE ON public.app_settings TO service_role;
