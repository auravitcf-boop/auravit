# Mobile audit and fixes

## Goal
Every page should work on a phone (360–414 px wide): nothing squeezed, cut off, overlapping, or scrolling sideways.

## Step 1 — Audit (screenshots at 360 and 390 px)
Pages to check, signed in as admin when needed:
- Public: Store, Product, Cart, Checkout (all steps), Order link (/pedido), Order confirmed, Login, My account
- Courier: /rotas (collapsed and open delivery, Crédito installments grid, Pix)
- Admin: Dashboard, Orders (table, detail, summary, new order), Customers + customer profile, Products, Categories, Follow-ups, Calculator, Settings (coupons, shipping, Pix), Routes

For each page, automatic checks: horizontal scroll, text cut off, buttons smaller than 40 px, overlapping elements, dialogs taller or wider than the screen.

## Step 2 — Fixes (only what the audit finds)
- Header rows with text + buttons: two columns, long names cut with "…", icons never shrinking.
- Tables (Orders, dashboard "latest orders"): turn into stacked cards on mobile.
- Dialogs and side panels: full width on mobile, scrollable inside, buttons pinned at the bottom.
- Button rows: wrap or stack instead of squeezing; minimum 44 px tap height.
- Forms: one field per line on mobile; two columns only from tablet up.
- Grids (products, installments 1x–12x, KPIs): fewer columns on narrow screens.
- Admin icon menu: fits the screen width without being cut off.

## Step 3 — Re-check
Take the same screenshots again and confirm there is no sideways scrolling or cut-off text on any page.

## Technical details
- Playwright script loops over routes at 360×800 and 390×844, flags `scrollWidth > clientWidth` and elements wider than the viewport, saves screenshots.
- Fixes use the pattern `grid-cols-[minmax(0,1fr)_auto]`, `min-w-0`, `shrink-0`, `truncate`; dialogs get `max-h-[90dvh] overflow-y-auto w-[calc(100vw-1rem)]`.
- Only layout classes change; no logic or data changes. Colors stay the same.
