# Plan: UI Standardization to Charcoal Dark Minimalist

Standardize 100% of the `/admin` and `/rotas` interfaces to the **Charcoal Dark minimalist** theme.

## Visual Rules
- **Background**: `#15171A`
- **Surfaces/Cards**: `#1B1E22`
- **Primary Color**: `#3B82F6` (Blue)
- **Borders**: `1px solid border-white/5`
- **Radius**: `8px` (`rounded-lg`)
- **Tone**: Flat, professional, no glassmorphism, no bubbles/pills (except small chips).

## Step 1: Core Layouts & Routes
- [ ] **`src/routes/admin.tsx`**: Verify sidebar and header use `#1B1E22` cards, `border-white/5`, and `rounded-lg`. Remove any leftover glass effects.
- [ ] **`src/routes/rotas.tsx`**: Ensure the header and main container use the same charcoal palette and 8px corners.

## Step 2: Component Standardization
- [ ] **`src/components/admin/OrdersTab.tsx`**:
    - Update `StepIndicator` to use flat circles and lines (already mostly done, ensure consistency).
    - Update `OrderLinkDialog` and `OrderStatusHistoryDialog` to remove `glass-strong` and use flat charcoal backgrounds.
- [ ] **`src/components/admin/OrderForm.tsx`** (if still used/referenced): Ensure flat inputs and charcoal surfaces.
- [ ] **`src/components/admin/ClientsTab.tsx`**:
    - Update list items to use flat backgrounds.
    - Update `DialogContent` to remove `glass-strong`.
- [ ] **`src/components/admin/ProductsTab.tsx`**:
    - Standardize cards to flat charcoal with 8px radius.
    - Update `DialogContent` to remove `glass-strong`.
- [ ] **`src/components/admin/OperationTab.tsx`**:
    - Standardize KPIs and Column containers.
- [ ] **`src/components/routes/StopCard.tsx`**:
    - Remove `glass` and `surface` inconsistencies.
    - Standardize buttons and dropdowns to the new palette.

## Step 3: Global Styles Audit
- [ ] **`src/styles.css`**: Audit `.admin-shell` and `.rotas-shell` scoped variables to ensure they enforce the charcoal theme strictly.
- [ ] Search for `rounded-full` in admin/rotas components and replace with `rounded-lg` where appropriate (buttons/inputs).

## Step 4: Verification
- [ ] Audit all modals/drawers for consistent 8px corners and charcoal backgrounds.
- [ ] Final check for any blue colors other than `#3B82F6`.
