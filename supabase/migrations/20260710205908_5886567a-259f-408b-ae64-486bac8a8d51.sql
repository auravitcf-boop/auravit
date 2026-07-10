CREATE INDEX IF NOT EXISTS products_public_visible_created_at_idx
  ON public.products (public_visible, created_at DESC)
  WHERE public_visible = true;