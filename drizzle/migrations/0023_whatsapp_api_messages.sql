ALTER TABLE public.whatsapp_settings
  ADD COLUMN IF NOT EXISTS followups_auto boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS msg_followup text NOT NULL DEFAULT 'Olá {primeiro_nome}, aqui é da Auravit! Seu tratamento ({itens}) está próximo do fim. Podemos preparar sua próxima remessa?';

CREATE TABLE public.whatsapp_messages_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  ref_id text,
  phone text NOT NULL,
  ok boolean,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX whatsapp_messages_log_auto_once ON public.whatsapp_messages_log(kind, ref_id) WHERE kind LIKE 'auto_%';
GRANT SELECT, INSERT ON public.whatsapp_messages_log TO authenticated;
GRANT ALL ON public.whatsapp_messages_log TO service_role;
ALTER TABLE public.whatsapp_messages_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read wa log" ON public.whatsapp_messages_log FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "admins insert wa log" ON public.whatsapp_messages_log FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.order_message_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  content text NOT NULL,
  auto_status text CHECK (auto_status IN ('confirmed','delivering','delivered')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX order_message_templates_status_once ON public.order_message_templates(auto_status) WHERE auto_status IS NOT NULL;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_message_templates TO authenticated;
GRANT ALL ON public.order_message_templates TO service_role;
ALTER TABLE public.order_message_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage order templates" ON public.order_message_templates FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

INSERT INTO public.order_message_templates(name, content) VALUES
 ('Confirmação de Pedido', E'Olá {cliente}! 👋\n\nRecebemos seu pedido na Auravit. Segue o resumo:\n\n{itens}\n\nSubtotal: {subtotal}\nFrete: {frete}\nTotal: {total}\n\nAguardamos a confirmação para prosseguir com o seu pedido! 💚'),
 ('Saiu para entrega', E'Olá {cliente}! 👋\n\nBoas notícias! Seu pedido da Auravit já saiu para entrega e logo chegará até você. 🚚💨');