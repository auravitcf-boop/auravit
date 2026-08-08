-- consolidar duplicadas por cidade+uf mantendo menor taxa (grátis vence)
DELETE FROM public.delivery_configs d
USING public.delivery_configs k
WHERE lower(d.city_name) = lower(k.city_name)
  AND upper(d.state) = upper(k.state)
  AND (
    (k.is_free AND NOT d.is_free)
    OR (k.is_free = d.is_free AND (k.fee < d.fee OR (k.fee = d.fee AND k.created_at < d.created_at)))
  );

DROP INDEX IF EXISTS public.delivery_configs_district_city_uidx;
DROP INDEX IF EXISTS public.delivery_configs_unique_area;

ALTER TABLE public.delivery_configs DROP COLUMN IF EXISTS district_name;

CREATE UNIQUE INDEX IF NOT EXISTS delivery_configs_city_state_uidx
  ON public.delivery_configs (lower(city_name), upper(state));