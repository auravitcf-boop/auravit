# UI Redesign Plan - Charcoal Dark & Minimalist

Implement a global UI standardization for the admin and logistics areas based on the provided design reference. The focus is on a professional, organized, and minimalist look with strict adherence to the new visual guidelines.

## Visual Directives
- **Border Radius**: Slightly rounded corners (6px to 8px). Avoid pill shapes.
- **Component Style**: Flat, minimalist approach for inputs, cards, buttons, and modals.
- **Borders**: Subtle, discrete lines for separation.
- **Backgrounds**: Dark charcoal (#15171A) with soft contrast between elements.
- **Primary Color**: Blue (#3B82F6) for actions and focus.
- **Typography**: Clean, consistent hierarchy.

## Proposed Changes

### 1. Global Styles (`src/styles.css`)
- Update `.admin-shell`, `.rotas-shell`, and `.admin-shell-content` theme variables.
- Refine the `surface` and `surface-muted` utilities to use the new border-radius (8px) and charcoal palette.
- Standardize input and button styles within the admin scope.

### 2. Admin Layout (`src/routes/admin.tsx`)
- Refine the sidebar and header to match the flat, minimalist style.
- Update icons and spacing for a cleaner look.

### 3. Order Management (`src/components/admin/OrdersTab.tsx`)
- Apply the minimalist step indicator and form layout shown in the "RECOMENDADO" mockup.
- Update the client search and product picker to use the new input styles.
- Ensure the 4-step wizard (Cliente, Itens, Entrega, Resumo) is perfectly aligned with the design reference.

### 4. Logistics & Rotas (`src/routes/rotas.tsx` and components)
- Apply the same visual standard to the public delivery routes page.
- Ensure consistency in card layouts and status indicators.

## Technical Details
- Scoping all dark theme changes to the existing `.admin-shell` and `.rotas-shell` classes to avoid affecting the public store.
- Using CSS variables for the blue primary color (`#3B82F6`) and charcoal backgrounds (`#15171A`, `#1B1E22`).
- Standardizing Tailwind classes for radius (`rounded-lg` for 8px) and borders (`border-white/5`).
