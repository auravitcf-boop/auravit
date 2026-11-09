# Mostrar as fotos dos produtos no link do pedido

## Causa encontrada
O link do pedido só busca as fotos no catálogo público da loja. Produtos que estão ocultos da loja (hoje: Tirzec 15mg, Gluconex 15mg, Veltrane Diamond) não são encontrados, então o link mostra o quadrado vazio do print, mesmo com foto cadastrada.

## O que muda
- O próprio pedido passa a trazer a foto de cada produto, venha ele da loja ou não.
- O link do pedido usa essa foto; se não houver, continua o quadrado vazio.
- Nada mais do produto oculto (preço, custo, estoque) fica visível ao cliente — só a foto.

## Detalhes técnicos
- Migração: em `private.get_order_by_token_impl`, cada item vira `to_jsonb(oi) || jsonb_build_object('product_image', p.image)` com `LEFT JOIN public.products p ON p.id = oi.product_id`.
- `src/routes/pedido.$token.tsx`: usar `item.product?.image ?? item.product_image` nos 3 lugares que mostram a imagem (e mapear o campo onde os itens são lidos).
- Testar com Playwright abrindo um link real sem login, sem confirmar nada.
