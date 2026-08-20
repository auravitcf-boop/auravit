GRANT SELECT ON public.app_settings TO anon;
CREATE POLICY "Public can read app settings" ON public.app_settings FOR SELECT TO anon USING (true);