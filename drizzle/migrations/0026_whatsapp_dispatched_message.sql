ALTER TABLE public.whatsapp_settings ADD COLUMN IF NOT EXISTS msg_dispatched text NOT NULL DEFAULT 'Olá {nome}! Seu pedido {codigo} foi despachado pela transportadora. Assim que tivermos novidades, avisaremos. 💙';

ALTER TABLE public.order_message_templates DROP CONSTRAINT IF EXISTS order_message_templates_auto_status_check;
ALTER TABLE public.order_message_templates ADD CONSTRAINT order_message_templates_auto_status_check CHECK (auto_status IN ('confirmed','delivering','delivered','dispatched'));

CREATE OR REPLACE FUNCTION public.notify_whatsapp_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE s public.whatsapp_settings;
BEGIN
  IF NEW.status::text NOT IN ('confirmed','delivering','delivered','dispatched') THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = NEW.status THEN RETURN NEW; END IF;
  SELECT * INTO s FROM public.whatsapp_settings WHERE id = 1;
  IF s IS NULL OR NOT s.enabled OR s.hook_url = '' OR s.endpoint = '' THEN RETURN NEW; END IF;
  BEGIN
    PERFORM net.http_post(
      url := s.hook_url,
      body := jsonb_build_object('orderId', NEW.id, 'status', NEW.status::text),
      headers := jsonb_build_object('Content-Type','application/json','x-hook-token', s.hook_token::text)
    );
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  RETURN NEW;
END $$;