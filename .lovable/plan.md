# Plan - Admin UI Harmonization

Ensures all administrative forms, modals, and sub-components strictly follow the **Charcoal Dark** design system (#15171A), separating them from the store's light theme.

## User Review Required

> [!IMPORTANT]
> The "Novo Pedido" and "Novo Produto" forms will now strictly use charcoal backgrounds and lead-toned inputs even when shared across components. The Store and Checkout will remain Light/Blue.

## Proposed Changes

### Theme & Styling
#### [src/styles.css]
- Update `.admin-shell` CSS variables to strictly enforce the #15171A background.
- Refine `@utility glass-strong` and `@utility surface` to use admin-specific tokens when inside `.admin-shell`.
- Define unified input/button tokens for the admin theme to prevent inheritance from the store.

### Admin Components
#### [src/components/admin/OrdersTab.tsx]
- Scope the "Novo Pedido" `DialogContent` to strictly use admin surfaces.
- Update form labels, inputs, and section dividers to match the lead-toned design system.
- Ensure the "Novo Cliente" popover/modal within the order form follows the same theme.

#### [src/components/admin/ProductsTab.tsx]
- Apply charcoal background and glass surfaces to the "Novo Produto" form.
- Standardize the `CostAssistant` modal to match the admin aesthetic.

#### [src/components/admin/ClientsTab.tsx]
- Update the "Novo Cliente" and "Histórico" modals with the admin lead theme.

#### [src/components/admin/CategoriesTab.tsx]
- Harmonize "Nova Marca" and "Renomear" modals.

#### [src/components/admin/SettingsTab.tsx]
- Ensure fee configuration inputs and collapsible sections use dark surfaces.

### Logistics & Routes
#### [src/components/routes/StopCard.tsx]
- Scope the stop card and payment simulator to use the admin theme when rendered in the `/rotas` context.

### Comparator
#### [src/components/admin/comparator/CompareSection.tsx] & [src/components/admin/comparator/BasketSection.tsx]
- Fix the "Top 1" medal background to ensure it stays dark/charcoal.
- Update `QueryStatusBanner` to use lead-toned surfaces for loading/error states.

## Technical Details

- **Theme Scoping**: All admin-specific styles will be wrapped in `:where(.admin-shell, .rotas-shell)`.
- **CSS Variables**:
  - `--background`: `#15171A`
  - `--surface`: `#1B1E22`
  - `--elevated`: `#20242A`
  - `--border`: `rgba(255, 255, 255, 0.08)`
  - `--foreground`: `#F1F3F5`
  - `--muted-foreground`: `#A1A7AE`
- **Dialog Scoping**: Since `Dialog` (Radix) renders in a Portal, we will add an `admin-shell` class to `DialogContent` conditionally or via utility to ensure styles are applied correctly.
