<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Load order history only when its dialog opens; correlate notifications by history ID and queue ID, because repeated statuses and queue acceptance are not proof of a new successful send.

- Keep `/rotas` light by default and persist its independent light/dark choice in `auravit:routes-theme`, because delivery visibility must adapt to daylight without affecting `/admin`.
- Read shared orders through the token-scoped `get_order_by_token` RPC instead of direct table access, so links work independently of the visitor session without broad public reads.
- Render public routes independently of session initialization and bound order-link loading with cancellation, an error state, and retry, so authentication or network failures never leave visitors waiting indefinitely.
- Keep customer tracking in the shared public-access predicate alongside order links, so customers can consult deliveries without an account while admin remains protected.
- Admin header counters observe cached page queries without fetching lists, so opening unrelated sections does not load customers, orders, and catalog data.
- Keep checkout free of online payment gateways (no Stripe/InfinitePay link generation): the business settles payment off-app — Pix QR Code, card on delivery, or cash — so orders must stay confirmable without a payment provider.
- New and edit order layouts share OrdersTab's OrderFormDialog; keep narrow-screen product tiles in a contained grid and stack long form choices to avoid clipped controls.
- Order profit uses cost snapshotted on each order item at creation (`order_items.unit_cost`/`unit_shipping_cost` via trigger), because later product cost edits must not change past profit.
- Promotional price lives in `products.promo_price`/`ampoule_promo_price`; storefront and server price enforcement use `effectivePrice`, keeping the regular price as the "De" value.
- Coupon min-subtotal and delivery-scope rules are enforced both in checkout (`couponEligibility`) and in the `enforce_coupon_rules` order trigger, so they cannot be bypassed.
- Import `@/lib/storage-fallback` first in `router.tsx`/`__root.tsx` and wrap app `localStorage` access in try/catch, because browsers with site data blocked throw on storage access and the generated auth client would otherwise crash every page.
- Client crashes are beaconed (PII-free) to `/api/public/client-error` and logged server-side, so device-specific errors we cannot reproduce stay diagnosable.
- Person names are normalized (capitalized words, lowercase de/da/do/dos/das/e) by `public.format_person_name` triggers on clients/profiles/orders/route stops/follow-ups, mirrored by `formatPersonName` in the UI, so every entry path stays consistent.
- Automatic WhatsApp status messages are sent by an orders trigger (pg_net) calling `/api/public/whatsapp-notify`, verified by `whatsapp_settings.hook_token` and deduplicated per order+status, so every status-change path (admin, routes, links) notifies once and failures never block the status change.
- Customer messages (follow-ups, order link, order menu templates) go through the `sendWhatsappMessage` server fn with a toast fallback to wa.me, and order menu templates live in `order_message_templates` (optional `auto_status` overrides the status text), so sending works on any device and API failures never block the admin.
- Automatic follow-ups run once per day (10h São Paulo) via `runFollowupsOncePerDay`, claimed by `whatsapp_settings.followups_last_run` and deduplicated by the `whatsapp_messages_log` unique (kind, ref_id) index; it is triggered when an admin opens the panel or by `/api/public/whatsapp-followups`, because no managed scheduler was available.

- Keep the orders month container responsible for the responsive two-column grid and OrdersTab responsible for card actions, so list refactors cannot silently replace the selected card layout.
- Use `shortPersonName` for compact dashboard customer labels only; keep stored names intact so display shortening never changes customer records.
- Google Contatos: `google_sync.tick` searches Google by phone (last 8 digits) before `createContact` and links the existing contact, and a lost create response never re-creates blindly, so each client maps to one contact; duplicate cleanup only deletes after admin confirmation and never the contact linked to a client.
- Public store pages (home, product, cart, auth, account, tracking, checkout, order-link form) share the blue-band look through the `hero-blue`, `card-float`, `card-soft`, `photo-soft` utilities and `--hero-*`/`--shadow-*` tokens in `src/styles.css`; `SiteHeader` is a solid `bg-hero-top` bar that scrolls away with the page (owner's choice, never sticky/fixed), so the "added to cart" popover pins itself to the viewport corner when the header is out of view.
- Timed carousels on the store home (hero banners, trust pills) share `useAutoAdvance`, where picking an item or touching stops the timer and reduced-motion visitors never get autoplay, so every rotating block stays stoppable.
- Customer-facing variation labels come from `variantLabel` in `src/types`, which returns nothing for products without an ampoule variant, so non-medicine items never show "Caixa".
- Catalog category and sort live in the home URL search (`cat`, `ordem`), chips derive from `products.category`, and ordering logic stays in `src/utils/catalog-sort.ts`, so filters are shareable and testable outside the route file.
- "Mais vendidos" sorting reads the public `get_best_seller_ids` RPC, which returns only an ordered id list, so visitors never see sales quantities or order data.
- "Como funciona" lives in `src/components/catalog/HowItWorks.tsx` with its own timer (runs only while the section is on screen, stops on pick or the pause button, never starts under reduced motion), so the home route stays free of step state.
- Hero photo slides use scoped CSS tokens: boxes extend the photo's edge tone; perfumes render their full photo in a desktop aspect-video banner with a text-side overlay and a bottom-aligned photo on mobile, so other slides remain unchanged and bottles stay clear of text.
