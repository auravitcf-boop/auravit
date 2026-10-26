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

- Keep `/rotas` light by default and persist its independent light/dark choice in `auravit:routes-theme`, because delivery visibility must adapt to daylight without affecting `/admin`.
- Read shared orders through the token-scoped `get_order_by_token` RPC instead of direct table access, so links work independently of the visitor session without broad public reads.
- Render public routes independently of session initialization and bound order-link loading with cancellation, an error state, and retry, so authentication or network failures never leave visitors waiting indefinitely.
- Admin header counters observe cached page queries without fetching lists, so opening unrelated sections does not load customers, orders, and catalog data.
- Keep checkout free of online payment gateways (no Stripe/InfinitePay link generation): the business settles payment off-app — Pix QR Code, card on delivery, or cash — so orders must stay confirmable without a payment provider.
- New and edit order layouts share OrdersTab's OrderFormDialog; keep narrow-screen product tiles in a contained grid and stack long form choices to avoid clipped controls.
