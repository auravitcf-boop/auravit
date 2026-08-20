# Charcoal Dark Redesign Plan

Standardize the entire `/admin` and `/rotas` interface to the updated **Charcoal Dark Design System**. This is a 100% visual reconstruction that preserves all existing functionality and structure while unifying the aesthetic.

## User Impact
- **Consistency:** Eliminated visual "fragmentation" where different tabs or dialogs had varying styles.
- **Professionalism:** A more sophisticated, "graphite" aesthetic that feels like a premium SaaS product.
- **Improved Focus:** Cleaner UI with standardized contrasts and spacing.

## Technical Details

### 1. Style System (CSS)
Refine `.admin-shell` and associated utilities in `src/styles.css` to be the "source of truth".
- Enforce the neutral charcoal palette: `#15171A` (BG), `#1B1E22` (Surface), `#121519` (Input), `#282D33` (Border).
- Standardize scrollbars for the entire admin tree.

### 2. Base Components (Shadcn/UI)
Update the following shared components to respect the Charcoal Dark tokens when rendered inside an admin context:
- **Button:** Refine default/outline/secondary variants for dark surfaces.
- **Card:** Standardize border colors and background.
- **Dialog/Sheet:** Ensure consistent overlay and content styling.
- **Input/Textarea/Select:** Unified background and focus states.
- **DropdownMenu/Popover/Command:** Standardize the "floating surface" look across all popups.

### 3. Route-Level Implementation
Audit and update the following pages to ensure they correctly wrap in `.admin-shell` or `.rotas-shell` and don't have hardcoded style overrides:
- `src/routes/admin.tsx` (Sidebar and Shell)
- `src/routes/rotas.tsx` (Logistics interface)
- `src/routes/pedido.$token.tsx` (Customer-facing link order)

### 4. Admin Tabs Audit
One-by-one check of each tab component in `src/components/admin/`:
- **Orders:** Wizard improvements, status badges, and expandable details.
- **Products:** Step-by-step form and pricing cards.
- **Dashboard:** KPI cards and activity lists.
- **Logistics:** Deliverer management and route editing.
- **Follow-ups/Expenses/Settings:** Unified form layouts and list tables.

## Success Criteria
- [ ] No navy-blue or high-blur glassmorphism in admin areas.
- [ ] All floating elements (dropdowns, selects) share the exact same background and border.
- [ ] Unified radius (8px containers, 6px buttons).
- [ ] Functional logic remains bit-for-bit identical to current state.
