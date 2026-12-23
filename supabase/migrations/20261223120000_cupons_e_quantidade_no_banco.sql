-- 1) Cliente só compra quantidade inteira (o resto da função fica igual).
do $m$
declare d text := pg_get_functiondef('public.enforce_order_item_price()'::regprocedure); n text;
begin
  n := replace(d, 'or new.quantity > 10000 then', 'or new.quantity > 10000 or new.quantity <> trunc(new.quantity) then');
  if n = d then raise exception 'trecho não encontrado'; end if;
  execute n;
end $m$;

-- 2) Regras de cupom dentro do banco.
alter table public.coupons
  add column if not exists starts_on date,
  add column if not exists ends_on date,
  add column if not exists per_client integer check (per_client is null or per_client > 0),
  add column if not exists first_purchase boolean not null default false;

create or replace function public.enforce_coupon_rules() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
declare c record; v_sub numeric; v_hoje date := (now() at time zone 'America/Sao_Paulo')::date; v_ant int; v_usos int;
begin
  if new.coupon_code is null or new.coupon_code is not distinct from old.coupon_code then return new; end if;
  select * into c from public.coupons where lower(code) = lower(new.coupon_code);
  if not found then return new; end if;
  select coalesce(sum(line_total),0) into v_sub from public.order_items where order_id = new.id;
  if c.min_subtotal is not null and v_sub < c.min_subtotal then
    raise exception 'Cupom válido para compras a partir de R$ %', to_char(c.min_subtotal, 'FM999G999G990D00');
  end if;
  if c.delivery_scope = 'motoboy' and coalesce(new.delivery_type,'') <> 'motoboy' then raise exception 'Cupom válido só para entrega por motoboy'; end if;
  if c.delivery_scope = 'carrier' and coalesce(new.delivery_type,'') = 'motoboy' then raise exception 'Cupom válido só para transportadora'; end if;
  -- Validade e limites valem para o cliente; admin e extensão continuam livres.
  if private.eh_cliente() then
    if c.starts_on is not null and v_hoje < c.starts_on then raise exception 'Este cupom começa a valer em %', to_char(c.starts_on,'DD/MM/YYYY'); end if;
    if c.ends_on is not null and v_hoje > c.ends_on then raise exception 'Este cupom venceu em %', to_char(c.ends_on,'DD/MM/YYYY'); end if;
    if c.first_purchase or c.per_client is not null then
      select count(*), count(*) filter (where lower(o.coupon_code) = lower(c.code)) into v_ant, v_usos
        from public.orders o where o.client_id = new.client_id and o.id <> new.id and o.status::text <> 'cancelled';
      if c.first_purchase and v_ant > 0 then raise exception 'Este cupom vale só na primeira compra'; end if;
      if c.per_client is not null and v_usos >= c.per_client then raise exception 'Você já usou este cupom'; end if;
    end if;
  end if;
  return new;
end $f$;

create or replace function public.validate_coupon(_code text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $f$
declare c record;
begin
  select * into c from public.coupons where lower(code) = lower(trim(_code));
  if not found or not c.active then return jsonb_build_object('ok', false, 'error', 'Cupom inválido'); end if;
  if c.max_uses is not null and c.used_count >= c.max_uses then return jsonb_build_object('ok', false, 'error', 'Cupom esgotado'); end if;
  return jsonb_build_object('ok', true, 'code', upper(c.code), 'type', c.type, 'value', c.value, 'minSubtotal', c.min_subtotal,
    'deliveryScope', c.delivery_scope, 'startsOn', c.starts_on, 'endsOn', c.ends_on, 'perClient', c.per_client, 'firstPurchase', c.first_purchase);
end $f$;

-- 3) Cinco fotos passam a vir do próprio site.
update public.products p set image = 'https://auravit.site/produtos/' || v.f
from (values
 ('e159eb9d-84a1-428e-82ff-ad90778cbe88'::uuid,'lipoless-15mg.webp'),
 ('9974e46e-5b8c-4ce9-a4ec-66af74f9091b','lipoland-15mg.webp'),
 ('902c26ba-9eba-44a6-a8f1-742b31a3730c','retatrutide-40mg.webp'),
 ('f9c1e2f3-d766-47ea-a6ee-0b86e27bc2ef','club-de-nuit-maleka.webp'),
 ('dcf37aea-2de2-41ef-b694-4c74cb10ef03','tirzedral-15mg.webp')) v(id,f)
where p.id = v.id;
