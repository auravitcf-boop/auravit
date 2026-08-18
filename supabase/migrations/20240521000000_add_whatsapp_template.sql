-- Add whatsapp_template to app_settings table
ALTER TABLE public.app_settings 
ADD COLUMN IF NOT EXISTS whatsapp_template text DEFAULT 'Quero finalizar meu pedido! 🛍️\n\n📦 *Pedido #{numero_do_pedido}*\n\n*Itens:*\n{lista_de_itens}\n\n💰 *Subtotal:* R$ {subtotal}\n🚚 *Frete:* R$ {frete}\n💳 *Total:* R$ {total}\n\n*Forma de pagamento:* {forma_de_pagamento}';

-- Update types will be handled by the system automatically.
