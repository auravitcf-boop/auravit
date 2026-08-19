# Unified Design System Audit: Charcoal Dark Minimalist (Phase 2)

This plan covers the final visual standardization of administrative components to ensure a 100% consistent **Charcoal Dark minimalist** experience.

## Proposed Changes

### 1. Refine `ProductsTab.tsx` Dialog
- Update the "Novo produto" / "Editar produto" modal to match the flat charcoal aesthetic.
- Standardize internal spacing, input borders (`white/10`), and action buttons (`rounded-lg`).
- Fix nested component inconsistencies (CategoryPicker, ImageField).

### 2. Standardize `CostAssistant.tsx`
- Remove legacy `rounded-xl` and `rounded-full` utility classes.
- Update surface backgrounds from `bg-white/[0.03]` to flat `#1B1E22` or consistent transparency.
- Standardize borders to `white/5` or `white/10`.
- Update icon containers and tabs to use `rounded-lg` (8px).

### 3. Polish Shared UI Components
- **`src/styles.css`**: Remove any remaining `glass-strong` or generic `shadow-xl` from global overrides.
- **Dialogs & Selects**: Ensure all dropdowns and popovers use the flat charcoal background (`#1B1E22`) with `rounded-lg` corners.

### 4. General Admin Audit
- Final pass on `ClientsTab.tsx` and `ExpensesTab.tsx` to ensure all "Novo" buttons and form inputs are strictly `rounded-lg`.
- Standardize all "Cancel" buttons to `ghost` variant with `rounded-lg`.

## Technical Details

- **Surfaces**: Use `#1B1E22` for cards/dialogs and `#15171A` for page backgrounds.
- **Borders**: Enforce `1px solid rgba(255, 255, 255, 0.05)` or `0.1`.
- **Radii**: Replace all `rounded-full`, `rounded-xl`, `rounded-md`, and `rounded-sm` with `rounded-lg` (8px).
- **Primary Color**: Use `#3B82F6` (blue-500) for primary actions.
- **Typography**: Maintain `font-display` for titles and `text-[10px]` bold uppercase for section labels.
