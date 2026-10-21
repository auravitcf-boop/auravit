CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS orders_created_at_desc_idx ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS orders_client_id_idx ON public.orders(client_id);
CREATE INDEX IF NOT EXISTS clients_created_at_desc_idx ON public.clients(created_at DESC);
CREATE INDEX IF NOT EXISTS products_created_at_desc_idx ON public.products(created_at DESC);
CREATE INDEX IF NOT EXISTS delivery_route_stops_route_id_idx ON public.delivery_route_stops(route_id);
CREATE INDEX IF NOT EXISTS delivery_routes_deliverer_id_idx ON public.delivery_routes(deliverer_id);
CREATE INDEX IF NOT EXISTS user_roles_user_role_idx ON public.user_roles(user_id, role);