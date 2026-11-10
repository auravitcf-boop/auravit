CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

CREATE TABLE public.whatsapp_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  enabled boolean NOT NULL DEFAULT false,
  endpoint text NOT NULL DEFAULT '',
  auth_header text NOT NULL DEFAULT 'Authorization',
  auth_prefix text NOT NULL DEFAULT 'Bearer ',
  body_template text NOT NULL DEFAULT '{"phone":"{phone}","message":"{message}"}',
  msg_confirmed text NOT NULL DEFAULT 'Olá {nome}! Seu pedido {codigo} foi confirmado. Total: {total}.',
  msg_delivering text NOT NULL DEFAULT 'Olá {nome}! Seu pedido {codigo} saiu para entrega e chega em breve.',
  msg_delivered text NOT NULL DEFAULT 'Olá {nome}! Seu pedido {codigo} foi entregue. Obrigado pela preferência!',
  hook_url text NOT NULL DEFAULT '',
  hook_token uuid NOT NULL DEFAULT gen_random_uuid(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.whatsapp_settings (id) VALUES (1);
GRANT SELECT, UPDATE ON public.whatsapp_settings TO authenticated;
GRANT ALL ON public.whatsapp_settings TO service_role;
ALTER TABLE public.whatsapp_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin manage whatsapp settings" ON public.whatsapp_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.whatsapp_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  status text NOT NULL,
  ok boolean,
  error text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, status)
);
GRANT SELECT ON public.whatsapp_notifications TO authenticated;
GRANT ALL ON public.whatsapp_notifications TO service_role;
ALTER TABLE public.whatsapp_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin read whatsapp notifications" ON public.whatsapp_notifications FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.notify_whatsapp_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE s public.whatsapp_settings;
BEGIN
  IF NEW.status::text NOT IN ('confirmed','delivering','delivered') THEN RETURN NEW; END IF;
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

CREATE TRIGGER orders_whatsapp_notify AFTER INSERT OR UPDATE OF status ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.notify_whatsapp_status();