with r as (
  insert into public.delivery_routes (deliverer_id, name, route_date, released, status, secure_token, expires_at)
  values ('39d6e6c8-6731-4dd7-b7a6-32f5d56a8e44', 'Rota Teste — Centro', current_date, true, 'pending', 'teste-token-123', now() + interval '7 days')
  returning id
)
insert into public.delivery_route_stops (route_id, client_name, whatsapp, address, amount, payment_method, position, done, installments, notes)
select r.id, v.name, v.wa, v.addr, v.amt, v.pm, v.pos, v.done, v.inst, v.notes
from r, (values
 ('Ana Souza','22999990001','Rua das Palmeiras, 120 - Centro, Macaé/RJ', 1450.00, 'credito', 1, false, 3, 'Entregar após 18h'),
 ('Bruno Lima','22999990002','Av. Atlântica, 500 apto 302 - Cavaleiros, Macaé/RJ', 890.00, 'pix', 2, false, null, null),
 ('Carla Dias','22999990003','Rua Teixeira de Gouveia, 88 - Centro, Macaé/RJ', 320.00, 'dinheiro', 3, true, null, null)
) as v(name,wa,addr,amt,pm,pos,done,inst,notes);