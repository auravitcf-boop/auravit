CREATE TABLE public.order_status_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
 status text NOT NULL, previous_status text, source text NOT NULL DEFAULT 'unknown', event_type text NOT NULL DEFAULT 'change',
 changed_by uuid, changed_by_name text, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.order_status_history TO authenticated;
GRANT ALL ON public.order_status_history TO service_role;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin read history" ON public.order_status_history FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE INDEX order_history_order_time ON public.order_status_history(order_id,created_at);
INSERT INTO public.order_status_history(order_id,status,event_type,created_at) SELECT id,status::text,'snapshot',now() FROM public.orders;
ALTER TABLE public.whatsapp_notifications ADD COLUMN history_id uuid REFERENCES public.order_status_history(id), ADD COLUMN queue_id bigint;
CREATE OR REPLACE FUNCTION public.log_order_status_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE src text; who text;
BEGIN
 IF TG_OP='UPDATE' AND OLD.status IS NOT DISTINCT FROM NEW.status THEN RETURN NEW; END IF;
 src:=nullif(current_setting('auravit.history_source',true),'');
 IF src IS NULL THEN src:=CASE WHEN public.has_role(auth.uid(),'admin') THEN 'admin' ELSE 'unknown' END; END IF;
 SELECT name INTO who FROM public.profiles WHERE id=auth.uid();
 INSERT INTO public.order_status_history(order_id,status,previous_status,source,event_type,changed_by,changed_by_name)
 VALUES(NEW.id,NEW.status::text,CASE WHEN TG_OP='UPDATE' THEN OLD.status::text ELSE NULL END,src,CASE WHEN TG_OP='INSERT' THEN 'created' ELSE 'change' END,auth.uid(),who);
 RETURN NEW;
END $$;
CREATE TRIGGER a_orders_history AFTER INSERT OR UPDATE OF status ON public.orders FOR EACH ROW EXECUTE FUNCTION public.log_order_status_change();
CREATE OR REPLACE FUNCTION public.notify_whatsapp_status() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE s public.whatsapp_settings; hid uuid;
BEGIN
 IF NEW.status::text NOT IN ('confirmed','delivering','delivered','dispatched') THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' AND OLD.status=NEW.status THEN RETURN NEW; END IF;
 SELECT * INTO s FROM public.whatsapp_settings WHERE id=1;
 IF s IS NULL OR NOT s.enabled OR s.hook_url='' OR s.endpoint='' THEN RETURN NEW; END IF;
 SELECT id INTO hid FROM public.order_status_history WHERE order_id=NEW.id AND status=NEW.status::text ORDER BY created_at DESC LIMIT 1;
 BEGIN
 PERFORM net.http_post(url:=s.hook_url,body:=jsonb_build_object('orderId',NEW.id,'status',NEW.status::text,'historyId',hid),headers:=jsonb_build_object('Content-Type','application/json','x-hook-token',s.hook_token::text));
 EXCEPTION WHEN OTHERS THEN NULL; END;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.get_order_history(_order_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT coalesce(public.has_role(auth.uid(),'admin'),false) THEN RAISE EXCEPTION 'Não permitido' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',h.id,'status',h.status,'source',h.source,'eventType',h.event_type,'actor',h.changed_by_name,'createdAt',h.created_at,'messageState',CASE WHEN f.status='enviado' THEN 'sent' WHEN f.status='erro' OR n.ok=false THEN 'failed' WHEN n.ok=true THEN 'queued' WHEN n.id IS NOT NULL THEN 'pending' ELSE 'unrecorded' END) ORDER BY h.created_at,h.id)
 FROM public.order_status_history h LEFT JOIN public.whatsapp_notifications n ON n.history_id=h.id LEFT JOIN whatsapp.fila f ON f.id=n.queue_id WHERE h.order_id=_order_id),'[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.get_order_history(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_order_history(uuid) TO authenticated,service_role;